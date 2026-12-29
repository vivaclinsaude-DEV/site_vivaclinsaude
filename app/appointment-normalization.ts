import { isAdministrativeRole } from "./user-role";
export type AppointmentIdentity = {
  id?: number;
  date: string;
  time: string;
  patient: string;
  detail: string;
  status?: string;
};

export const normalizeLookupValue = (value: unknown) => {
  const text = typeof value === "string" ? value : "";
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("pt-BR");
};

export const annulledAppointmentStatus = "Anulada";
export const isAppointmentAnnulled = (status: string) => normalizeLookupValue(status) === "anulada";

export const isAppointmentCareLocked = (status: string) => {
  const normalized = normalizeLookupValue(status);
  return isAppointmentAnnulled(status) || normalized.includes("em atendimento") ||
    normalized.includes("finaliz") ||
    normalized.includes("realiz") ||
    normalized === "atendido";
};

export const isAppointmentCanceled = (status: string) => {
  const normalized = normalizeLookupValue(status);
  return isAppointmentAnnulled(status) || normalized.startsWith("cancelad") || normalized.startsWith("desmarcad");
};

export const normalizeAppointmentCancellationStatus = (status: string) => {
  const normalized = normalizeLookupValue(status);
  if (normalized === "desmarcado pelo paciente") return "Desmarcada pelo Paciente";
  if (normalized === "desmarcado pela clinica") return "Desmarcada pela Clínica";
  return status;
};

export const normalizeAppointmentWorkflowStatus = (status: string) => {
  const normalized = normalizeLookupValue(status);
  if (isAppointmentCanceled(status)) return normalizeAppointmentCancellationStatus(status);
  if (normalized === "aguardando atendimento" || normalized.includes("check-in") || normalized.includes("check in")) return "Aguardando Atendimento";
  if (normalized.includes("finaliz") || normalized.includes("realiz") || normalized === "atendido") return "Finalizada";
  if (normalized.includes("em atendimento")) return "Em atendimento";
  if (normalized === "consulta confirmada" || normalized.includes("aguardando chegar") || normalized === "confirmada") return "Aguardando Chegar";
  if (normalized.includes("falt")) return "Faltou";
  if (normalized.includes("agend")) return "Agendada";
  return status || "Agendada";
};

export const canCancelAppointment = (status: string, role: string) =>
  !isAppointmentCanceled(status) && (
    !isAppointmentCareLocked(status) ||
    (isAdministrativeRole(role) && normalizeAppointmentWorkflowStatus(status) === "Em atendimento")
  );

export const appointmentBlocksSchedule = (status: string) =>
  !isAppointmentCanceled(status) && normalizeAppointmentWorkflowStatus(status) !== "Faltou";

export const appointmentStatusTone = (status: string) => {
  const normalizedStatus = normalizeAppointmentWorkflowStatus(status);
  if (normalizedStatus === "Finalizada") return "green";
  if (normalizedStatus === "Em atendimento") return "blue";
  if (normalizedStatus === "Aguardando Atendimento" || normalizedStatus === "Aguardando Chegar") return "amber";
  return "gray";
};

export const appointmentQueueStatusLabel = (status: string) => {
  const normalizedStatus = normalizeAppointmentWorkflowStatus(status);
  return normalizedStatus === "Finalizada" ? "Atendido" : normalizedStatus;
};

export const appointmentWorkflowPriority = (status: string | undefined) => {
  const normalized = normalizeAppointmentWorkflowStatus(status || "Agendada");
  if (normalized === "Finalizada") return 100;
  if (normalized === "Faltou" || isAppointmentCanceled(normalized)) return 90;
  if (normalized === "Em atendimento") return 80;
  if (normalized === "Aguardando Atendimento") return 60;
  if (normalized === "Aguardando Chegar") return 40;
  return 20;
};

const professionalFromDetail = (detail: string) => detail.split("•").pop()?.trim() || detail;
const specialtyFromDetail = (detail: string) => detail.split("•")[0]?.trim() || detail;

const duplicateAppointmentKey = (appointment: AppointmentIdentity) => [
  appointment.date,
  appointment.time.slice(0, 5),
  normalizeLookupValue(appointment.patient),
  normalizeLookupValue(specialtyFromDetail(appointment.detail)),
  normalizeLookupValue(professionalFromDetail(appointment.detail)),
].join("::");

