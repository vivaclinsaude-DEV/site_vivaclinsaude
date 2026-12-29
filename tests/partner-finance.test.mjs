import assert from "node:assert/strict";
import test from "node:test";
import { isFinanceMonth, parseFinanceInputs, partnerFinanceDefaults, partnerFinanceReport } from "../app/partner-finance.ts";

test("reproduz a demonstração de dezembro com arredondamento em centavos", () => {
  const report = partnerFinanceReport(
    { danielle: 57753, juliana: 154772 },
    { ...partnerFinanceDefaults, expenses: 363000 },
  );
  assert.deepEqual(
    [report.gross, report.remuneration, report.retained, report.result, report.totalBalance],
    [212525, 148767, 63758, -299242, -150475],
  );
  assert.deepEqual(report.rows.map(row => row.allocation), [-104735, -104735, -44886, -44886]);
  assert.deepEqual(report.rows.map(row => row.balance), [-64308, 3605, -44886, -44886]);
});

test("mantém o total rateado para resultados positivos e negativos com frações de centavo", () => {
  for (const results of [1, 2, 3, 99, 101, -1, -2, -3, -99, -101]) {
    const report = partnerFinanceReport(
      { danielle: 0, juliana: 0 },
      { ...partnerFinanceDefaults, otherRevenue: Math.max(0, results), expenses: -Math.min(0, results) },
    );
    assert.equal(report.rows.reduce((sum, row) => sum + row.allocation, 0), results);
  }
});

test("valores manuais substituem o automático, inclusive zero, e o servidor rejeita dados inválidos", () => {
  const inputs = { danielle: 0, juliana: null, otherRevenue: 100, expenses: 0 };
  assert.deepEqual(parseFinanceInputs(inputs), inputs);
  assert.equal(partnerFinanceReport({ danielle: 200, juliana: 200 }, inputs).gross, 200);
  for (const value of [-1, 0.1, "10", Infinity, undefined]) {
    assert.equal(parseFinanceInputs({ ...inputs, expenses: value }), null);
  }
  assert.equal(isFinanceMonth("2026-12"), true);
  assert.equal(isFinanceMonth("2026-13"), false);
});

test("a competência é persistida com controle de perfil e proteção contra edição concorrente", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { GET, PUT, POST } = await import("../app/api/finance/partners/route.ts");
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by INTEGER)");
  const original = { appointments: [{ id: 1 }], marker: "preservado" };
  db.prepare("INSERT INTO clinic_state VALUES ('main', ?, '2026-12-01T12:00:00Z', 1)").run(JSON.stringify(original));
  const previousEnv = globalThis.__VIVACLIN_ENV__;
  const previousReady = globalThis.__VIVACLIN_AUTH_READY__;
  let role = "Marketing";
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
  globalThis.__VIVACLIN_ENV__ = { DB: { prepare(query) {
    if (query.includes("FROM auth_sessions")) {
      return { bind: () => ({ first: async () => ({ id: 1, username: "financeiro@example.test", display_name: "Responsável", role, must_change_password: 0 }) }) };
    }
    const statement = db.prepare(query);
    const bind = (...args) => ({ first: async () => statement.get(...args) });
    return { ...bind(), bind };
  } } };
  const request = (method, body, month = "2026-12") => new Request(
    `https://vivaclin.example.test/api/finance/partners?month=${month}`,
    { method, headers: { Cookie: "vivaclin_session=session", "Content-Type": "application/json" }, body: body && JSON.stringify(body) },
  );
  const movements = [{ id: "aporte-1", kind: "Aporte", date: "2026-12-09", description: "Reforço de caixa", amount: 20000, partner: "juber" }];
  const inputs = { ...partnerFinanceDefaults, expenses: 363000 };
  try {
    assert.equal((await GET(request("GET"))).status, 403);
    assert.equal((await PUT(request("PUT", { inputs, revision: null }))).status, 403);
    role = "Gerente";
    assert.equal((await GET(request("GET"))).status, 200);
    const saved = await PUT(request("PUT", { inputs, revision: null }));
    assert.equal(saved.status, 200);
    const { record } = await saved.json();
    assert.equal(record.updatedBy, "Responsável");
    assert.equal(record.expenses, 363000);
    assert.deepEqual(record.movements, []);
    assert.equal((await PUT(request("PUT", { inputs, revision: null }))).status, 409);
    assert.deepEqual(await (await GET(request("GET", null, "2027-01"))).json(), { record: null, cashMovements: [] });
    const expense = { id: "cemig-1", kind: "Despesa", date: "2027-01-11", description: "CEMIG - REF DEZ/2026", amount: 10266, partner: null };
    // December visible, January due: immediate one-click save under the due month.
    const posted = await POST(request("POST", { action: "create", movement: expense, revision: record.revision }));
    assert.equal(posted.status, 200);
    const jan = await posted.json();
    assert.equal(jan.month, "2027-01");
    assert.deepEqual(jan.record.movements, [{ ...expense, status: "pending" }]);
    assert.deepEqual(jan.cashMovements, []);
    const getJan = await (await GET(request("GET", null, "2027-01"))).json();
    assert.deepEqual(getJan.record, jan.record);
    assert.deepEqual((await (await GET(request("GET"))).json()).record.movements, []);
    // Finance permissions and bypass via the consolidated update.
    role = "Marketing";
    assert.equal((await POST(request("POST", { action: "confirm", id: expense.id, paidOn: "2026-12-28", revision: jan.record.revision }, "2027-01"))).status, 403);
    role = "Gerente";
    assert.equal((await PUT(request("PUT", { inputs: { ...inputs, movements: [expense] }, revision: jan.record.revision }, "2027-01"))).status, 422);
    const confirm = await POST(request("POST", { action: "confirm", id: expense.id, paidOn: "2026-12-28", revision: jan.record.revision }, "2027-01"));
    assert.equal(confirm.status, 200);
    const confirmed = await confirm.json();
    assert.equal(confirmed.record.movements[0].status, "confirmed");
    assert.equal(confirmed.record.movements[0].confirmedBy, "Responsável");
    assert.equal(confirmed.record.movements[0].paidOn, "2026-12-28");
    assert.deepEqual(confirmed.cashMovements, []);
    const dec = await (await GET(request("GET"))).json();
    assert.equal(dec.cashMovements[0].amount, 10266);
    assert.equal(dec.record.revision, record.revision);
    assert.equal((await POST(request("POST", { action: "confirm", id: expense.id, paidOn: "2026-12-28", revision: jan.record.revision }, "2027-01"))).status, 409);
    assert.equal((await POST(request("POST", { action: "remove", id: expense.id, revision: confirmed.record.revision }, "2027-01"))).status, 409);
    const current = JSON.parse(db.prepare("SELECT payload FROM clinic_state WHERE state_key = 'main'").get().payload);
    assert.deepEqual(current.appointments, original.appointments);
    assert.equal(current.marker, original.marker);
    assert.equal(current.partnerFinanceMonths["2026-12"].revision, record.revision);
  } finally {
    globalThis.__VIVACLIN_ENV__ = previousEnv;
    globalThis.__VIVACLIN_AUTH_READY__ = previousReady;
    db.close();
  }
});

