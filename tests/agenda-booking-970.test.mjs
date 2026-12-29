import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { mergeClinicStatePayload } from "../app/clinic-state-persistence.ts";
import { validWeeklyAvailability, sharedWeeklyAvailability, sharedWeeklyScheduleUpdate } from "../app/weekly-availability.ts";
import { agendaSlotAvailable, publicAvailableTimes } from "../app/public-booking.ts";
import { PUT } from "../app/api/clinic-state/route.ts";
import { medicalRecordStorageKey } from "../app/medical-record-storage.ts";

const source = readFileSync(new URL("../app/ClinicSystem.tsx", import.meta.url), "utf8");
const initializer = source.match(/const \[booking, setBooking\] = useState[^\n]+\(\(\) => \{\r?\n([\s\S]+?)\r?\n  \}\);/)?.[1];
const initialBooking = new Function("agendaBooking", "newBooking", "appointmentToEdit", "returnBookingReference", "bookingPatient", initializer);
const defaultDraft = { date: "2026-12-19", time: "09:00", professional: "Profissional padrão", specialty: "Clínico Geral", consultationType: "Consulta" };
const slot = { date: "2026-12-21", time: "14:30", professionalId: 42, professional: "Profissional fictício", specialties: ["Gastroenterologia"], consultationType: "Consulta" };

test("the destination's fresh initializer retains the agenda selection", () => {
  const booking = initialBooking(slot, () => defaultDraft);
  assert.deepEqual(
    [booking.date, booking.time, booking.professional, booking.specialty],
    [slot.date, slot.time, slot.professional, "Gastroenterologia"],
  );
});

test("the normal Consultas entry retains its existing initial values", () => {
  assert.deepEqual(initialBooking(undefined, () => defaultDraft), defaultDraft);
});

const visit = { date: slot.date, time: slot.time, patient: "Paciente fictício A", detail: `Gastroenterologia • ${slot.professional}`, status: "Agendada", consultationType: "Consulta" };
const other = { ...visit, patient: "Paciente fictício B" };
const scheduleBlock = { professional: slot.professional, type: "Intervalo de horário", startDate: slot.date, endDate: slot.date, startTime: "14:45", endTime: "15:15" };

test("availability honors booking durations, blocks and released slots", () => {
  assert.equal(agendaSlotAvailable({}, visit), true);
  assert.equal(agendaSlotAvailable({ scheduleBlocks: [scheduleBlock] }, visit), false);
  assert.equal(agendaSlotAvailable({ appointments: [other] }, visit), false);
  assert.equal(agendaSlotAvailable({ appointments: [{ ...other, time: "15:00" }] }, visit), true);
  for (const status of ["Cancelada", "Faltou"]) {
    assert.equal(agendaSlotAvailable({ appointments: [{ ...other, status }] }, visit), true, status);
  }
  const twentyMinuteReturn = { ...visit, time: "14:20", consultationType: "Retorno" };
  assert.equal(agendaSlotAvailable({ appointments: [{ ...other, time: "14:40" }] }, twentyMinuteReturn), true);
  assert.equal(agendaSlotAvailable({ appointments: [{ ...other, time: "14:40" }] }, { ...twentyMinuteReturn, consultationType: "Consulta" }), false);
  assert.equal(agendaSlotAvailable({ appointments: [twentyMinuteReturn] }, { ...visit, time: "14:40" }), true);
});

