import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { externalConsultationsMonth, readClinicState, receiptsOperation, writeClinicState } from "../app/auth-server.ts";
import { pricingDateInSaoPaulo } from "../app/consultation-price-validity.ts";
import { rateKey, receiptAmounts, receiptHistory } from "../app/receipts-ledger.ts";

test("a card surcharge is optional per part and uses the selected modality", () => {
  const card = { acquirer: "Adquirente fictícia", feeBps: 250, surchargeBps: 400, installments: 2 };
  assert.deepEqual(receiptAmounts(10101, { ...card, method: "Cartão de crédito" }, true),
    { originalCents: 10101, surchargeCents: 404, grossCents: 10505, feeCents: 263, netCents: 10242 });
  assert.deepEqual(receiptAmounts(10101, { ...card, method: "Cartão de crédito" }),
    { originalCents: 10101, surchargeCents: 0, grossCents: 10101, feeCents: 253, netCents: 9848 });
  assert.equal(receiptAmounts(10101, { ...card, method: "Cartão de débito", installments: 1 }, true, 370).surchargeCents, 370);
  assert.deepEqual(receiptAmounts(10101, undefined, true, 370),
    { originalCents: 10101, surchargeCents: 0, grossCents: 10101, feeCents: 0, netCents: 10101 });
});

