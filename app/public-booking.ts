import { portalInsuranceKey } from "./portal-insurance";
import { readPortalBookingWindowDays } from "./clinic-details";
import { isPortalBookingDateAllowed, isPortalSlotBookable } from "./patient-appointment-policy";
import { isReturnVisit, returnBenefitTaken, returnConsultationKey } from "./return-benefit";
import { consultationPriceQuote, pricingDateInSaoPaulo, type DatedPricingRule } from "./consultation-price-validity";
import { isInReturnWindow, returnWindow } from "./return-window";
import { appointmentBlocksSchedule, normalizeLookupValue } from "./appointment-normalization";
import { consultationStartTimes, consultationTimeFromMinutes, normalizeConsultationSchedule, type ConsultationSchedule } from "./consultation-schedule";
import { scheduleBlockCovers, type ScheduleBlock } from "./schedule-blocks";
import { professionalNameMatches } from "./professional-access";
import { isAestheticSpecialty, type AestheticService } from "./aesthetic-services";

export type PublicBookingProfessional = { name: string; specialties: string[] };
export type PublicBookingCatalog = {
  maxBookingDays: number;
  modalities: string[];
  specialties: string[];
  professionals: PublicBookingProfessional[];
  plans: string[];
  insurancePlans: string[];
  acquisitionSources: string[];
  prices: Record<string, Record<string, number | null>>;
};

import { sharedWeeklyAvailability, weeklyDay, weeklyWindowAllows, type WeeklySchedules } from "./weekly-availability";

export type PublicBookingAppointment = {
  date: string;
  time: string;
  patient: string;
  detail: string;
  status: string;
  consultationType?: string;
  [key: string]: unknown;
};

type PublicProfessionalRecord = {
  id?: number;
  name?: string;
  email?: string;
  specialty?: string;
  serviceProvided?: string;
  active?: boolean;
};

type SettingItem = { name?: string; active?: boolean; aestheticService?: Omit<AestheticService, "name"> };
type PublicPricingRule = DatedPricingRule;

export type DoctorReturnAuthorization = { title: string; user: string; doctor: string; when: string; detail: string; reason?: string };

export const doctorReturnAuthorizationTitle = "Retorno fora do prazo autorizado pelo médico";

export type PublicBookingState = {
  weeklySchedules?: WeeklySchedules;
  patients?: Array<{ id?: string; name?: string; cpf?: string; createdAt?: string; phone?: string; email?: string }>;
  doctorReturnAuthorizations?: Record<string, DoctorReturnAuthorization>;
  clinicDetails?: unknown;
  appointments?: PublicBookingAppointment[];
  professionals?: PublicProfessionalRecord[];
  scheduleBlocks?: ScheduleBlock[];
  configItems?: Record<string, SettingItem[]>;
  consultationIntervals?: Record<string, unknown>;
  pricingRules?: PublicPricingRule[];
};

export const PUBLIC_SPECIALTIES = [
  "Clínico Geral",
  "Geriatria",
  "Gastroenterologia",
  "Reumatologia",
  "Psicologia",
  "Nutrição",
  "Nutrição Oncológica",
  "Esteticista",
] as const;

const DEFAULT_SCHEDULES: Record<string, ConsultationSchedule> = {
  "Clínico Geral": { startTime: "08:00", endTime: "18:00", intervalMinutes: 30, returnIntervalMinutes: 20 },
  Geriatria: { startTime: "08:00", endTime: "18:00", intervalMinutes: 30, returnIntervalMinutes: 20 },
  Gastroenterologia: { startTime: "08:00", endTime: "18:00", intervalMinutes: 30, returnIntervalMinutes: 20 },
  Reumatologia: { startTime: "08:00", endTime: "18:00", intervalMinutes: 30, returnIntervalMinutes: 20 },
  Psicologia: { startTime: "08:00", endTime: "18:00", intervalMinutes: 60, returnIntervalMinutes: 20 },
  Nutrição: { startTime: "08:00", endTime: "18:00", intervalMinutes: 90, returnIntervalMinutes: 20 },
  "Nutrição Oncológica": { startTime: "08:00", endTime: "18:00", intervalMinutes: 90, returnIntervalMinutes: 20 },
  Esteticista: { startTime: "08:00", endTime: "18:00", intervalMinutes: 60, returnIntervalMinutes: 20 },
};

const normalizeSpecialty = (value: string) => {
  const normalized = normalizeLookupValue(value.replace(/—.*$/, ""));
  if (normalized === "clinica geral") return "clinico geral";
  return normalized;
};

const specialtiesFromProfessional = (value = "") => PUBLIC_SPECIALTIES.filter(specialty =>
  normalizeSpecialty(value).includes(normalizeSpecialty(specialty))
);