test("the state API preserves authorized access and rejects competing agenda writes", async context => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by INTEGER)");
  const saveFixture = db.prepare("INSERT OR REPLACE INTO clinic_state VALUES ('main', ?, ?, 1)");
  const readFixture = db.prepare("SELECT payload FROM clinic_state WHERE state_key = 'main'");
  const state = { appointments: [], professionals: [{ id: slot.professionalId, name: slot.professional, specialty: "Gastroenterologia", active: true }] };
  const reset = changes => saveFixture.run(JSON.stringify({ ...state, ...changes }), new Date().toISOString());
  const previous = { db: globalThis.__VIVACLIN_SUPABASE_DB__, env: globalThis.__VIVACLIN_ENV__, ready: globalThis.__VIVACLIN_AUTH_READY__ };
  let role = "Master";
  globalThis.__VIVACLIN_ENV__ = undefined;
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
  globalThis.__VIVACLIN_SUPABASE_DB__ = {
    prepare(query) {
      if (query.includes("FROM auth_sessions")) {
        return { bind: () => ({ first: async () => ({ id: 1, username: "agenda@example.test", display_name: "Conta fictícia", role, must_change_password: 0 }) }) };
      }
      if (/FROM (pacientes|consultas|profissionais|auth_users)\b/.test(query)) return { all: async () => ({ results: [] }) };
      const statement = db.prepare(query);
      const bind = (...args) => ({ first: async () => statement.get(...args), all: async () => ({ results: statement.all(...args) }) });
      return { ...bind(), bind };
    },
  };
  const write = (appointment, professionalId = slot.professionalId) => PUT(new Request("http://127.0.0.1/api/clinic-state", {
    method: "PUT",
    headers: { Cookie: "vivaclin_session=session" },
    body: JSON.stringify({ appointments: [appointment], agendaBooking: { key: medicalRecordStorageKey(appointment), professionalId } }),
  }));
  try {
    for (const allowed of ["Master", "Administrador", "Gerente", "Usuário"]) {
      role = allowed;
      reset();
      const response = await write(visit);
      assert.equal(response.status, 200, `${allowed}: ${await response.text()}`);
      assert.equal(JSON.parse(readFixture.get().payload).appointments.length, 1);
    }
    for (const denied of ["Marketing", "Profissional"]) {
      role = denied;
      reset();
      assert.equal((await write(visit)).status, 403, denied);
    }
    role = "Usuário";
    reset({ users: [{ email: "agenda@example.test", clinicFunction: "Almoxarifado" }] });
    assert.equal((await write(visit)).status, 403);
    role = "Master";
    reset();
    assert.equal((await write(visit, 99)).status, 409);
    reset({ scheduleBlocks: [scheduleBlock] });
    assert.equal((await write(visit)).status, 409);
    reset({ appointments: [{ ...other, time: "14:00" }] });
    assert.equal((await write(visit)).status, 200);
    assert.equal(JSON.parse(readFixture.get().payload).appointments.length, 2);
    reset();
    const responses = await Promise.all([write(visit), write(other)]);
    assert.deepEqual(responses.map(response => response.status).sort(), [200, 409]);
    assert.match((await responses.find(response => response.status === 409).json()).error, /horário selecionado foi mantido/);
    assert.equal(JSON.parse(readFixture.get().payload).appointments.length, 1);

    const config = { minutes: 30, days: [[], [900], [], [], [], [], []] };
    const configure = () => PUT(new Request("http://127.0.0.1/api/clinic-state", {
      method: "PUT", headers: { Cookie: "vivaclin_session=session" },
      body: JSON.stringify({ weeklySchedules: { "42:Presencial": config } }),
    }));
    role = "Usuário";
    assert.equal((await configure()).status, 403);
    role = "Master";
    const saved = await configure();
    assert.equal(saved.status, 200, await saved.text());
    const reloaded = JSON.parse(readFixture.get().payload);
    assert.deepEqual(reloaded.weeklySchedules["42:Presencial"], config);
    assert.equal(reloaded.appointments.length, 1);
    context.mock.timers.enable({ apis: ["Date"], now: new Date("2027-01-02T15:00:00Z") });
    const first2027 = { ...visit, date: "2027-01-04", plan: "Particular", patientId: "patient-a", price: 270,
      requestedDiscount: { mode: "percent", value: 10, reason: "Concessão fictícia" } };
    const patient = { id: "patient-a", name: visit.patient, createdAt: "2026-12-31" };
    for (const createdAt of ["2027-01-01", undefined]) {
      reset({ patients: [{ ...patient, createdAt }] });
      assert.equal((await write(first2027)).status, 422);
    }
    reset({ patients: [patient] });
    assert.equal((await write({ ...first2027, price: 269 })).status, 409);
    assert.equal((await write(first2027)).status, 200);
    const [discounted] = JSON.parse(readFixture.get().payload).appointments;
    assert.equal(discounted.price, 270);
    assert.equal(discounted.requestedDiscount, undefined);
    assert.equal(discounted.consultationDiscount.baseCents, 30000);
    assert.equal(discounted.consultationDiscount.discountCents, 3000);
    assert.equal(discounted.consultationDiscount.grantedById, 1);
    assert.ok(Date.parse(discounted.consultationDiscount.grantedAt));
    const generalSave = await PUT(new Request("http://127.0.0.1/api/clinic-state", {
      method: "PUT", headers: { Cookie: "vivaclin_session=session" },
      body: JSON.stringify({ appointments: [{ ...discounted, price: 300, consultationDiscount: null }] }),
    }));
    assert.equal(generalSave.status, 200);
    assert.deepEqual(JSON.parse(readFixture.get().payload).appointments[0].consultationDiscount, discounted.consultationDiscount);
    assert.equal(JSON.parse(readFixture.get().payload).appointments[0].price, 270);
  } finally {
    globalThis.__VIVACLIN_SUPABASE_DB__ = previous.db;
    globalThis.__VIVACLIN_ENV__ = previous.env;
    globalThis.__VIVACLIN_AUTH_READY__ = previous.ready;
    db.close();
  }
});


