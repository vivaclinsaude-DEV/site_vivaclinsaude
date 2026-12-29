import { consultationMinutesFromTime, consultationTimeFromMinutes, consultationStartTimes, type ConsultationSchedule } from "./consultation-schedule";

// Filters change presentation only. The appointment remains occupied in the
// calendar regardless of its modality or the selected view.
export function agendaModalityLabel(modality: string): string {
  if (modality === "Teleconsulta") return "Teleconsulta (on-line)";
  if (modality === "Presencial") return "Presencial";
  return modality.trim() || "Modalidade não informada";
}

export function agendaMatchesModality(modality: string, filter: string): boolean {
  return !filter || modality === filter;
}

export function agendaOccupiedPresentation(modality: string, filter: string, _startsHere: boolean) {
  return {
    status: "booked" as const,
    label: modality === "Teleconsulta" ? "Tele-Consulta" : agendaModalityLabel(modality),
    highlighted: agendaMatchesModality(modality, filter),
  };
}

// A single display axis for every day. A display cell is NOT an availability
// window: the booking checks still consult the professional's saved windows.

export function agendaWeekRegularTimes(schedules: readonly ConsultationSchedule[], weeklyMinutes?: number): string[] {
  if (!schedules.length) return [];
  if (!weeklyMinutes || !Number.isInteger(weeklyMinutes) || weeklyMinutes <= 0) {
    return [...new Set(schedules.flatMap(consultationStartTimes))].sort();
  }
  const first = Math.min(...schedules.map(schedule => consultationMinutesFromTime(schedule.startTime)));
  const last = Math.max(...schedules.map(schedule => consultationMinutesFromTime(schedule.endTime)));
  const times: string[] = [];
  for (let minute = Math.ceil(first / weeklyMinutes) * weeklyMinutes; minute + weeklyMinutes <= last; minute += weeklyMinutes) {
    times.push(consultationTimeFromMinutes(minute));
  }
  return times;
}

export function agendaWeekDisplayTimes(regular: readonly string[], additional: readonly string[]): string[] {
  return [...new Set([...regular, ...additional])].filter(time => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)).sort();
}

export type AgendaWeekStatus = "free" | "booked" | "blocked" | "past" | "unavailable";

export function agendaWeekEmptySlotStatus(blocked: boolean, past: boolean, available: boolean): Exclude<AgendaWeekStatus, "booked"> {
  return blocked ? "blocked" : past ? "past" : available ? "free" : "unavailable";
}

export function agendaWeekStatusVisible(status: string, filters: readonly string[]): boolean {
  return !filters.length || filters.includes(status);
}
