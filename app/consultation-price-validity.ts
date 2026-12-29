import { normalizeLookupValue, privateConsultationRate } from "./appointment-normalization";

export type DatedPricingRule = {
  id?: string;
  service?: string;
  plan?: string;
  professional?: string;
  specialty?: string;
  mode?: "fixed" | "discount";
  value?: number;
  active?: boolean;
  startsOn?: string;
  privateAdjustment?: boolean;
  bookingAdjustment?: boolean;
  patientRegisteredFrom?: string;
  pricingCatalogInitialized?: boolean;
};

const adjustedSpecialties = ["Gastroenterologia", "Reumatologia", "Geriatria"] as const;

export const isBookingAdjustmentSpecialty = (specialty: string) =>
  adjustedSpecialties.some(item => pricingSpecialtyKey(item) === pricingSpecialtyKey(specialty));

const approvedPrivateAdjustments = adjustedSpecialties.flatMap((specialty, index) =>
  [
    { startsOn: "2026-01-01", value: 200 },
    { startsOn: "2027-01-01", value: 250 },
    { startsOn: "2027-01-01", patientRegisteredFrom: "2026-12-18", value: 300 },
  ].map((rule, band) => ({
    ...rule, id: `particular-marcacao-${index + 1}-${band + 1}`, plan: "Particular" as const, specialty,
    mode: "fixed" as const, active: true, privateAdjustment: true, bookingAdjustment: true, professional: undefined,
  })),
);

export function withApprovedPrivateAdjustments<T extends DatedPricingRule>(rules: readonly T[]) {
  const current = rules.filter(rule => !/^particular-2027-[1-4]$/.test(rule.id ?? ""));
  // Once an administrator saves the complete catalog, it is authoritative.
  // Do not recreate a seed whose date/scope was deliberately edited or inactivated.
  if (current.some(rule => rule.pricingCatalogInitialized === true)) return current;
  return [...current, ...approvedPrivateAdjustments.filter(seed => !current.some(rule =>
    rule.id === seed.id || pricingRuleScopeKey(rule) === pricingRuleScopeKey(seed),
  ))];
}

export type BookingDiscount = { mode: "amount" | "percent"; value: number; reason: string };
export type RecordedBookingDiscount = BookingDiscount & {
  baseCents: number; discountCents: number; finalCents: number;
  grantedBy: string; grantedById: number; grantedAt: string;
};

function patientRegistrationDate(createdAt: unknown) {
  if (typeof createdAt !== "string") return;
  let date = createdAt;
  if (/^\d{4}-\d{2}-\d{2}T/.test(createdAt)) {
    if (!isPricingDate(createdAt.slice(0, 10)) || !/(?:Z|[+-]\d{2}:\d{2})$/.test(createdAt)) return;
    const instant = new Date(createdAt);
    if (!Number.isFinite(instant.getTime())) return;
    date = pricingDateInSaoPaulo(instant);
  }
  return isPricingDate(date) ? date : undefined;
}

export function patientEligibleForBookingDiscount(createdAt: unknown) {
  const date = patientRegistrationDate(createdAt);
  return Boolean(date && date <= "2026-12-31");
}

export function calculateBookingDiscount(base: number, draft: Partial<BookingDiscount> | null) {
  if (!draft || (draft.mode !== "amount" && draft.mode !== "percent") || typeof draft.reason !== "string") return;
  const reason = draft.reason.trim();
  const value = draft.value;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || reason.length === 0 || reason.length > 500) return;
  const valueHundredths = Math.round(value * 100);
  const baseCents = Math.round(base * 100);
  if (!Number.isSafeInteger(baseCents) || !Number.isSafeInteger(valueHundredths) ||
      Math.abs(value * 100 - valueHundredths) > 0.000001 || (draft.mode === "percent" && valueHundredths > 10000)) return;
  const discountCents = draft.mode === "percent" ? Math.round(baseCents * valueHundredths / 10000) : valueHundredths;
  if (discountCents <= 0 || discountCents > baseCents) return;
  return { mode: draft.mode, value, reason, baseCents, discountCents, finalCents: baseCents - discountCents };
}

export const pricingDateInSaoPaulo = (instant = new Date()) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(instant);

export function isPricingDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const pricingSpecialtyKey = (specialty: unknown) =>
  normalizeLookupValue(specialty).replace(/^clinica geral$/, "clinico geral");

const pricingProfessionalKey = (professional: unknown) => {
  const key = normalizeLookupValue(professional);
  return key === "todos os profissionais" ? "" : key;
};

