import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { GET, POST } from "../app/api/finance/plan-invoices/route.ts";
import { GET as readState, PUT as writeState } from "../app/api/clinic-state/route.ts";
import { DELETE as deleteAppointment } from "../app/api/appointments/manage/route.ts";
import { previousInvoiceMonth, buildPlanInvoiceDraft, settlePlanInvoice } from "../app/plan-invoice.ts";
import { pricingDateInSaoPaulo } from "../app/consultation-price-validity.ts";
import { createSupabaseDatabase } from "../app/supabase-database.ts";

const month = previousInvoiceMonth(pricingDateInSaoPaulo());
const plan = "Convênio Fictício";
const appointments = [
  { id: 10, patientId: "p1", date: `${month}-03`, time: "09:00", patient: "Paciente Fictício", detail: "Clínica • Médica Fictícia",
    status: "Finalizada", plan, price: 130.29, paid: false },
  { id: 20, date: `${month}-04`, time: "09:00", patient: "Pago antes", detail: "Clínica • Médica Fictícia",
    status: "Finalizada", plan, price: 48, paid: true, paidOn: `${month}-10`, paymentMethod: "Pix" },
  { id: 30, date: `${month}-04`, time: "09:00", patient: "Outro convênio", detail: "Clínica • Médica Fictícia",
    status: "Finalizada", plan: "Outro", price: 100, paid: false },
];
const requests = [
  { id: "PED-1", requestKind: "Medicação/Procedimento", requestedAt: `${month}-11T13:00:00.000Z`, patient: "Paciente Fictício",
    requestedBy: "Operador fictício", plan, billingStatus: "Faturado ao convênio", careItems: [
      { id: "a", type: "Medicação", description: "Medicação de teste", quantity: 2, unitPrice: 12.35 },
      { id: "b", type: "Procedimento", description: "Procedimento de teste", quantity: 1, unitPrice: 8.10 },
    ] },
  { id: "PED-2", requestKind: "Medicação/Procedimento", requestedAt: `${month}-05T13:00:00Z`, patient: "Legado",
    plan, billingStatus: "Fechado", careItems: [{ id: "c", type: "Exame", description: "Teste", unitPrice: 50, quantity: 1 }] },
];
const patients = [
  { id: "p1", name: "Paciente Fictício", cpf: "111.111.111-11", phone: "0000-0001" },
  { id: "p2", name: "Paciente Fictício", cpf: "222.222.222-22", phone: "0000-0002" },
];
const original = {
  appointments, patients, inventoryRequests: requests, marker: { version: "legado" },
  configItems: { Convênios: [{ name: plan, active: true, billingMode: "Faturamento mensal" }] },
};
const actor = { userId: 15, userName: "Usuário Fictício", timestamp: "2026-12-20T13:05:00Z" };

function withDatabase(run) {
  return async () => {
    const db = new DatabaseSync(":memory:");
    db.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by INTEGER)");
    db.exec("CREATE TABLE auth_users (display_name TEXT, username TEXT, role TEXT, active INTEGER)");
    const previousEnv = globalThis.__VIVACLIN_ENV__;
    const previousReady = globalThis.__VIVACLIN_AUTH_READY__;
    let role = "Gerente";
    let firstAccess = false;
    const prepare = sql => {
      if (sql.includes("FROM auth_sessions")) {
        return { bind: () => ({ first: async () => ({ id: 15, username: "ficticio@example.test",
          display_name: "Usuário Fictício", role, active: 1, must_change_password: Number(firstAccess) }) }) };
      }
      const statement = db.prepare(sql);
      const bind = (...params) => ({
        first: async () => statement.get(...params),
        all: async () => ({ results: statement.all(...params) }),
        run: async () => statement.run(...params),
      });
      return { ...bind(), bind };
    };
    globalThis.__VIVACLIN_ENV__ = { DB: { prepare } };
    globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
    const read = () => JSON.parse(db.prepare("SELECT payload FROM clinic_state WHERE state_key = 'main'").get().payload);
    const seed = state => db.prepare("INSERT OR REPLACE INTO clinic_state VALUES ('main', ?, ?, 15)")
      .run(JSON.stringify(state), new Date().toISOString());
    const call = (method, overrides = {}, authenticated = true, origin = "https://vivaclin.example.test") => {
      const params = new URLSearchParams({ month, plan, ...overrides });
      const req = new Request(`https://vivaclin.example.test/api/finance/plan-invoices?${params}`, {
        method, headers: { ...(authenticated ? { Cookie: "vivaclin_session=test" } : {}), Origin: origin },
      });
      return (method === "POST" ? POST : GET)(req);
    };
    try {
      seed(original);
      return await run({ call, seed, read, roleAs: value => { role = value; }, firstAccess: value => { firstAccess = value; } });
    } finally {
      globalThis.__VIVACLIN_ENV__ = previousEnv;
      globalThis.__VIVACLIN_AUTH_READY__ = previousReady;
      db.close();
    }
  };
}

