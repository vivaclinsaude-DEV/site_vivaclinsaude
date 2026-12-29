import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { agendaModalityLabel, agendaMatchesModality, agendaOccupiedPresentation } from "../app/agenda-presentation.ts";
import { sharedWeeklyAvailability, sharedWeeklyScheduleUpdate } from "../app/weekly-availability.ts";

test("9.7.30: a modalidade de um agendamento permanece identificada com qualquer filtro", () => {
  for (const filter of ["", "Presencial", "Teleconsulta"]) {
    for (const modality of ["Presencial", "Teleconsulta"]) {
      const item = agendaOccupiedPresentation(modality, filter, true);
      assert.equal(item.status, "booked");
      assert.equal(item.label, modality === "Teleconsulta" ? "Tele-Consulta" : "Presencial");
      assert.equal(item.highlighted, !filter || filter === modality);
      assert.equal(agendaOccupiedPresentation(modality, filter, false).label, modality === "Teleconsulta" ? "Tele-Consulta" : "Presencial");
    }
  }
  assert.equal(agendaMatchesModality("Presencial", ""), true);
  assert.equal(agendaMatchesModality("Presencial", "Teleconsulta"), false);
  assert.equal(agendaModalityLabel("Atendimento domiciliar"), "Atendimento domiciliar");
});

test("9.7.30: cada profissional conserva sua própria grade; mudar configuração compartilha só os dois registros do profissional", () => {
  const danielle = { minutes: 30, days: [[], [], [480,510,540], [], [], [], []] };
  const julianaInPerson = { minutes: 30, days: [[], [840,870], [], [], [], [], []] };
  const julianaOnline = { minutes: 30, days: [[], [], [840,870], [], [], [], []] };
  const schedules = { "1:Presencial": danielle, "1:Teleconsulta": danielle, "2:Presencial": julianaInPerson, "2:Teleconsulta": julianaOnline };
  const before = JSON.stringify(schedules);
  const merged = sharedWeeklyAvailability(schedules, 2);
  assert.deepEqual(merged.days[1], [840,870]);
  assert.deepEqual(merged.days[2], [840,870]);
  assert.deepEqual(sharedWeeklyAvailability(schedules, 1), danielle);
  assert.equal(JSON.stringify(schedules), before);
  assert.deepEqual(Object.keys(sharedWeeklyScheduleUpdate(2, merged)).sort(), ["2:Presencial","2:Teleconsulta"]);
});

test("9.7.30: interface mantém os cinco filtros, separa modalidade de disponibilidade e começa com todas", () => {
  const source = readFileSync(new URL("../app/ClinicSystem.tsx", import.meta.url), "utf8");
  const agenda = source.slice(source.indexOf('if (view === "Agenda do Dia") {'));
  assert.match(source, /\[agendaModality, setAgendaModality\] = useState\(""\)/);
  assert.match(agenda, /Todas as modalidades/);
  for (const status of ["free","booked","blocked","past","unavailable"]) assert.ok(agenda.includes('["'+status+'",'));
  assert.match(agenda, /agendaOccupiedPresentation\(item\.modality, agendaModality/);
  assert.match(agenda, /agendaWeekVisible\(display\.status\)/);
  assert.doesNotMatch(agenda, /activeModalities\.includes\(agendaModality\)/);
  assert.doesNotMatch(agenda, /item\.modality === agendaModality/);
  assert.match(agenda, /openAgendaBooking\(date, row\.time, selectedAgendaProfessionalRecord, row\.availableSpecialties, defaultBookingModality\)/);
});