function isInternalSystemAccount(professional: PublicProfessionalRecord) {
  const name = normalizeLookupValue(professional.name || "");
  const systemLogin = /^sistema@vivaclin(?:saude)?(?:\.[a-z0-9-]+)*$/i;
  return name === "sistema vivaclin" || name === "sistema vivaclin saude"
    || [professional.name, professional.email].some(value => systemLogin.test(value?.trim() || ""));
}

export function publicBookingModalities(state: PublicBookingState) {
  const supported = ["Presencial", "Teleconsulta"];
  const configured = state.configItems?.["Modalidades de atendimento"];
  return configured ? supported.filter(modality => configured.some(item =>
    item.active !== false && normalizeLookupValue(item.name) === normalizeLookupValue(modality))) : supported;
}

export function publicBookingPatient<T extends { name?: unknown; cpf?: unknown }>(
  patients: readonly T[], name: string, rawCpf?: string,
) {
  const cpf = String(rawCpf || "").replace(/\D/g, "");
  return patients.find(patient => cpf
    ? String(patient.cpf || "").replace(/\D/g, "") === cpf
    : normalizeLookupValue(patient.name) === normalizeLookupValue(name));
}

// Only expose active, approved agreements. If the old and current names
// coexist, prefer the active full name and expose one selection, not duplicates.
export function publicBookingInsurancePlans(state: PublicBookingState): string[] {
  const plans = new Map<string, string>();
  for (const item of state.configItems?.["Convênios"] || []) {
    const key = portalInsuranceKey(item.name);
    if (item.active === false || !key || !item.name) continue;
    const configuredName = item.name.trim();
    if (!plans.has(key) || normalizeLookupValue(configuredName) === normalizeLookupValue(key)) {
      plans.set(key, configuredName);
    }
  }
  return [...plans.entries()].sort(([left], [right]) => left.localeCompare(right, "pt-BR")).map(([, plan]) => plan);
}

export function publicBookingCatalog(state: PublicBookingState, date = pricingDateInSaoPaulo(), professional = "", patientCreatedAt?: unknown): PublicBookingCatalog {
  const configuredSpecialties = (state.configItems?.["Especialidades"] || [])
    .filter(item => item.active !== false && item.name)
    .map(item => PUBLIC_SPECIALTIES.find(specialty => normalizeSpecialty(specialty) === normalizeSpecialty(item.name || "")))
    .filter((item): item is (typeof PUBLIC_SPECIALTIES)[number] => Boolean(item));
  const allowedSpecialties = new Set(configuredSpecialties.length ? configuredSpecialties : PUBLIC_SPECIALTIES);
  const professionals = (state.professionals || [])
    .filter(item => item.active !== false && item.name && !isInternalSystemAccount(item))
    .map(item => ({
      name: String(item.name).trim(),
      specialties: specialtiesFromProfessional(`${item.specialty || ""} ${item.serviceProvided || ""}`)
        .filter(specialty => allowedSpecialties.has(specialty)),
    }))
    .filter(item => item.specialties.length > 0)
    .sort((left, right) => left.name.localeCompare(right.name, "pt-BR"));
  const specialties = Array.from(new Set(professionals.flatMap(item => item.specialties)))
    .sort((left, right) => left.localeCompare(right, "pt-BR"));
  const insurancePlans = publicBookingInsurancePlans(state);
  const acquisitionSources = Array.from(new Set((state.configItems?.["Como conheceu a clínica?"] || [])
    .filter(item => item.active !== false && item.name)
    .map(item => String(item.name).trim())))
    .sort((left, right) => left.localeCompare(right, "pt-BR"));
  const activePlans = ["Particular", ...insurancePlans];
  const prices = Object.fromEntries(specialties.map(specialty => [specialty, Object.fromEntries(activePlans.map(plan => {
    const quote = publicBookingPrice(state, specialty, plan, "Consulta", date, professional, patientCreatedAt);
    return [plan, quote.patientVisible ? quote.amount : null];
  }))]));
  return { maxBookingDays: readPortalBookingWindowDays(state.clinicDetails), modalities: publicBookingModalities(state), specialties, professionals, plans: activePlans, insurancePlans, acquisitionSources, prices };
}

export function publicBookingPrice(state: PublicBookingState, specialty: string, plan: string, consultationType: string,
  date = pricingDateInSaoPaulo(), professional = "", patientCreatedAt?: unknown, _markedOn = pricingDateInSaoPaulo()) {
  if (normalizeLookupValue(consultationType) === "retorno") {
    return { amount: 0, patientVisible: true, label: "Retorno sem cobrança, sujeito à validação do prazo ou da autorização da clínica." };
  }
  const quote = consultationPriceQuote(state.pricingRules || [], specialty, plan, consultationType, date, professional, patientCreatedAt);
  const amount = quote.amount;
  const patientVisible = !normalizeLookupValue(plan).includes("ipsm");
  return {
    amount: Math.max(0, Math.round(amount * 100) / 100),
    patientVisible,
    label: patientVisible ? "Valor estimado da consulta." : "Pagamento realizado diretamente pelo IPSM.",
  };
}

