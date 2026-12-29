import { normalizeLookupValue } from "./appointment-normalization";

// Recognize only the two authorized agreements, including the legacy Tríade
// registration. The stored plan remains the exact configured name for pricing.
export function portalInsuranceDisplayName(plan: string): string {
  return portalInsuranceKey(plan) ?? plan;
}

export function portalInsuranceKey(plan: unknown): "Du Benefícios" | "Tríade Calistenia" | undefined {
  const key = normalizeLookupValue(plan);
  if (key === "du beneficios") return "Du Benefícios";
  if (key === "triade" || /^triade(?: |\s*[-–—]\s*)calistenia$/.test(key)) return "Tríade Calistenia";
}