test("receipts persist splits, reconciliation and reversals without bypassing fiscal ownership or monthly invoices", async () => {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by INTEGER)");
  const date = pricingDateInSaoPaulo();
  const externalId = crypto.randomUUID();
  const doctor = { id: 2, name: "Dra. Danielle Lima da Costa", email: "titular@example.test", isDoctor: true, active: true, registration: "CRM 97775" };
  const visit = { date, time: "09:00", id: 1, patient: "Amostra fictícia A", detail: "Clínico Geral • Profissional fictício", status: "Agendada", price: 100, plan: "Particular" };
  const monthly = { ...visit, id: 2, patient: "Amostra fictícia B", time: "10:00", plan: "Convênio fictício" };
  const external = { ...visit, status: "Finalizada", id: 3, patient: "Amostra fictícia C", time: "11:00", detail: `Clínico Geral • ${doctor.name}`, plan: "Fácil Consulta", price: 0, externalFiscalId: externalId };
  sqlite.prepare("INSERT INTO clinic_state VALUES ('main', ?, ?, 1)").run(JSON.stringify({
    appointments: [visit, monthly, external], professionals: [doctor],
    configItems: { "Convênios": [{ name: monthly.plan, active: true, billingMode: "Faturamento mensal" }] },
  }), new Date().toISOString());
  const existing = { db: globalThis.__VIVACLIN_SUPABASE_DB__, env: globalThis.__VIVACLIN_ENV__, ready: globalThis.__VIVACLIN_AUTH_READY__ };
  let role = "Master";
  let identity = { id: 1, username: "gestao@example.test", display_name: "Conta fictícia" };
  globalThis.__VIVACLIN_ENV__ = undefined;
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
  globalThis.__VIVACLIN_SUPABASE_DB__ = {
    prepare(query) {
      if (query.includes("FROM auth_sessions")) {
        return { bind: () => ({ first: async () => ({ ...identity, role, must_change_password: 0 }) }) };
      }
      if (/FROM (pacientes|consultas|profissionais|auth_users)\b/.test(query)) return { all: async () => ({ results: [] }) };
      const statement = sqlite.prepare(query);
      const bind = (...args) => ({ first: async () => statement.get(...args), all: async () => ({ results: statement.all(...args) }) });
      return { ...bind(), bind };
    },
  };
  const request = new Request("http://127.0.0.1/api/finance/receipts", { headers: { Cookie: "vivaclin_session=fixture" } });
  const read = () => receiptsOperation(request);
  const op = (action, values) => receiptsOperation(request, { action, operationId: crypto.randomUUID(), ...values });
  const expectStatus = (result, status) => assert.equal(result.status, status, result.error ?? "");
  try {
    const card = { acquirer: "Operadora fictícia", method: "Cartão de crédito", installments: 2, feeBps: 300, surchargeBps: 500 };
    expectStatus(await op("rate", { ...card, reason: "Configuração fictícia" }), 200);
    const initial = await read();
    assert.ok(initial.accounts.every(account => account.key !== "clinic:consulta-id::2"));
    expectStatus(await op("receive", { key: `external:${externalId}`, originalCents: 8000, receivedOn: date,
      parts: [{ method: "Pix", originalCents: 3000 }] }), 403);
    const clinic = initial.accounts.find(account => account.owner === "Clínica");
    assert.equal(clinic.originalCents, 10000);
    const part = { method: card.method, originalCents: 3000, rateKey: rateKey(card), rateVersion: initial.rates[0].version, passSurcharge: true };
    const split = { action: "receive", operationId: crypto.randomUUID(), key: clinic.key, receivedOn: date,
      parts: [{ method: "Pix", originalCents: 2000 }, part] };
    expectStatus(await receiptsOperation(request, split), 200);
    expectStatus(await receiptsOperation(request, split), 200);
    expectStatus(await receiptsOperation(request, { ...split, document: "alterado" }), 409);
    const partial = await read();
    assert.equal(partial.ledger.entries.length, 2);
    assert.equal(partial.accounts.find(account => account.key === clinic.key).payment.pendingCents, 5000);
    const cardReceipt = partial.ledger.entries.find(entry => entry.method === card.method);
    assert.equal(cardReceipt.grossCents, 3150);
    assert.equal(cardReceipt.netCents, 3055);
    assert.equal(receiptHistory(partial.ledger, cardReceipt).status, "Pendente");
    expectStatus(await op("reconcile", { receiptId: cardReceipt.id, creditedCents: 3000, effectiveFeeCents: 120, settled: true,
      date, reference: "Extrato fictício", reason: "Conferência" }), 200);
    const reconciled = await read();
    const history = receiptHistory(reconciled.ledger, cardReceipt);
    assert.equal(history.status, "Divergente");
    assert.equal(history.differenceCents, -55);
    assert.equal(history.reconciliation.effectiveFeeCents, 120);
    expectStatus(await op("receive", { key: clinic.key, receivedOn: date, parts: [{ method: "Dinheiro", originalCents: 5001 }] }), 409);
    expectStatus(await op("receive", { key: clinic.key, receivedOn: date, parts: [{ method: "Dinheiro", originalCents: 5000 }] }), 200);
    let projection = await readClinicState(request, [], undefined, true, true);
    assert.equal(projection.payload.appointments.find(item => item.id === 1).paid, true);
    assert.equal(projection.payload.appointments.find(item => item.id === 1).price, 100);
    assert.equal(projection.payload.receiptsLedger, undefined);
    role = "Gerente";
    expectStatus(await op("reverse", { receiptId: cardReceipt.id, authorized: true, reason: "Estorno fictício" }), 403);
    role = "Master";
    expectStatus(await op("reverse", { receiptId: cardReceipt.id, authorized: true, reason: "Estorno fictício" }), 200);
    const reversed = await read();
    assert.equal(reversed.ledger.entries.length, 3);
    assert.equal(reversed.accounts.find(account => account.key === clinic.key).payment.pendingCents, 3000);
    assert.match((await receiptsOperation(request, undefined, date.slice(0, 7))).csv, /Estorno fictício/);
    projection = await readClinicState(request, [], undefined, true, true);
    assert.equal(projection.payload.appointments.find(item => item.id === 1).paid, false);

    const receivePart = nextPart => op("receive", { key: clinic.key, receivedOn: date, parts: [nextPart] });
    const adjusted = { ...part, originalCents: 1000, actualSurchargeCents: 75, surchargeReason: "Comprovante fictício" };
    role = "Gerente";
    expectStatus(await receivePart(adjusted), 403);
    role = "Master";
    expectStatus(await receivePart({ ...adjusted, passSurcharge: false }), 422);
    expectStatus(await receivePart({ method: "Pix", originalCents: 1000, passSurcharge: true }), 422);
    expectStatus(await receivePart(adjusted), 200);
    expectStatus(await receivePart({ ...part, originalCents: 1000, passSurcharge: false }), 200);
    const entries = (await read()).ledger.entries.slice(-2);
    assert.deepEqual(entries.map(entry => entry.surchargeCents), [75, 0]);
    assert.deepEqual(entries[0].surchargeAdjustment, { configuredCents: 50, reason: "Comprovante fictício" });
    assert.equal(entries[1].netCents, 970);
    assert.equal((await read()).accounts.find(account => account.key === clinic.key).payment.pendingCents, 1000);

    role = "Profissional";
    identity = { id: 2, username: doctor.email, display_name: doctor.name };
    const fiscal = await read();
    assert.equal(fiscal.ledger.entries.length, 0);
    assert.deepEqual(fiscal.accounts.map(account => account.owner), ["Médica"]);
    expectStatus(await op("receive", { key: `external:${externalId}`, originalCents: 8000, receivedOn: date,
      parts: [{ method: "Pix", originalCents: 3000 }, { method: "Dinheiro", originalCents: 2000 }] }), 200);
    assert.equal((await read()).accounts[0].payment.pendingCents, 3000);
    const fiscalReport = await externalConsultationsMonth(request, date.slice(0, 7));
    assert.deepEqual(fiscalReport.records.map(entry => entry.amountCents), [3000, 2000]);
    assert.ok(fiscalReport.registeredIds.includes(externalId));
    await assert.rejects(writeClinicState(request, { externalPaymentConfirmation: { id: externalId, amountCents: 8000, paymentMethod: "Pix", checkIn: false } }),
      /EXTERNAL_PAYMENT_ALREADY_CONFIRMED/);
    expectStatus(await receiptsOperation(request, undefined, date.slice(0, 7)), 403);
    assert.equal(receiptHistory((await read()).ledger, (await read()).ledger.entries[0]).status, "Pendente");

    role = "Master";
    identity = { id: 1, username: "gestao@example.test", display_name: "Conta fictícia" };
    const snapshot = sqlite.prepare("SELECT payload FROM clinic_state WHERE state_key = 'main'").get();
    const payload = JSON.parse(snapshot.payload);
    payload.appointments.push(...[4, 5, 6].map(id => ({
      ...visit, id, time: `${id + 10}:00`, price: 150, patient: `Pagamento misto fictício ${id}`,
    })));
    sqlite.prepare("UPDATE clinic_state SET payload = ? WHERE state_key = 'main'").run(JSON.stringify(payload));
    const standard = { acquirer: "Operadora fictícia 9718", method: card.method, installments: 1, maxInstallments: 3, feeBps: 200, surchargeBps: 400 };
    expectStatus(await op("rate", { ...standard, reason: "Padrão fictício" }), 200);
    expectStatus(await op("rate", { ...card, acquirer: standard.acquirer.toLowerCase(), reason: "Taxa específica fictícia" }), 200);
    const configured = await read();
    const installments = configured.rates.filter(rate => rate.acquirer === standard.acquirer);
    assert.deepEqual(installments.map(rate => rate.installments).sort(), [1, 2, 3]);
    const twoParts = installments.find(rate => rate.installments === 2);
    assert.equal(twoParts.feeBps, 300);
    assert.equal(installments.find(rate => rate.installments === 3).feeBps, 200);
    for (const [id, passSurcharge] of [[4, false], [5, true]]) {
      const account = configured.accounts.find(entry => entry.patient === `Pagamento misto fictício ${id}`);
      const splits = [
        { method: "Pix", originalCents: 10_000 },
        { method: card.method, originalCents: 5_000, rateKey: rateKey(twoParts), rateVersion: twoParts.version, passSurcharge },
      ];
      expectStatus(await op("receive", { key: account.key, receivedOn: date, parts: splits }), 200);
      const reloaded = await read();
      assert.equal(reloaded.accounts.find(entry => entry.key === account.key).payment.pendingCents, 0);
      const entries = reloaded.ledger.entries.filter(entry => entry.account.key === account.key);
      assert.deepEqual(entries.map(entry => [entry.originalCents, entry.surchargeCents, entry.feeCents, entry.netCents]),
        [[10_000, 0, 0, 10_000], passSurcharge ? [5_000, 250, 158, 5_092] : [5_000, 0, 150, 4_850]]);
      expectStatus(await op("receive", { key: account.key, receivedOn: date, parts: splits }), 409);
    }
    const optional = configured.accounts.find(entry => entry.patient === "Pagamento misto fictício 6");
    expectStatus(await op("receive", { key: optional.key, receivedOn: date, document: "", parts: [
      { method: "Pix", originalCents: 10_000, reference: "" },
    ] }), 200);
    const partialProjection = await readClinicState(request);
    const partialVisit = partialProjection.payload.appointments.find(item => item.id === 6);
    assert.equal(partialVisit.managedReceiptReceivedCents, 10_000);
    assert.equal(partialVisit.managedReceiptBalanceCents, 5_000);
    expectStatus(await op("receive", { key: optional.key, receivedOn: date, parts: [
      { method: card.method, originalCents: 5_000, rateKey: rateKey(twoParts), rateVersion: twoParts.version,
        passSurcharge: true, actualSurchargeCents: 200, surchargeReason: "", reference: "" },
    ] }), 200);
    const settled = await read();
    assert.equal(settled.accounts.find(item => item.key === optional.key).payment.pendingCents, 0);
    assert.deepEqual(settled.accounts.find(item => item.key === optional.key).history.map(item => item.method), ["Pix", card.method]);
    assert.equal(settled.ledger.entries.at(-1).surchargeAdjustment.reason, "Motivo não informado");
  } finally {
    globalThis.__VIVACLIN_SUPABASE_DB__ = existing.db;
    globalThis.__VIVACLIN_ENV__ = existing.env;
    globalThis.__VIVACLIN_AUTH_READY__ = existing.ready;
    sqlite.close();
  }
});