const minutesFromTime = (time: string) => {
  const [hour, minute] = time.slice(0, 5).split(":").map(Number);
  return hour * 60 + minute;
};

const professionalFromDetail = (detail: string) => detail.split("•").at(-1)?.trim() || detail;
const specialtyFromDetail = (detail: string) => detail.split("•")[0]?.trim() || detail;

export function publicBookingSchedule(state: PublicBookingState, specialty: string) {
  const fallback = DEFAULT_SCHEDULES[specialty];
  if (!fallback) return null;
  return normalizeConsultationSchedule(state.consultationIntervals?.[specialty], fallback);
}

export function publicAvailableTimes(state: PublicBookingState, specialty: string, professional: string, date: string, consultationType = "Consulta", modality = "Presencial") {
  if (isAestheticSpecialty(specialty) && normalizeLookupValue(consultationType) === "retorno") return [];
  const catalog = publicBookingCatalog(state);
  const validProfessional = catalog.professionals.some(item =>
    item.name === professional && item.specialties.includes(specialty)
  );
  const schedule = publicBookingSchedule(state, specialty);
  if (!validProfessional || !schedule) return [];
  return availableProfessionalTimes(state, schedule, professional, date, consultationType, false, undefined, modality);
}

function availableProfessionalTimes(state: PublicBookingState, schedule: ConsultationSchedule, professional: string, date: string, consultationType: string, includeSequentialStarts = false, serviceMinutes?: number, modality = "Presencial") {
  const professionalId = state.professionals?.find(item => item.active && item.name && professionalNameMatches(item.name, professional))?.id;
  const weekly = sharedWeeklyAvailability(state.weeklySchedules, professionalId);
  const cadence = normalizeLookupValue(consultationType) === "retorno" ? schedule.returnIntervalMinutes : schedule.intervalMinutes;
  const duration = serviceMinutes ?? cadence;
  const occupied = (state.appointments || []).filter(appointment =>
    appointmentBlocksSchedule(appointment.status) && appointment.date === date &&
    professionalNameMatches(professionalFromDetail(appointment.detail), professional),
  ).map(appointment => {
    const existingSchedule = publicBookingSchedule(state, specialtyFromDetail(appointment.detail));
    const start = minutesFromTime(appointment.time);
    const length = normalizeLookupValue(appointment.consultationType || "") === "retorno"
      ? existingSchedule?.returnIntervalMinutes || 20
      : (isAestheticSpecialty(specialtyFromDetail(appointment.detail)) && typeof appointment.aestheticDuration === "number"
        ? appointment.aestheticDuration : existingSchedule?.intervalMinutes || 30);
    return { start, end: start + length };
  });
  const candidates = new Set(weekly
    ? (weeklyDay(weekly, date) ?? []).map(consultationTimeFromMinutes)
    : consultationStartTimes({ ...schedule, intervalMinutes: cadence }));
  if (includeSequentialStarts && !weekly) {
    for (const slot of occupied) {
      if (slot.end >= minutesFromTime(schedule.startTime) && slot.end + duration <= minutesFromTime(schedule.endTime)) {
        candidates.add(consultationTimeFromMinutes(slot.end));
      }
    }
  }
  return Array.from(candidates).filter(time => {
    const start = minutesFromTime(time);
    return start >= minutesFromTime(schedule.startTime) && weeklyWindowAllows(weekly, date, start, duration) && start + duration <= minutesFromTime(schedule.endTime) &&
      !(state.scheduleBlocks || []).some(block => scheduleBlockCovers(block, professional, date, time, duration)) &&
      !occupied.some(slot => start < slot.end && slot.start < start + duration);
  });
}

export function agendaSlotAvailable(state: PublicBookingState, appointment: PublicBookingAppointment) {
  const specialty = specialtyFromDetail(appointment.detail);
  if (isAestheticSpecialty(specialty) && isReturnVisit(appointment)) return false;
  const schedule = publicBookingSchedule(state, specialty);
  const serviceMinutes = isAestheticSpecialty(specialty) && typeof appointment.aestheticDuration === "number"
    ? appointment.aestheticDuration : undefined;
  return Boolean(schedule && availableProfessionalTimes(state, schedule, professionalFromDetail(appointment.detail),
    appointment.date, appointment.consultationType || "Consulta", true, serviceMinutes, String(appointment.modality || "Presencial")).includes(appointment.time));
}