test("reserva os 30% para despesas e mostra repasse apurado, retido e participação separadamente", () => {
  const report = partnerFinanceReport({ danielle: 57753, juliana: 154772 },
    { ...partnerFinanceDefaults, expenses: 363000 }, { danielle: [57753], juliana: [154772] });
  assert.deepEqual(report.rows.slice(2).map(({ commission, available, deferred, allocation }) =>
    [commission, available, deferred, allocation]), [[31879, 0, 31879, -44886], [31879, 0, 31879, -44886]]);
});

test("lançamentos alteram o caixa enquanto aportes ficam fora do resultado e dos repasses", () => {
  const movements = [
    { id: "1", kind: "Receita externa", date: "2026-12-01", description: "Parceria", amount: 700, partner: null },
    { id: "2", kind: "Despesa", date: "2026-12-02", description: "Energia", amount: 2100, partner: null },
    { id: "3", kind: "Aporte", date: "2026-12-02", description: "Primeira parcela", amount: 800, partner: "juber" },
    { id: "4", kind: "Aporte", date: "2026-12-05", description: "Segunda parcela", amount: 1200, partner: "juber" },
  ];
  const inputs = parseFinanceInputs({ ...partnerFinanceDefaults, movements }, "2026-12");
  const report = partnerFinanceReport({ danielle: 10000, juliana: 0 }, inputs, { danielle: [10000], juliana: [] });
  assert.equal(report.result, 1600);
  assert.equal(report.cashAfterContributions, 3600);
  assert.equal(report.availableCommission, 1600);
  assert.equal(report.distributable, 0);
  assert.equal(report.rows[2].contribution, 2000);
  assert.deepEqual(report.rows.slice(2).map(({ commission, available, deferred }) => [commission, available, deferred]),
    [[1500, 800, 700], [1500, 800, 700]]);
  assert.equal(parseFinanceInputs({ ...inputs, movements: [...movements, movements[0]] }, "2026-12"), null);
  assert.equal(parseFinanceInputs({ ...inputs, movements }, "2027-01"), null);
});

test("arredonda os 15% por consulta e distribui o resultado residual depois do repasse", () => {
  const report = partnerFinanceReport({ danielle: 12002, juliana: 0 },
    { ...partnerFinanceDefaults, otherRevenue: 10000 }, { danielle: [6001, 6001], juliana: [] });
  assert.equal(report.rows[2].commission, 1800);
  assert.equal(report.availableCommission, 3600);
  assert.equal(report.distributable, 10001);
  assert.equal(report.rows.reduce((total, row) => total + row.allocation, 0), 10001);
});


test("pending movements are not actual cash; legacy and confirmed movements remain realized", () => {
  const base = { id: "x", kind: "Despesa", date: "2027-01-11", description: "Energia", amount: 10266, partner: null };
  const report = partnerFinanceReport({ danielle: 0, juliana: 0 }, { ...partnerFinanceDefaults, movements: [
    { ...base, status: "pending" }, { ...base, id: "legacy", amount: 50 },
    { ...base, id: "paid", status: "confirmed", paidOn: "2026-12-28", confirmedAt: "2026-12-28T10:00:00Z", confirmedBy: "Financeiro" },
  ] });
  assert.equal(report.expenses, 10316);
  assert.equal(parseFinanceInputs({ ...partnerFinanceDefaults, movements: [{ ...base, status: "confirmed" }] }), null);
});
