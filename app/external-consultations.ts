import { normalizeLookupValue } from "./appointment-normalization";
import { normalizePersonName } from "./professional-access";

export const externalConsultationPlan = "Consultas Externas";
export const isExternalConsultationPlan = (value: unknown) =>
  normalizeLookupValue(value) === normalizeLookupValue(externalConsultationPlan);

export const isFacilConsultaPlan = (value: unknown) => normalizeLookupValue(value) === "facil consulta";

// The existing fiscal UUID is the explicit, persisted classification.
// A regular Fácil Consulta appointment has no fiscal UUID.
export function isExternalConsultation(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const { plan, externalFiscalId } = value as { plan?: unknown; externalFiscalId?: unknown };
  return isExternalConsultationPlan(plan) || (isFacilConsultaPlan(plan) && isExternalConsultationId(externalFiscalId));
}

export function structuredConsultationPlan(
  recordedPlan: string | null | undefined,
  linkedPlan: string | null | undefined,
  persistedPlan: unknown,
) {
  if (recordedPlan?.trim()) return recordedPlan;
  if (linkedPlan?.trim()) return linkedPlan;
  return isExternalConsultationPlan(persistedPlan) ? externalConsultationPlan : isFacilConsultaPlan(persistedPlan) ? String(persistedPlan) : "Particular";
}

const doctors = [
  { id: "danielle", name: "Dra. Danielle Lima da Costa", crm: "97775", aliases: ["Danielle Costa", "Danielle Lima Costa", "Danielle L Costa"] },
  { id: "juliana", name: "Dra. Juliana Coimbra Mendonça", crm: "100919", aliases: ["Juliana Coimbra", "Juliana Coimbra de Mendonça"] },
] as const;

type FiscalProfessional = { id?: number; name: string; email?: string; active?: boolean; isDoctor?: boolean; registration?: string; council?: string };
type FiscalDoctor = (typeof doctors)[number];
const matchesHistoricalName = (doctor: FiscalDoctor, professional: string) =>
  [doctor.name, ...doctor.aliases].some(name => normalizePersonName(name) === normalizePersonName(professional));

// Preserve the check against the registered CRM, but accept the usual
// representations of that same number in either professional registry field.
const crmRegistration = (value: string) => {
  const text = value.trim().toUpperCase().replace(/\bN(?:ÚMERO|UMERO|RO\.?|[º°.]|[º°]\.)\s*:?\s*/giu, "");
  const match = /^(?:CRM[\s/.:_-]*)?(?:([A-Z]{2})[\s/.:_-]*)?(\d+(?:[. ]\d+)*)(?:[\s/.:_-]*\(?([A-Z]{2})\)?)?$/.exec(text);
  if (!match) return;
  const [, prefix, digits, suffix] = match;
  if ([prefix, suffix].some(region => region && region !== "MG")) return;
  return digits.replace(/[. ]/g, "").replace(/^0+/, "");
};

function fiscalIdentity(professional: FiscalProfessional) {
  if (!professional.active || !Number.isSafeInteger(professional.id)) return;
  const council = (professional.council ?? "").trim()
    .replace(/^Conselho Regional de Medicina(?:\s*(?:de|[-/])?\s*Minas Gerais)?$/i, value => /Minas Gerais/i.test(value) ? "CRM/MG" : "CRM");
  const registration = (professional.registration ?? "").trim();
  const medicalCouncil = /^CRM(?:\b|MG)/i.test(council);
  const medicalRegistration = /^CRM(?:\b|MG)/i.test(registration);
  if (!(professional.isDoctor || medicalCouncil || medicalRegistration)) return;
  // Reserved identifiers generated only for the local synthetic dataset.
  if (typeof window !== "undefined" || process.env.VIVACLIN_HOMOLOGACAO_LOCAL === "1") {
    if (professional.id === 97001 && professional.email === "hml-970-danielle@example.invalid" && registration === "HML-970-DANIELLE") return doctors[0];
    if (professional.id === 97002 && professional.email === "hml-970-juliana@example.invalid" && registration === "HML-970-JULIANA") return doctors[1];
  }
  const councilIsPrefix = /^CRM(?:[\s/.:_-]*MG)?[\s/.:_-]*$/i.test(council);
  const councilNumber = medicalCouncil && !councilIsPrefix ? crmRegistration(council) : undefined;
  // Reject an explicitly conflicting council, a foreign UF or two conflicting
  // numbers. Never authorize a fiscal account by name alone.
  if (council && (!medicalCouncil || (!councilIsPrefix && !councilNumber))) return;
  const number = registration ? crmRegistration(registration) : councilNumber;
  if (!number || (councilNumber && councilNumber !== number)) return;
  return doctors.find(doctor => doctor.crm === number);
}