test("recurring availability survives snapshot reload and excludes overlaps across modalities", () => {
  const professionals = [{ id: slot.professionalId, name: slot.professional, specialty: "Gastroenterologia", active: true }];
  const presencial = { minutes: 30, days: [[], [870], [], [], [], [], []] };
  const online = { minutes: 30, days: [[], [870, 900], [], [], [], [], []] };
  assert.equal(validWeeklyAvailability(presencial), true);
  assert.equal(validWeeklyAvailability({ ...online, days: [[1]] }), false);
  const initial = { professionals, appointments: [], weeklySchedules: { "42:Presencial": presencial } };
  const merged = mergeClinicStatePayload(initial, { weeklySchedules: { "42:Teleconsulta": online } });
  const state = JSON.parse(JSON.stringify(merged));
  assert.deepEqual(publicAvailableTimes(state, "Gastroenterologia", slot.professional, slot.date), ["14:30", "15:00"]);
  assert.deepEqual(publicAvailableTimes(state, "Gastroenterologia", slot.professional, slot.date, "Consulta", "Teleconsulta"), ["14:30", "15:00"]);
  state.appointments.push({ ...visit, modality: "Presencial" });
  assert.deepEqual(publicAvailableTimes(state, "Gastroenterologia", slot.professional, slot.date, "Consulta", "Teleconsulta"), ["15:00"]);
  assert.deepEqual(publicAvailableTimes(state, "Gastroenterologia", slot.professional, slot.date, "Consulta", "Presencial"), ["15:00"]);
  assert.equal(agendaSlotAvailable(state, { ...other, modality: "Teleconsulta" }), false);
});

test("shared availability keeps the configured 30-minute online grid and merges both former windows", () => {
  const date = "2027-01-05";
  const professionals = [{ id: 42, name: slot.professional, specialty: "Gastroenterologia", active: true }];
  const weeklySchedules = {
    "42:Presencial": { minutes: 15, days: [[], [], [840,855,870,885], [], [], [], []] },
    "42:Teleconsulta": { minutes: 30, days: [[], [], [900,930], [], [], [], []] }
  };
  const state = { professionals, weeklySchedules, appointments: [], consultationIntervals: {
    Gastroenterologia: { startTime: "14:00", endTime: "16:00", intervalMinutes: 5, returnIntervalMinutes: 20 }
  }};
  const grid = sharedWeeklyAvailability(weeklySchedules, 42);
  assert.equal(grid.minutes, 30);
  assert.deepEqual(grid.days[2], [840,870,900,930]);
  assert.deepEqual(sharedWeeklyScheduleUpdate(42, grid)["42:Presencial"], grid);
  for (const modality of ["Presencial","Teleconsulta"]) {
    assert.deepEqual(publicAvailableTimes(state, "Gastroenterologia", slot.professional, date, "Consulta", modality), ["14:00","14:30","15:00","15:30"]);
  }
  state.appointments.push({ ...visit, date, time: "14:00", modality: "Teleconsulta" });
  for (const modality of ["Presencial","Teleconsulta"]) {
    assert.deepEqual(publicAvailableTimes(state, "Gastroenterologia", slot.professional, date, "Consulta", modality), ["14:30","15:00","15:30"]);
    assert.equal(agendaSlotAvailable(state, { ...other, date, time: "14:00", modality }), false);
  }
  state.appointments[0].status = "Cancelada";
  assert.deepEqual(publicAvailableTimes(state, "Gastroenterologia", slot.professional, date, "Consulta", "Presencial"), ["14:00","14:30","15:00","15:30"]);
  assert.deepEqual(publicAvailableTimes(state, "Gastroenterologia", slot.professional, date, "Consulta", "Teleconsulta"), ["14:00","14:30","15:00","15:30"]);
});
