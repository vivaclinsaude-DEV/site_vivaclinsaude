import assert from "node:assert/strict";
import { test } from "node:test";
import { GET } from "../app/api/agenda/attended-patients/route.ts";

test("only a linked administrator doctor can read the selected professional's attended patients", async () => {
  const doctor = { id: 701, name: "Médica fictícia", active: true, isDoctor: true, council: "CRM/MG", registration: "100", email: "medica@example.test" };
  const other = { ...doctor, id: 702, name: "Outro profissional fictício", email: "outro@example.test" };
  const patients = ["Ana", "Bruna", "Carla"].map((name, index) => ({
    id: `test-${index}`, name, phone: "0000000", cpf: "fixture-private", email: `${name}@example.test`,
  }));
  const visit = (doctor, patient, status, date, time = "14:00") => ({
    patient: patient.name, patientId: patient.id, professionalId: doctor.id, detail: `Clínico Geral • ${doctor.name}`,
    date, time, status, plan: "Particular",
  });
  const payload = {
    professionals: [doctor, other], patients,
    appointments: [
      visit(doctor, patients[0], "Finalizada", "2026-11-03"), visit(doctor, patients[0], "Finalizada", "2026-11-10"),
      visit(doctor, patients[1], "Agendada", "2027-01-10"), visit(doctor, patients[1], "Faltou", "2026-11-02"),
      visit(doctor, patients[2], "Desmarcada pela Clínica", "2026-11-01"), visit(other, patients[1], "Finalizada", "2026-11-05"),
    ],
  };
  const previous = [globalThis.__VIVACLIN_SUPABASE_DB__, globalThis.__VIVACLIN_ENV__, globalThis.__VIVACLIN_AUTH_READY__];
  let user = { id: 1, username: doctor.email, display_name: doctor.name, role: "Administrador", must_change_password: 0 };
  globalThis.__VIVACLIN_ENV__ = undefined;
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
  globalThis.__VIVACLIN_SUPABASE_DB__ = {
    prepare(query) {
      if (query.includes("FROM auth_sessions")) return { bind: () => ({ first: async () => user }) };
      return { first: async () => query.includes("FROM clinic_state") ? { payload: JSON.stringify(payload), updated_at: "2026-11-12T12:00:00Z" } : null,
        all: async () => ({ results: [] }) };
    },
  };
  const get = async (id, authenticated = true) => {
    const response = await GET(new Request(`http://127.0.0.1/api/agenda/attended-patients?professional=${id}`, {
      headers: authenticated ? { Cookie: "vivaclin_session=fixture" } : {},
    }));
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    return [response.status, await response.json()];
  };
  try {
    assert.equal((await get(701, false))[0], 401);
    const [status, body] = await get(701);
    assert.equal(status, 200);
    assert.deepEqual(body.patients.map(item => [item.name, item.lastAttendedOn]), [["Ana", "2026-11-10"]]);
    assert.equal(body.patients[0].cpf, undefined);
    assert.deepEqual((await get(702))[1].patients.map(item => item.name), ["Bruna"]);
    user = { ...user, role: "Profissional" };
    assert.equal((await get(701))[0], 403);
    user = { ...user, role: "Master", username: "gestao-sem-vinculo@example.test" };
    assert.equal((await get(701))[0], 403);
  } finally {
    [globalThis.__VIVACLIN_SUPABASE_DB__, globalThis.__VIVACLIN_ENV__, globalThis.__VIVACLIN_AUTH_READY__] = previous;
  }
});