test("fecha o mês anterior inclusive no último dia do mês e na virada do ano", () => {
  assert.equal(previousInvoiceMonth("2026-03-31"), "2026-02");
  assert.equal(previousInvoiceMonth("2027-01-01"), "2026-12");
});

test("monta a fatura em centavos, preserva baixas anteriores e resolve homônimos pelo identificador", () => {
  const draft = buildPlanInvoiceDraft(plan, month, appointments, requests, patients);
  assert.equal(draft.totalCents, 16309);
  assert.equal(draft.priorReceipts, 2);
  assert.equal(draft.lines[0].cpf, patients[0].cpf);
  assert.equal(draft.lines[0].phone, patients[0].phone);
  const ambiguous = buildPlanInvoiceDraft(plan, month, [{ ...appointments[0], patientId: undefined }], [], patients);
  assert.equal(ambiguous.lines[0].cpf, undefined);
});

test("não quita se o preço, a composição ou o vínculo mudou depois da emissão", () => {
  const draft = buildPlanInvoiceDraft(plan, month, appointments, requests, patients);
  const invoice = { ...draft, id: "original", plan, month, issued: actor };
  const paid = { ...actor, date: "2026-12-20", amountCents: 16309 };
  assert.throws(() => settlePlanInvoice(invoice, [{ ...appointments[0], price: 130 }], requests, paid), /PLAN_INVOICE_ITEM_CONFLICT/);
  assert.throws(() => settlePlanInvoice(invoice, appointments, [{ ...requests[0], careItems: requests[0].careItems.slice(1) }], paid),
    /PLAN_INVOICE_ITEM_CONFLICT/);
  assert.throws(() => settlePlanInvoice(invoice, appointments, [], paid), /PLAN_INVOICE_ITEM_CONFLICT/);
});

test("somente gestão autenticada sem primeiro acesso pode acessar o faturamento, e POST exige a mesma origem", withDatabase(async ({
  call, roleAs, firstAccess, read,
}) => {
  assert.equal((await call("GET", {}, false)).status, 401);
  for (const role of ["Marketing", "Usuário", "Profissional"]) {
    roleAs(role);
    assert.equal((await call("GET")).status, 403);
    assert.equal((await call("POST", { action: "issue", expected: "a".repeat(64) })).status, 403);
  }
  roleAs("Administrador");
  firstAccess(true);
  assert.equal((await call("GET")).status, 401);
  firstAccess(false);
  assert.equal((await call("POST", { action: "issue", expected: "a".repeat(64) }, true, "https://other.example.test")).status, 403);
  assert.equal((await call("GET", { month: "2027-13" })).status, 400);
  assert.equal((await call("GET", { month: "2001-01" })).status, 409);
  assert.equal(read().planInvoices, undefined);
}));

test("duas sessões emitem uma única vez e a quitação é idempotente com auditoria e composição estável", withDatabase(async ({
  call, seed, read, roleAs,
}) => {
  const { preview } = await (await call("GET")).json();
  const issuance = await Promise.all([1, 2].map(() => call("POST", { action: "issue", expected: preview.token })));
  assert.deepEqual(issuance.map(item => item.status).sort(), [200, 409]);
  const { invoice } = await (await call("GET")).json();
  assert.equal(invoice.totalCents, 16309);
  assert.equal(invoice.issued.userId, 15);
  const updated = read();
  const extra = { ...appointments[0], id: 40, time: "11:00", price: 500 };
  seed({ ...updated, appointments: [...updated.appointments, extra], patients: [{ ...patients[0], name: "Cadastro alterado" }] });
  assert.deepEqual((await (await call("GET")).json()).invoice, invoice);
  const payments = await Promise.all([1, 2].map(() => call("POST", { action: "pay", expected: invoice.id })));
  assert.deepEqual(payments.map(item => item.status).sort(), [200, 409]);
  const saved = read();
  const repeated = await call("POST", { action: "pay", expected: invoice.id });
  assert.equal(repeated.status, 200);
  assert.deepEqual(read(), saved);
  assert.deepEqual(saved.marker, original.marker);
  assert.deepEqual(saved.appointments[1], appointments[1]);
  assert.deepEqual(saved.appointments[2], appointments[2]);
  assert.deepEqual(saved.appointments[3], extra);
  assert.equal(saved.appointments[0].paidOn, pricingDateInSaoPaulo());
  assert.equal(saved.inventoryRequests[0].billingStatus, "Fechado");
  assert.deepEqual(saved.inventoryRequests[1], requests[1]);
  assert.equal(Object.values(saved.planInvoices)[0].paid.amountCents, 16309);
  const getReq = () => new Request("https://vivaclin.example.test/api/clinic-state", {
    headers: { Cookie: "vivaclin_session=test" },
  });
  const state = (await (await readState(getReq())).json()).payload;
  assert.equal(state.planInvoices, undefined);
  assert.equal(state.administrativeAudits["Financeiro e pagamentos"].length, 2);
  roleAs("Usuário");
  const restricted = (await (await readState(getReq())).json()).payload;
  assert.equal(restricted.planInvoices, undefined);
  assert.equal(restricted.administrativeAudits?.["Financeiro e pagamentos"], undefined);
}));