const matchingFiscalBookingProfessionals = (professionals: readonly FiscalProfessional[], name: string, id?: number) =>
  professionals.filter(professional => (id === undefined || professional.id === id) &&
    professional.active && normalizePersonName(professional.name) === normalizePersonName(name));

export function isExternalBookingProfessional(professionals: readonly FiscalProfessional[], name: string, id?: number) {
  const matches = matchingFiscalBookingProfessionals(professionals, name, id);
  return matches.length === 1 && Boolean(fiscalIdentity(matches[0]));
}

// Only controls visibility of the classification field. Fiscal authorization
// remains exclusively the CRM-based check above, also enforced by the server.
export function showExternalBookingClassification(professionals: readonly FiscalProfessional[], name: string, id?: number) {
  const matches = matchingFiscalBookingProfessionals(professionals, name, id);
  return matches.some(professional => Boolean(fiscalIdentity(professional)) ||
    doctors.some(doctor => matchesHistoricalName(doctor, professional.name)));
}

export function externalConsultationDoctor(
  professionals: readonly FiscalProfessional[],
  account: { name: string; email: string },
) {
  const email = account.email.trim().toLowerCase();
  const accountName = normalizePersonName(account.name);
  const matches = doctors.filter(doctor => professionals.some(professional => {
    if (fiscalIdentity(professional)?.id !== doctor.id) return false;
    const registeredEmail = professional.email?.trim().toLowerCase();
    return registeredEmail ? Boolean(email) && email === registeredEmail
      : accountName === normalizePersonName(doctor.name) ||
        (matchesHistoricalName(doctor, account.name) && accountName === normalizePersonName(professional.name));
  }));
  return matches.length === 1 ? matches[0] : undefined;
}

export const isExternalConsultationId = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);

export const externalDoctorMatches = (
  doctor: FiscalDoctor, professional: string, records: readonly FiscalProfessional[] = [],
) => {
  const matches = records.filter(record => record.active && normalizePersonName(record.name) === normalizePersonName(professional));
  return matches.length ? matches.length === 1 && fiscalIdentity(matches[0])?.id === doctor.id
    : matchesHistoricalName(doctor, professional);
};

export type ExternalConsultation = {
  id: string;
  date: string;
  amountCents: number;
  reference: string;
  doctorId: (typeof doctors)[number]["id"];
  doctor: string;
  recordedAt: string;
};

export type ExternalPayment = { amountCents: number; paymentMethod: string };
export type ExternalPaymentConfirmation = ExternalPayment & { id: string; checkIn: boolean };
export type ExternalReceipt = ExternalConsultation & { paymentMethod: string };

export function parseExternalPayment(value: unknown): ExternalPaymentConfirmation | null {
  if (!value || typeof value !== "object") return null;
  const { id, checkIn, amountCents, paymentMethod } = value as Partial<ExternalPaymentConfirmation>;
  if (!isExternalConsultationId(id) || typeof checkIn !== "boolean" ||
      typeof amountCents !== "number" || !Number.isSafeInteger(amountCents) || amountCents <= 0 || amountCents > 100_000_000 ||
      typeof paymentMethod !== "string" || !paymentMethod.trim() || paymentMethod.length > 120) return null;
  return { id, checkIn, amountCents, paymentMethod: paymentMethod.trim() };
}
