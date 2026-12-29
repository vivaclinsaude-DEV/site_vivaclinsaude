export type ScheduleChangeOrigin = "Clínica" | "Paciente";
export type ScheduleChangeKind = "Cancelamento" | "Remarcação";

export type AppointmentScheduleSnapshot = {
  id?: number;
  patient?: string;
  date: string;
  time: string;
  detail: string;
};

export type AppointmentScheduleChange = {
  id: number;
  appointmentId?: number;
  patient: string;
  kind: ScheduleChangeKind;
  requestedBy: ScheduleChangeOrigin;
  recordedAt: string;
  recordedBy: string;
  previousDate: string;
  previousTime: string;
  previousProfessional: string;
  nextDate?: string;
  nextTime?: string;
  nextProfessional?: string;
};

export type AppointmentWithScheduleChanges = {
  scheduleChanges?: AppointmentScheduleChange[];
};

const professionalFromDetail = (detail: string) => detail.split("•").pop()?.trim() || detail;

export const appointmentWasRescheduled = (
  previous: AppointmentScheduleSnapshot,
  next: AppointmentScheduleSnapshot,
) => previous.date !== next.date ||
  previous.time.slice(0, 5) !== next.time.slice(0, 5) ||
  previous.detail.trim() !== next.detail.trim();

export function createAppointmentScheduleChange(
  kind: ScheduleChangeKind,
  requestedBy: ScheduleChangeOrigin,
  previous: AppointmentScheduleSnapshot,
  next: AppointmentScheduleSnapshot | undefined,
  recordedBy: string,
  recordedAt = new Date(),
): AppointmentScheduleChange {
  return {
    id: recordedAt.getTime(),
    appointmentId: previous.id,
    patient: previous.patient || "Paciente não identificado",
    kind,
    requestedBy,
    recordedAt: recordedAt.toISOString(),
    recordedBy,
    previousDate: previous.date,
    previousTime: previous.time.slice(0, 5),
    previousProfessional: professionalFromDetail(previous.detail),
    ...(next ? {
      nextDate: next.date,
      nextTime: next.time.slice(0, 5),
      nextProfessional: professionalFromDetail(next.detail),
    } : {}),
  };
}

export function scheduleChangeStatistics(items: readonly AppointmentWithScheduleChanges[]) {
  const statistics = {
    cancellationsByClinic: 0,
    cancellationsByPatient: 0,
    reschedulesByClinic: 0,
    reschedulesByPatient: 0,
  };
  for (const item of items) {
    for (const change of item.scheduleChanges || []) {
      if (change.kind === "Cancelamento" && change.requestedBy === "Clínica") statistics.cancellationsByClinic += 1;
      if (change.kind === "Cancelamento" && change.requestedBy === "Paciente") statistics.cancellationsByPatient += 1;
      if (change.kind === "Remarcação" && change.requestedBy === "Clínica") statistics.reschedulesByClinic += 1;
      if (change.kind === "Remarcação" && change.requestedBy === "Paciente") statistics.reschedulesByPatient += 1;
    }
  }
  return statistics;
}