test("a API genérica não grava fatura forjada nem retrocede a baixa de um pedido", withDatabase(async ({ call, read }) => {
  const { preview } = await (await call("GET")).json();
  const { invoice } = await (await call("POST", { action: "issue", expected: preview.token })).json();
  await call("POST", { action: "pay", expected: invoice.id });
  const before = read();
  const req = body => new Request("https://vivaclin.example.test/api/clinic-state", {
    method: "PUT", headers: { Cookie: "vivaclin_session=test" }, body: JSON.stringify(body),
  });
  assert.equal((await writeState(req({ planInvoices: {} }))).status, 200);
  assert.equal((await writeState(req({ inventoryRequests: original.inventoryRequests }))).status, 409);
  assert.deepEqual(read(), before);
}));

test("exclusão direta de consulta exige perfil com acesso operacional", withDatabase(async ({ roleAs, read }) => {
  roleAs("Marketing");
  const response = await deleteAppointment(new Request("https://vivaclin.example.test/api/appointments/manage", {
    method: "DELETE", headers: { Cookie: "vivaclin_session=test" }, body: JSON.stringify({ id: 10 }),
  }));
  assert.equal(response.status, 403);
  assert.deepEqual(read(), original);
}));

test("a gravação genérica descarta campos de autoridade clínica recebidos do cliente", withDatabase(async ({ read, seed }) => {
  const legacyAppointment = { ...original.appointments[0], tone: "green" };
  delete legacyAppointment.id;
  seed({ ...original, appointments: [legacyAppointment] });
  const before = read();
  const appointments = before.appointments.map((appointment, index) => index === 0
    ? { ...appointment, responsibleDoctor: "Profissional fictícia forjada", doctorAuthorizedReturn: true }
    : appointment);
  const request = authenticated => new Request("https://vivaclin.example.test/api/clinic-state", {
    method: "PUT",
    headers: authenticated ? { Cookie: "vivaclin_session=test" } : {},
    body: JSON.stringify({ appointments }),
  });
  assert.equal((await writeState(request(false))).status, 401);
  assert.deepEqual(read(), before);
  assert.equal((await writeState(request(true))).status, 200);
  const saved = read();
  assert.deepEqual(saved.appointments, before.appointments);
  assert.equal(Object.hasOwn(saved.appointments[0], "responsibleDoctor"), false);
  assert.equal(Object.hasOwn(saved.appointments[0], "doctorAuthorizedReturn"), false);
}));

test("homologação aceita porta local configurada e bloqueia destino remoto ou Vercel", () => {
  const saved = { local: process.env.VIVACLIN_HOMOLOGACAO_LOCAL, vercel: process.env.VERCEL };
  process.env.VIVACLIN_HOMOLOGACAO_LOCAL = "1";
  delete process.env.VERCEL;
  try {
    assert.doesNotThrow(() => createSupabaseDatabase("http://127.0.0.1:24171", "sb_secret_ficticia"));
    assert.throws(() => createSupabaseDatabase("https://example.test", "sb_secret_ficticia"), /HOMOLOGACAO_LOCAL_URL_INVALID/);
    assert.throws(() => createSupabaseDatabase("http://127.0.0.1:24171/outro", "sb_secret_ficticia"), /HOMOLOGACAO_LOCAL_URL_INVALID/);
    process.env.VERCEL = "1";
    assert.throws(() => createSupabaseDatabase("http://127.0.0.1:24171", "sb_secret_ficticia"), /HOMOLOGACAO_LOCAL_URL_INVALID/);
  } finally {
    for (const [key, value] of Object.entries({ VIVACLIN_HOMOLOGACAO_LOCAL: saved.local, VERCEL: saved.vercel })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("Fácil Consulta: faturamento da clínica exclui a consulta externa de mesma operadora", () => {
  const regular = { ...appointments[0], plan: "Fácil Consulta" };
  const external = { ...regular, id: 99, externalFiscalId: "c4e24823-f197-4dc2-9b45-ae9dfa156294", price: 0 };
  const draft = buildPlanInvoiceDraft("Fácil Consulta", month, [regular, external], [], patients);
  assert.equal(draft.lines.length, 1);
  assert.equal(draft.totalCents, 13029);
});
