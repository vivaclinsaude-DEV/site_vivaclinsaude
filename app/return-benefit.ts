import { appointmentBlocksSchedule, normalizeAppointmentWorkflowStatus, normalizeLookupValue } from "./appointment-normalization";
import { defaultClinicDetails } from "./clinic-details";
import { patientAppointmentTime } from "./patient-appointment-policy";
import { legacyMedicalRecordStorageKey } from "./medical-record-storage";
import { professionalNameMatches } from "./professional-access";
import { isInReturnWindow } from "./return-window";

type ReturnVisit = {
  id?: unknown;
  patientId?: unknown;
  date: string;
  time: string;
  patient: string;
  detail: string;
  status: string;
  consultationType?: string;
  returnReferenceKey?: unknown;
  returnForfeited?: unknown;
  scheduleChanges?: unknown;
};

export const isReturnVisit = (appointment: { consultationType?: unknown }) =>
  normalizeLookupValue(appointment.consultationType) === "retorno";

export const isPatientCancellation = (status: string) =>
  normalizeLookupValue(normalizeAppointmentWorkflowStatus(status)) === "desmarcada pelo paciente";

export function returnCancellationIsLate(date: string, time: string, canceledAt: number, hours: number) {
  return hours > 0 && patientAppointmentTime(date, time) - canceledAt < hours * 3_600_000;
}

export function returnWasForfeited(appointment: ReturnVisit) {
  if (!isReturnVisit(appointment)) return false;
  if (appointment.returnForfeited === true || normalizeAppointmentWorkflowStatus(appointment.status) === "Faltou") return true;
  if (!isPatientCancellation(appointment.status) || appointment.returnForfeited === false || !Array.isArray(appointment.scheduleChanges)) return false;
  const cancellation = [...appointment.scheduleChanges].reverse().find(change =>
    change?.kind === "Cancelamento" && change.requestedBy === "Paciente" &&
    change.previousDate === appointment.date && change.previousTime === appointment.time.slice(0, 5));
  return typeof cancellation?.recordedAt === "string" && returnCancellationIsLate(
    appointment.date, appointment.time, Date.parse(cancellation.recordedAt), defaultClinicDetails.portalAppointmentNoticeHours,
  );
}

export function returnUsesBenefit(appointment: ReturnVisit) {
  return isReturnVisit(appointment) && (appointmentBlocksSchedule(appointment.status) || returnWasForfeited(appointment));
}

export function returnConsultationKey(appointment: ReturnVisit) {
  if (appointment.id != null) return `id:${appointment.id}`;
  return legacyMedicalRecordStorageKey({ ...appointment, id: undefined });
}

export function sameScheduledReturnCare(left: ReturnVisit, right: ReturnVisit) {
  const [leftSpecialty, leftProfessional] = left.detail.split("•");
  const [rightSpecialty, rightProfessional] = right.detail.split("•");
  return (left.patientId && right.patientId
    ? String(left.patientId) === String(right.patientId)
    : normalizeLookupValue(left.patient) === normalizeLookupValue(right.patient)) &&
    normalizeLookupValue(leftSpecialty) === normalizeLookupValue(rightSpecialty) &&
    professionalNameMatches(leftProfessional?.trim() || "", rightProfessional?.trim() || "");
}

export function returnOrigin<T extends ReturnVisit>(appointments: readonly T[], visit: T, sameCare: (left: T, right: T) => boolean) {
  const candidates = appointments.filter(item => normalizeAppointmentWorkflowStatus(item.status) === "Finalizada" &&
    !isReturnVisit(item) && sameCare(item, visit));
  if (typeof visit.returnReferenceKey === "string" && visit.returnReferenceKey) {
    return candidates.find(item => returnConsultationKey(item) === visit.returnReferenceKey || legacyMedicalRecordStorageKey({ ...item, id: undefined }) === visit.returnReferenceKey);
  }
  return candidates.filter(item => isInReturnWindow(item.date, visit.date)).sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time))[0];
}

export function returnBenefitTaken<T extends ReturnVisit>(appointments: readonly T[], reference: T, sameCare: (left: T, right: T) => boolean, ignore?: (item: T) => boolean) {
  return appointments.some(visit => returnUsesBenefit(visit) && !ignore?.(visit) &&
    returnOrigin(appointments, visit, sameCare) === reference);
}


export const lateReturnAuditTitle = "Retorno fora do prazo confirmado";

export function lateReturnAudit(visit: ReturnVisit, justification: string, actor: { name: string; username: string; role: string }, recordedAt: Date) {
  const when = recordedAt.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const date = visit.date.split("-").reverse().join("/");
  return {
    id: crypto.randomUUID(),
    title: lateReturnAuditTitle,
    detail: `${visit.patient} • ${visit.detail} • Retorno em ${date} às ${visit.time.slice(0, 5)} • Justificativa: ${justification}`,
    user: `${actor.name} (${actor.username}) • ${actor.role}`,
    when,
    recordedAt: recordedAt.toISOString(),
  };
}