// Fixed prices and percentage discounts in the same scope compete for the
// same slot. Blank/null/undefined dates and professionals mean the same thing.
export function pricingRuleScopeKey(rule: DatedPricingRule) {
  return JSON.stringify([
    normalizeLookupValue(rule.plan), pricingSpecialtyKey(rule.specialty),
    pricingProfessionalKey(rule.professional), rule.service || "",
    Boolean(rule.bookingAdjustment), rule.startsOn || "", rule.patientRegisteredFrom || "",
  ]);
}

export function findPricingRuleConflict<T extends DatedPricingRule>(
  rules: readonly T[], draft: DatedPricingRule, excludedId?: string, activeOnly = false,
) {
  const scope = pricingRuleScopeKey(draft);
  return rules.find(rule => (excludedId === undefined || rule.id !== excludedId) &&
    (!activeOnly || rule.active !== false) && pricingRuleScopeKey(rule) === scope);
}

export function activePricingConflictIds<T extends DatedPricingRule & { id: string }>(rules: readonly T[]) {
  const groups = new Map<string, string[]>();
  for (const rule of rules) {
    if (rule.active === false) continue;
    const key = pricingRuleScopeKey(rule);
    const group = groups.get(key) || [];
    group.push(rule.id);
    groups.set(key, group);
  }
  return new Set([...groups.values()].filter(group => group.length > 1).flat());
}

type PersistedPricingRule = DatedPricingRule & { id: string; active: boolean };
type PricingRuleChange<T> = { ok: true; rules: T[]; rule: T } |
  { ok: false; reason: "missing" | "duplicate" };

export function savePricingRuleChange<T extends PersistedPricingRule>(
  rules: readonly T[], draft: Omit<T, "id" | "active">, editingId: string | null, newId: () => string,
): PricingRuleChange<T> {
  const existing = editingId === null ? undefined : rules.find(rule => rule.id === editingId);
  if (editingId !== null && !existing) return { ok: false, reason: "missing" };
  const candidate = {
    ...existing, ...draft, professional: pricingProfessionalKey(draft.professional) ? draft.professional : undefined,
    patientRegisteredFrom: draft.patientRegisteredFrom || undefined,
    id: existing?.id ?? "", active: existing?.active ?? true, pricingCatalogInitialized: true,
  } as T;
  if (candidate.active && findPricingRuleConflict(rules, candidate, existing?.id, true)) return { ok: false, reason: "duplicate" };
  const saved = existing ? candidate : { ...candidate, id: newId() };
  return { ok: true, rule: saved, rules: existing ? rules.map(rule => rule.id === existing.id ? saved : rule) : [...rules, saved] };
}

export function setPricingRuleActive<T extends PersistedPricingRule>(
  rules: readonly T[], id: string, active: boolean,
): PricingRuleChange<T> {
  const existing = rules.find(rule => rule.id === id);
  if (!existing) return { ok: false, reason: "missing" };
  if (active && findPricingRuleConflict(rules, existing, id, true)) return { ok: false, reason: "duplicate" };
  const updated = { ...existing, active, pricingCatalogInitialized: true };
  return { ok: true, rule: updated, rules: rules.map(rule => rule.id === id ? updated : rule) };
}

// Deletion is explicit and only for inactive rules. Preserve catalog authority
// on a remaining rule, including when the deleted rule held the sole marker.
export function deleteInactivePricingRule<T extends PersistedPricingRule>(
  rules: readonly T[], id: string,
): { ok: true; rules: T[]; removed: T } | { ok: false; reason: "missing" | "active" | "last" | "ambiguous" } {
  const matches = rules.filter(rule => rule.id === id);
  if (matches.length > 1) return { ok: false, reason: "ambiguous" };
  const existing = matches[0];
  if (!existing) return { ok: false, reason: "missing" };
  if (existing.active !== false) return { ok: false, reason: "active" };
  const remaining = rules.filter(rule => rule.id !== id);
  // An empty legacy catalog would trigger bootstrap defaults on reload.
  if (!remaining.length) return { ok: false, reason: "last" };
  if (!remaining.some(rule => rule.pricingCatalogInitialized === true)) {
    remaining[0] = { ...remaining[0], pricingCatalogInitialized: true };
  }
  return { ok: true, rules: remaining, removed: existing };
}

export type PricingRuleFilters = {
  service: string; plan: string; specialty: string; professional: string;
  mode: string; status: string; startsOn: string;
};

export const emptyPricingRuleFilters = (): PricingRuleFilters => ({
  service: "", plan: "", specialty: "", professional: "", mode: "", status: "", startsOn: "",
});