export function deduplicateAppointments<T extends AppointmentIdentity>(items: readonly T[]) {
  const unique = new Map<string, T>();
  for (const item of items) {
    const key = duplicateAppointmentKey(item);
    const existing = unique.get(key);
    if (!existing) {
      unique.set(key, item);
      continue;
    }

    const existingId = Number.isFinite(existing.id) ? Number(existing.id) : -1;
    const candidateId = Number.isFinite(item.id) ? Number(item.id) : -1;
    const statusOwner = appointmentWorkflowPriority(item.status) > appointmentWorkflowPriority(existing.status) ? item : existing;
    const newest = candidateId > existingId ? item : existing;
    const oldest = newest === item ? existing : item;
    unique.set(key, { ...oldest, ...newest, status: normalizeAppointmentWorkflowStatus(statusOwner.status || "Agendada") } as T);
  }
  return Array.from(unique.values());
}

export function uniqueNormalizedValues(values: readonly unknown[]) {
  const unique = new Map<string, string>();
  for (const value of values) {
    const displayValue = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
    const key = normalizeLookupValue(displayValue);
    if (key && !unique.has(key)) unique.set(key, displayValue);
  }
  return Array.from(unique.values()).sort((left, right) => left.localeCompare(right, "pt-BR"));
}

const privateConsultationRates: Readonly<Record<string, number>> = {
  gastroenterologia: 180,
  reumatologia: 180,
  geriatria: 180,
  "clinico geral": 150,
  "clinica geral": 150,
};

export function privateConsultationRate(specialty: unknown, plan: unknown, consultationType: unknown) {
  const type = normalizeLookupValue(consultationType);
  if (normalizeLookupValue(plan) !== "particular" || (type && type !== "consulta")) return undefined;
  const key = normalizeLookupValue(specialty);
  return Object.hasOwn(privateConsultationRates, key) ? privateConsultationRates[key] : undefined;
}

function privateAppointmentPrice(appointment: Record<string, unknown>, status: string) {
  if (appointment.consultationDiscount) return undefined;
  const date = typeof appointment.date === "string" ? appointment.date.trim().slice(0, 10) : "";
  const historical = status === "Finalizada" && date >= "2026-01-01" && date <= "2026-10-31";
  const scheduled = ["Agendada", "Aguardando Chegar", "Aguardando Atendimento"].includes(status) && date >= "2026-01-01" && date <= "2026-10-31";
  const attendance = normalizeLookupValue(appointment.attendanceType);
  if ((!historical && !scheduled) || attendance === "convenio") return undefined;

  const specialty = typeof appointment.detail === "string" ? appointment.detail.split("•")[0] : "";
  return privateConsultationRate(specialty, normalizeLookupValue(appointment.plan) || attendance, appointment.consultationType);
}

export function normalizeAppointmentForDisplay<T extends Record<string, unknown>>(appointment: T) {
  const text = (value: unknown, fallback: string) =>
    typeof value === "string" && value.trim() ? value.trim() : fallback;
  const patient = text(appointment.patient, "Paciente não informado");
  const numericPrice = typeof appointment.price === "number"
    ? appointment.price
    : Number(appointment.price);

  const status = normalizeAppointmentWorkflowStatus(text(appointment.status, "Agendada"));
  return {
    ...appointment,
    date: text(appointment.date, ""),
    time: text(appointment.time, "00:00").slice(0, 5),
    initials: text(appointment.initials, patient.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toLocaleUpperCase("pt-BR") || "--"),
    patient,
    detail: text(appointment.detail, "Especialidade não informada • Profissional não informado"),
    plan: text(appointment.plan, "Particular"),
    consultationType: text(appointment.consultationType, "Consulta"),
    modality: text(appointment.modality, "Presencial"),
    price: appointment.price != null && appointment.price !== "" && Number.isFinite(numericPrice)
      ? numericPrice : privateAppointmentPrice(appointment, status) ?? 0,
    paid: appointment.paid === true,
    status,
    tone: appointmentStatusTone(status),
  };
}
