import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { patientCpfIsValid } from "../app/patient-portal-server.ts";

test("patient portal validates CPF before creating an account", () => {
  assert.equal(patientCpfIsValid("529.982.247-25"), true);
  assert.equal(patientCpfIsValid("111.111.111-11"), false);
  assert.equal(patientCpfIsValid("123"), false);
});

test("patient portal keeps patient and employee authentication separated", async () => {
  const [portal, booking, server, login, migration, supabaseAdapter, supabaseMigration] = await Promise.all([
    readFile(new URL("../app/portal-paciente/PatientPortal.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/agendamento/BookingFlow.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/patient-portal-server.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/PortalAccessLayout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0006_overjoyed_charles_xavier.sql", import.meta.url), "utf8"),
    readFile(new URL("../app/supabase-database.ts", import.meta.url), "utf8"),
    readFile(new URL("../supabase/MIGRACAO_PORTAL_PACIENTE_V31.sql", import.meta.url), "utf8"),
  ]);
  assert.match(portal, /Portal do Paciente/);
  assert.match(portal, /ÚLTIMA CONSULTA/);
  assert.match(portal, /Retorno disponível/);
  assert.match(portal, /verificará sua última consulta/);
  assert.match(portal, /Como conheceu a clínica\? \*/);
  assert.match(portal, /acquisitionSources\.map/);
  assert.match(booking, /desiredAppointmentIsReturn/);
  assert.match(booking, /Este agendamento será um retorno/);
  assert.match(booking, /Este agendamento será uma nova consulta/);
  assert.match(server, /lastConsultation = ordered\.find/);
  assert.match(server, /INVALID_ACQUISITION_SOURCE/);
  assert.match(server, /acquisitionSource,/);
  assert.match(login, /href="\/portal-paciente"/);
  assert.match(migration, /patient_portal_accounts/);
  assert.match(migration, /patient_portal_sessions/);
  assert.match(supabaseAdapter, /patient_portal_accounts/);
  assert.match(supabaseAdapter, /patient_portal_sessions/);
  assert.match(supabaseMigration, /enable row level security/);
  assert.match(supabaseMigration, /revoke all/);
});

test("patient login returns JSON when the portal database is unavailable", async () => {
  const { POST } = await import("../app/api/patient-portal/login/route.ts");
  const previousDb = globalThis.__VIVACLIN_SUPABASE_DB__;
  const previousEnv = globalThis.__VIVACLIN_ENV__;
  const previousReady = globalThis.__VIVACLIN_AUTH_READY__;
  globalThis.__VIVACLIN_ENV__ = undefined;
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
  globalThis.__VIVACLIN_SUPABASE_DB__ = { prepare() { throw new Error("SUPABASE_SCHEMA_MISSING"); } };
  try {
    const response = await POST(new Request("https://vivaclin.example.test/api/patient-portal/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cpf: "52998224725", password: "Teste@123" }),
    }));
    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /indisponível/);
  } finally {
    globalThis.__VIVACLIN_SUPABASE_DB__ = previousDb;
    globalThis.__VIVACLIN_ENV__ = previousEnv;
    globalThis.__VIVACLIN_AUTH_READY__ = previousReady;
  }
});

test("the twelve-hour cutoff applies only to portal bookings and includes the exact boundary", async () => {
  const { patientAppointmentActions, patientAppointmentTime } = await import("../app/patient-appointment-policy.ts");
  const date = "2026-11-30", time = "09:30";
  const start = patientAppointmentTime(date, time);
  assert.equal(new Date(start).toISOString(), "2026-11-30T12:30:00.000Z");
  assert.deepEqual(patientAppointmentActions(date, time, "Agendada", true, start - 43_200_000), ["cancel", "reschedule"]);
  assert.deepEqual(patientAppointmentActions(date, time, "Confirmada", true, start - 43_200_000 + 1), ["absence"]);
  assert.deepEqual(patientAppointmentActions(date, time, "Confirmada", false, start - 1), ["cancel", "reschedule"]);
  assert.deepEqual(patientAppointmentActions(date, time, "Confirmada", true, start), []);
  assert.deepEqual(patientAppointmentActions(date, time, "Aguardando Atendimento", true, start - 1), []);
});

test("the portal lists the signed-in patient's appointments and does not match solely by name", async () => {
  const { listPatientAppointments } = await import("../app/patient-appointment-management.ts");
  const profile = { cpf: "52998224725", name: "Paciente Teste", email: "teste@example.invalid" };
  const visit = { date: "2026-11-30", time: "09:30", status: "Confirmada", detail: "Clínico Geral • Médica", patient: profile.name };
  const state = {
    patients: [{ id: "own", cpf: profile.cpf }, { id: "other", cpf: "01234567890" }],
    appointments: [
      { ...visit, patientId: "own", publicBooking: true },
      { ...visit, patientId: "other", publicBookingEmail: profile.email },
      { ...visit },
      { ...visit, time: "10:30", patientCpf: profile.cpf },
    ],
  };
  const listed = listPatientAppointments(state, profile, Date.parse("2026-11-30T00:00:00Z"));
  assert.deepEqual(listed.map(row => [row.time, row.status, row.publicBooking]), [
    ["09:30", "Aguardando Chegar", true], ["10:30", "Aguardando Chegar", false],
  ]);
});

test("appointment changes require a patient portal session before handling the request", async () => {
  const { POST } = await import("../app/api/patient-portal/appointments/route.ts");
  const response = await POST(new Request("https://example.invalid/api/patient-portal/appointments", {
    method: "POST", body: JSON.stringify({ key: "any", action: "cancel" }),
  }));
  assert.equal(response.status, 401);
});

test("clinic settings control the portal cutoff, preserve the default and allow hours to be zero", async () => {
  const { normalizeClinicDetails, readPortalAppointmentNoticeHours } = await import("../app/clinic-details.ts");
  const { patientAppointmentActions, patientAppointmentTime } = await import("../app/patient-appointment-policy.ts");
  const date = "2026-11-30", time = "09:30";
  const start = patientAppointmentTime(date, time);
  assert.equal(readPortalAppointmentNoticeHours({}), 12);
  assert.equal(readPortalAppointmentNoticeHours({ portalAppointmentNoticeHours: -1 }), 12);
  const saved = normalizeClinicDetails({ name: "Vivaclin", portalAppointmentNoticeHours: 24 });
  assert.equal(saved.portalAppointmentNoticeHours, 24);
  assert.deepEqual(patientAppointmentActions(date, time, "Agendada", true, start - 86_400_000, 24), ["cancel", "reschedule"]);
  assert.deepEqual(patientAppointmentActions(date, time, "Agendada", true, start - 86_400_000 + 1, 24), ["absence"]);
  assert.deepEqual(patientAppointmentActions(date, time, "Agendada", false, start - 1, 24), ["cancel", "reschedule"]);
  assert.equal(readPortalAppointmentNoticeHours({ portalAppointmentNoticeHours: 0 }), 0);
  assert.deepEqual(patientAppointmentActions(date, time, "Agendada", true, start - 1, 0), ["cancel", "reschedule"]);
});