export function pricingRuleMatchesFilters(rule: DatedPricingRule, filters: PricingRuleFilters) {
  return (!filters.service || rule.service === filters.service) &&
    (!filters.plan || normalizeLookupValue(rule.plan) === normalizeLookupValue(filters.plan)) &&
    (!filters.specialty || pricingSpecialtyKey(rule.specialty) === pricingSpecialtyKey(filters.specialty)) &&
    (!filters.professional || (filters.professional === "__general__" ? !pricingProfessionalKey(rule.professional) :
      pricingProfessionalKey(rule.professional) === pricingProfessionalKey(filters.professional))) &&
    (!filters.mode || rule.mode === filters.mode) &&
    (!filters.status || (rule.active !== false) === (filters.status === "active")) &&
    (!filters.startsOn || rule.startsOn === filters.startsOn);
}

// A successful save must never be obscured by the old status/date filters.
export function pricingFiltersAfterSave(filters: PricingRuleFilters, saved: PersistedPricingRule): PricingRuleFilters {
  if (pricingRuleMatchesFilters(saved, filters)) return filters;
  return { ...emptyPricingRuleFilters(), plan: saved.plan || "", specialty: saved.specialty || "",
    status: saved.active ? "active" : "inactive" };
}


export function effectivePricingRule<T extends DatedPricingRule>(
  rules: readonly T[], plan: string, specialty: string, date: string, allowGeneral = true, professional = "", service = "",
  booking?: { patientDate?: string },
) {
  const planKey = normalizeLookupValue(plan);
  const specialtyKey = pricingSpecialtyKey(specialty);
  const professionalKey = pricingProfessionalKey(professional);
  const candidates = rules.filter(rule =>
    Boolean(rule.bookingAdjustment) === Boolean(booking) &&
    (!rule.patientRegisteredFrom || (booking?.patientDate && isPricingDate(rule.patientRegisteredFrom) && rule.patientRegisteredFrom <= booking.patientDate)) &&
    (!rule.service || rule.service === service) &&
    (!pricingProfessionalKey(rule.professional) || pricingProfessionalKey(rule.professional) === professionalKey) &&
    rule.active !== false && normalizeLookupValue(rule.plan) === planKey &&
    (!rule.startsOn || (isPricingDate(rule.startsOn) && rule.startsOn <= date)),
  ).sort((left, right) => Number(Boolean(pricingProfessionalKey(right.professional))) - Number(Boolean(pricingProfessionalKey(left.professional))) ||
    Number(Boolean(right.service)) - Number(Boolean(left.service)) ||
    (right.startsOn || "").localeCompare(left.startsOn || "") ||
    (right.patientRegisteredFrom || "").localeCompare(left.patientRegisteredFrom || ""));
  return candidates.find(rule => pricingSpecialtyKey(rule.specialty) === specialtyKey)
    ?? (allowGeneral ? candidates.find(rule => pricingSpecialtyKey(rule.specialty) === "especialidades medicas") : undefined);
}

export function datedPrivateConsultationPrice(
  rules: readonly DatedPricingRule[], specialty: string, plan: string, type: string, date: string, professional = "",
  patientCreatedAt?: unknown, _markedOn = pricingDateInSaoPaulo(),
) {
  const base = privateConsultationRate(specialty, plan, type);
  const general = pricingSpecialtyKey(specialty) === "clinico geral";
  if ((!general && base === undefined) || normalizeLookupValue(plan) !== "particular" ||
      !["", "consulta"].includes(normalizeLookupValue(type)) || !isPricingDate(date)) return undefined;
  const candidates = withApprovedPrivateAdjustments(rules);
  const adjusted = isBookingAdjustmentSpecialty(specialty);
  const rule = adjusted
    ? effectivePricingRule(candidates, plan, specialty, date, false, professional, "", { patientDate: patientRegistrationDate(patientCreatedAt) })
    : effectivePricingRule(candidates.filter(item => item.id !== "particular-clinico" || item.value !== 150), plan, specialty, date, true, professional);
  const fallback = general ? 180 : base ?? 0;
  if (!rule || typeof rule.value !== "number" || !Number.isFinite(rule.value)) return fallback;
  const amount = rule.mode === "discount" ? fallback * (1 - rule.value / 100) : rule.value;
  return Math.max(0, Math.round(amount * 100) / 100);
}

// Medical-wide rules are only valid for medical specialties, not Psychology,
// Nutrition or aesthetic services; explicit specialty rules remain applicable.
export const allowsGeneralMedicalPricing = (specialty: string) =>
  pricingSpecialtyKey(specialty) === "clinico geral" || isBookingAdjustmentSpecialty(specialty);

