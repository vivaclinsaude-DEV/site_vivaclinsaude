import { normalizeAppointmentWorkflowStatus } from "./appointment-normalization";
import { medicalRecordStorageKey, type MedicalRecordAppointmentIdentity } from "./medical-record-storage";

export const doctorCorrectionTitle = "Correção do médico responsável";

type CorrectionAppointment = MedicalRecordAppointmentIdentity & { status: string; responsibleDoctor?: string };
export type DoctorCorrection = {
  key: string;
  originalDetail: string;
  previous: string;
  doctor: string;
  actor: string;
  when: string;
  reason: string;
};

export const responsibleDoctor = (appointment: Pick<CorrectionAppointment, "detail" | "responsibleDoctor">) =>
  appointment.responsibleDoctor || appointment.detail.split("•").at(-1)?.trim() || "";

export function appointmentResponsibilityDetail(appointment: Pick<CorrectionAppointment, "detail" | "responsibleDoctor">) {
  if (!appointment.responsibleDoctor) return appointment.detail;
  const parts = appointment.detail.split("•");
  return [...parts.slice(0, -1).map(part => part.trim()), appointment.responsibleDoctor].join(" • ");
}

export function applyDoctorCorrections<T extends CorrectionAppointment>(appointments: readonly T[], corrections: readonly DoctorCorrection[]) {
  const byKey = new Map(corrections.map(correction => [correction.key, correction]));
  return appointments.map(appointment => {
    const original = { ...appointment };
    delete original.responsibleDoctor;
    const correction = byKey.get(medicalRecordStorageKey(appointment));
    return {
      ...original,
      ...(correction?.originalDetail === appointment.detail && normalizeAppointmentWorkflowStatus(appointment.status) === "Finalizada"
        ? { responsibleDoctor: correction.doctor }
        : {}),
    } as T;
  });
}

export function doctorCorrectionAudit(correction: DoctorCorrection) {
  return {
    title: doctorCorrectionTitle,
    detail: `${correction.key.startsWith("consulta-id::") ? "Consulta #" + correction.key.slice(13) : correction.key} • ${correction.previous} → ${correction.doctor} • Motivo: ${correction.reason}`,
    user: correction.actor,
    when: correction.when,
  };
}
