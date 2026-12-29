import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { agendaWeekRegularTimes, agendaWeekDisplayTimes, agendaWeekEmptySlotStatus, agendaWeekStatusVisible } from "../app/agenda-presentation.ts";
import { sharedWeeklyAvailability, weeklyDay, weeklyWindowAllows } from "../app/weekly-availability.ts";

const specialty = { startTime: "08:00", endTime: "19:00", intervalMinutes: 5, returnIntervalMinutes: 20 };
const days = [[], [840], [], [], [], [], []];
const sunday = [[510,540,570], [], [], [], [], [], []];
const schedule = { "2:Presencial": { minutes: 30, days }, "2:Teleconsulta": { minutes: 30, days: sunday } };

test("9.7.31: grade completa e comum em dias vazios, sem criar horários disponíveis", () => {
  const snapshot = JSON.stringify(schedule);
  const weekly = sharedWeeklyAvailability(schedule, 2);
  const times = agendaWeekRegularTimes([specialty], weekly.minutes);
  assert.equal(times.length, 22);
  assert.equal(times[0], "08:00");
  assert.equal(times.at(-1), "18:30");
  assert.ok(times.includes("14:00"));
  assert.ok(!times.includes("08:05"));
  for (const date of ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-10"]) {
    const rows = times.map(time => {
      const [h,m] = time.split(":").map(Number);
      const start = h * 60 + m;
      const available = weeklyDay(weekly,date).includes(start) && weeklyWindowAllows(weekly,date,start,30);
      return {time,status: agendaWeekEmptySlotStatus(false,false,available)};
    });
    assert.deepEqual(rows.map(row => row.time), times);
    assert.equal(rows.filter(row=>row.status==="free").length, date.endsWith("04") ? 1 : date.endsWith("10") ? 3 : 0);
    assert.equal(rows.find(row=>row.time==="08:00").status,"unavailable");
  }
  assert.equal(JSON.stringify(schedule),snapshot);
});

test("9.7.31: filtro individual, cumulativo e limpo mantém ordem e distingue bloqueio de ausência de configuração", () => {
  const rows = [
    { time:"08:00", status:agendaWeekEmptySlotStatus(true,false,false) },
    { time:"08:30", status:agendaWeekEmptySlotStatus(false,false,true) },
    { time:"09:00", status:"booked" },
    { time:"09:30", status:agendaWeekEmptySlotStatus(false,true,true) },
    { time:"10:00", status:agendaWeekEmptySlotStatus(false,false,false) },
  ];
  const visible = filters => rows.map(row=>agendaWeekStatusVisible(row.status,filters)?row.time:null);
  assert.deepEqual(visible([]),["08:00","08:30","09:00","09:30","10:00"]);
  assert.deepEqual(visible(["free"]),[null,"08:30",null,null,null]);
  assert.deepEqual(visible(["booked"]),[null,null,"09:00",null,null]);
  assert.deepEqual(visible(["free","booked"]),[null,"08:30","09:00",null,null]);
  assert.deepEqual(visible(["blocked"]),["08:00",null,null,null,null]);
  assert.deepEqual(visible(["past"]),[null,null,null,"09:30",null]);
  assert.deepEqual(visible(["unavailable"]),[null,null,null,null,"10:00"]);
});

test("9.7.31: horário histórico fora do intervalo aparece em posição cronológica sem criar nova grade de cinco minutos", () => {
  const regular = agendaWeekRegularTimes([specialty],30);
  const times = agendaWeekDisplayTimes(regular,["14:15","08:00","24:00","filtrado"]);
  assert.equal(times.length,23);
  assert.deepEqual(times.slice(times.indexOf("14:00"), times.indexOf("14:00")+3),["14:00","14:15","14:30"]);
  assert.ok(!regular.includes("14:15"));
});

test("9.7.31: grade semanal usa horário comum, células persistentes e condição de disponibilidade original", () => {
  const source=readFileSync(new URL("../app/ClinicSystem.tsx",import.meta.url),"utf8");
  const css=readFileSync(new URL("../app/globals.css",import.meta.url),"utf8");
  assert.match(source,/rowsForAgendaDay\(date, dayAppointments, blocksForAgendaDay\(date\), weekDisplayTimes\)/);
  assert.match(source,/className="agenda-week-row" data-time=\{row.time\}/);
  assert.match(source,/visibility: agendaWeekVisible\(status\) \? undefined : "hidden"/);
  assert.match(source,/if \(weekly \? !weeklyDay\(weekly, date\)\?\.includes\(slotStart\)/);
  assert.match(css,/grid-template-rows: subgrid/);
  assert.doesNotMatch(source,/if \(configuredDay \? !configuredDay\.includes\(minutesFromTime\(row\.time\)\)/);
});