const defaultParticularPrice: Readonly<Record<string, number>> = {
  "clinico geral": 150, geriatria: 180, gastroenterologia: 180, reumatologia: 180,
  psicologia: 100, nutricao: 120, "nutricao oncologica": 160, esteticista: 0,
};

export function priceAfterPercentageDiscount(base: number, percentage: number) {
  const baseCents = Math.round(base * 100);
  // Rates are configured with two decimal places. Round the resulting charge
  // once, to cents, consistently in the receptionist and patient flows.
  const percentHundredths = Math.round(percentage * 100);
  return Math.max(0, Math.round(baseCents * (10000 - percentHundredths) / 10000) / 100);
}

export type ConsultationPriceQuote = {
  amount: number;
  base: number;
  kind: "particular" | "fixed" | "discount" | "return";
  rule?: DatedPricingRule;
};

// The same quote is used for internal scheduling, public booking, and
// server-side confirmation; the new effective private rate is not filtered out
// when a plan has a percentage rule.
export function consultationPriceQuote(
  rules: readonly DatedPricingRule[], specialty: string, plan: string,
  type: string, date: string, professional = "", patientCreatedAt?: unknown,
): ConsultationPriceQuote {
  if (normalizeLookupValue(type) === "retorno") return { amount: 0, base: 0, kind: "return" };
  const particular = normalizeLookupValue(plan) === "particular";
  const allowGeneral = allowsGeneralMedicalPricing(specialty);
  const fallback = defaultParticularPrice[pricingSpecialtyKey(specialty)] ?? 0;
  const ordinaryPrivate = effectivePricingRule(rules, "Particular", specialty, date, allowGeneral, professional);
  const ordinaryBase = ordinaryPrivate?.mode === "fixed" && Number.isFinite(ordinaryPrivate.value)
    ? ordinaryPrivate.value! : fallback;
  if (particular) {
    const dated = datedPrivateConsultationPrice(rules, specialty, "Particular", type, date, professional, patientCreatedAt);
    if (dated !== undefined) return { amount: dated, base: dated, kind: "particular" };
    if (ordinaryPrivate?.mode === "discount") {
      return { amount: priceAfterPercentageDiscount(ordinaryBase, ordinaryPrivate.value ?? 0),
        base: ordinaryBase, kind: "discount", rule: ordinaryPrivate };
    }
    return { amount: ordinaryBase, base: ordinaryBase, kind: "particular", rule: ordinaryPrivate };
  }

  const selected = effectivePricingRule(rules, plan, specialty, date, allowGeneral, professional);
  if (selected?.mode === "fixed" && Number.isFinite(selected.value)) {
    return { amount: selected.value!, base: selected.value!, kind: "fixed", rule: selected };
  }
  if (selected?.mode === "discount") {
    const dated = datedPrivateConsultationPrice(rules, specialty, "Particular", type, date, professional, patientCreatedAt);
    const base = dated ?? ordinaryBase;
    return { amount: priceAfterPercentageDiscount(base, selected.value ?? 0), base, kind: "discount", rule: selected };
  }
  // Preserve the existing fallback for plans without any configured rate.
  // Do not automatically reprice contracts that have no percentage rule.
  const legacyPrivate = effectivePricingRule(rules.filter(rule => !rule.privateAdjustment),
    "Particular", specialty, date, allowGeneral, professional);
  const base = legacyPrivate?.mode === "fixed" && Number.isFinite(legacyPrivate.value) ? legacyPrivate.value! : fallback;
  return { amount: base, base, kind: "particular" };
}

type AppointmentPriceBasis = {
  plan?: unknown; date?: unknown; detail?: unknown; consultationType?: unknown;
  patient?: unknown; patientId?: unknown;
};

// Preserve already agreed prices on unchanged bookings, e.g. a status or
// payment update. An explicit change of consultation date/price criteria is a
// new quotation, not a retroactive table update.
export function sameAppointmentPriceBasis(previous: AppointmentPriceBasis, next: AppointmentPriceBasis) {
  const samePatient = previous.patientId && next.patientId
    ? previous.patientId === next.patientId
    : normalizeLookupValue(previous.patient) === normalizeLookupValue(next.patient);
  return Boolean(samePatient) && previous.date === next.date &&
    normalizeLookupValue(previous.plan) === normalizeLookupValue(next.plan) &&
    normalizeLookupValue(previous.detail) === normalizeLookupValue(next.detail) &&
    normalizeLookupValue(previous.consultationType) === normalizeLookupValue(next.consultationType);
}
