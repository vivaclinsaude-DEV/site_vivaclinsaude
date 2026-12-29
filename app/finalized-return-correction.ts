import { patientDirectoryKey } from "./patient-search";
import { professionalNameMatches } from "./professional-access";
import { appointmentBlocksSchedule, normalizeAppointmentWorkflowStatus, normalizeLookupValue } from "./appointment-normalization";
import { legacyMedicalRecordStorageKey, medicalRecordStorageKey } from "./medical-record-storage";
import { isInReturnWindow } from "./return-window";

export type ReturnCorrectionAppointment = {
  id?: number;
  patientId?: string;
  date: string;
  time: string;
  patient: string;
  detail: string;
  status: string;
  consultationType?: string;
  plan?: string;
  price?: number;
  paid?: boolean;
  paymentMethod?: string;
  responsibleDoctor?: string;
};

export type FinalizedReturnCorrection = {
  key: string;
  referenceKey: string;
  date: string;
  time: string;
  detail: string;
  audit: { title: string; detail: string; user: string; when: string };
};
export const returnCorrectionTitle = "Consulta finalizada corrigida para retorno";
const isFinal = (item: ReturnCorrectionAppointment) => normalizeAppointmentWorkflowStatus(item.status) === "Finalizada";
const isReturn = (item: ReturnCorrectionAppointment) => normalizeLookupValue(item.consultationType) === "retorno";
const care = (item: ReturnCorrectionAppointment) => {
  const parts = item.detail.split("•");
  return [normalizeLookupValue(parts[0]), normalizeLookupValue(item.responsibleDoctor || parts.at(-1))];
};
type ReturnPatient = { id?: string; name: string; cpf: string; phone: string };
const sameCare = (a: ReturnCorrectionAppointment, b: ReturnCorrectionAppointment, keys: Map<string, string>) => {
  const [specialty, doctor] = care(a);
  const [otherSpecialty, otherDoctor] = care(b);
  const aKey = a.patientId ? keys.get(a.patientId) : undefined;
  const samePatient = a.patientId && b.patientId
    ? a.patientId === b.patientId || Boolean(aKey?.startsWith("cpf:") && aKey === keys.get(b.patientId))
    : normalizeLookupValue(a.patient) === normalizeLookupValue(b.patient);
  return samePatient && specialty === otherSpecialty && professionalNameMatches(doctor, otherDoctor);
};

export function finalizedReturnRestriction(item: ReturnCorrectionAppointment) {
  if (!isFinal(item) || normalizeLookupValue(item.consultationType) !== "consulta") return "A correção é para consultas finalizadas registradas como Consulta.";
  if (normalizeLookupValue(item.plan) !== "particular") return "A correção sem cobrança está disponível para consultas particulares.";
  return "";
}

export function eligibleFinalizedReturnOrigins<T extends ReturnCorrectionAppointment>(items: readonly T[], target: T, patients: readonly ReturnPatient[] = []) {
  if (finalizedReturnRestriction(target)) return [];
  const keys = new Map(patients.flatMap(patient => patient.id ? [[patient.id, patientDirectoryKey(patient)] as const] : []));
  return items.filter(origin => {
    if (!isFinal(origin) || isReturn(origin) || !sameCare(origin, target, keys) || !isInReturnWindow(origin.date, target.date)) return false;
    return !items.some(item => isReturn(item) && appointmentBlocksSchedule(item.status) &&
      sameCare(origin, item, keys) && isInReturnWindow(origin.date, item.date));
  }).sort((left, right) => right.date.localeCompare(left.date) || right.time.localeCompare(left.time));
}

export function applyFinalizedReturnCorrections<T extends ReturnCorrectionAppointment>(items: readonly T[], corrections: readonly FinalizedReturnCorrection[]) {
  if (!corrections.length) return [...items];
  const byKey = new Map(corrections.map(correction => [correction.key, correction]));
  return items.map(item => {
    const correction = byKey.get(medicalRecordStorageKey(item));
    if (!correction || !isFinal(item) || item.date !== correction.date || item.time !== correction.time || item.detail !== correction.detail) return item;
    return {
      ...item,
      consultationType: "Retorno",
      returnReferenceKey: correction.referenceKey,
      price: 0,
      paid: false,
      paymentMethod: undefined,
      transferAmount: 0,
      transferRuleLabel: "Retorno sem cobrança",
    };
  });
}

export const correctionReferenceKey = (item: ReturnCorrectionAppointment) =>
  item.id == null ? legacyMedicalRecordStorageKey(item) : `id:${item.id}`;

export function storedFinalizedReturnCorrections(state: Record<string, unknown>): FinalizedReturnCorrection[] {
  return Array.isArray(state.finalizedReturnCorrections) ? state.finalizedReturnCorrections : [];
}