export function patientPortalAvailableTimes(state: PublicBookingState, specialty: string, professional: string, date: string, consultationType = "Consulta", now = Date.now(), modality = "Presencial") {
  if (!isPortalBookingDateAllowed(date, readPortalBookingWindowDays(state.clinicDetails), now)) return [];
  return publicAvailableTimes(state, specialty, professional, date, consultationType, modality)
    .filter(time => isPortalSlotBookable(date, time, now));
}

const samePublicReturnCare = (left: PublicBookingAppointment, right: PublicBookingAppointment) =>
  (left.patientId && right.patientId ? String(left.patientId) === String(right.patientId)
    : normalizeLookupValue(left.patient) === normalizeLookupValue(right.patient))
  && normalizeLookupValue(professionalFromDetail(left.detail)) === normalizeLookupValue(professionalFromDetail(right.detail))
  && normalizeSpecialty(specialtyFromDetail(left.detail)) === normalizeSpecialty(specialtyFromDetail(right.detail));

export function publicReturnReference(state: PublicBookingState, patient: string, specialty: string, professional: string, bookingDate: string, owns?: (appointment: PublicBookingAppointment) => boolean) {
  if (isAestheticSpecialty(specialty)) return undefined;
  const appointments = state.appointments || [];
  const reference = appointments.filter(appointment =>
    (owns ? owns(appointment) : normalizeLookupValue(appointment.patient) === normalizeLookupValue(patient))
    && normalizeLookupValue(appointment.status) === "finalizada"
    && !isReturnVisit(appointment)
    && normalizeLookupValue(professionalFromDetail(appointment.detail)) === normalizeLookupValue(professional)
    && normalizeSpecialty(specialtyFromDetail(appointment.detail)) === normalizeSpecialty(specialty)
    && (isInReturnWindow(appointment.date, bookingDate) ||
      Boolean(owns && bookingDate > returnWindow(appointment.date).lastDate &&
        state.doctorReturnAuthorizations?.[returnConsultationKey(appointment)]))
  ).sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time))[0];
  return reference && !returnBenefitTaken(appointments, reference, samePublicReturnCare) ? reference : undefined;
}

export function publicReturnIsEligible(state: PublicBookingState, patient: string, specialty: string, professional: string, bookingDate: string) {
  return Boolean(publicReturnReference(state, patient, specialty, professional, bookingDate));
}

export function bookingProtocol(date = new Date()) {
  const stamp = date.toISOString().replace(/\D/g, "").slice(2, 14);
  return `VC-${stamp}`;
}


// Booking validation is separate from historical deduplication.
type BookingConflictVisit = { date: string; time: string; patient: string; detail: string; status: string; patientId?: unknown; patientCpf?: unknown; consultationType?: string };
export function bookingPatientConflict(state: PublicBookingState & { patients?: unknown }, candidate: BookingConflictVisit, visits: readonly BookingConflictVisit[], owns?: (visit: PublicBookingAppointment) => boolean) {
  const patients = Array.isArray(state.patients) ? state.patients as Record<string, unknown>[] : [];
  const cpf = (visit: BookingConflictVisit) => String(visit.patientCpf || patients.find(p => visit.patientId != null && String(p.id) === String(visit.patientId))?.cpf || "").replace(/\D/g, "");
  const samePatient = (visit: BookingConflictVisit) => {
    const a = cpf(candidate), b = cpf(visit);
    if (a.length === 11 && b.length === 11) return a === b;
    if (candidate.patientId != null && visit.patientId != null) return String(candidate.patientId) === String(visit.patientId);
    return Boolean(owns?.(visit as PublicBookingAppointment)) || normalizeLookupValue(candidate.patient) === normalizeLookupValue(visit.patient);
  };
  const duration = (visit: BookingConflictVisit) => {
    const schedule = publicBookingSchedule(state, specialtyFromDetail(visit.detail));
    return normalizeLookupValue(visit.consultationType) === "retorno" ? schedule?.returnIntervalMinutes || 20 : schedule?.intervalMinutes || 30;
  };
  return visits.find(visit => {
    if (visit === candidate || visit.date !== candidate.date || !appointmentBlocksSchedule(visit.status) || !samePatient(visit)) return false;
    if (normalizeSpecialty(specialtyFromDetail(visit.detail)) === normalizeSpecialty(specialtyFromDetail(candidate.detail))) return true;
    const a = minutesFromTime(candidate.time), b = minutesFromTime(visit.time);
    return a < b + duration(visit) && b < a + duration(candidate);
  });
}
export const bookingPatientConflictMessage = "Paciente já possui atendimento nesta especialidade e data ou em horário sobreposto. Remarque a consulta existente ou escolha outra data/horário.";
