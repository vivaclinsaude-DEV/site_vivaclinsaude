import { normalizeLookupValue } from "./appointment-normalization";
import { effectivePricingRule, priceAfterPercentageDiscount, type DatedPricingRule } from "./consultation-price-validity";

export type AestheticService = { name: string; id?: string; minutes: number; price: number; professionalIds?: number[] };
type ConfigItem = { name?: string; active?: boolean; aestheticService?: Omit<AestheticService, "name"> };

export const isAestheticSpecialty = (value: unknown) => ["estetica", "esteticista"].includes(normalizeLookupValue(value));
export const aestheticServiceKey = (service: Pick<AestheticService, "id" | "name">) => service.id || service.name;

export function aestheticServicePrice(service: AestheticService, rules: readonly DatedPricingRule[], plan: string, date: string, professional: string) {
  const key = aestheticServiceKey(service);
  const configured = effectivePricingRule(rules, plan, "Esteticista", date, false, professional, key);
  if (configured?.mode === "fixed" && Number.isFinite(configured.value)) return configured.value!;
  const particular = effectivePricingRule(rules.filter(rule => rule.mode === "fixed"), "Particular", "Esteticista", date, false, professional, key);
  const base = particular?.value ?? service.price;
  const discount = configured?.mode === "discount" ? configured.value ?? 0 : 0;
  return priceAfterPercentageDiscount(base, discount);
}

export function aestheticServices(items: readonly ConfigItem[], professionalId?: number, legacyArea = false) {
  return items.flatMap(item => {
    if (!item.name || item.active === false) return [];
    const legacy = /^(.+?)\s+[—–-]\s+(\d+)\s*min(?:utos?)?(?:\s+[—–-]\s+R\$\s*(\d+(?:[.,]\d{1,2})?))?$/i.exec(item.name);
    const service = item.aestheticService;
    if (service) {
      if (professionalId !== undefined && !service.professionalIds?.includes(professionalId)) return [];
      if (Number.isSafeInteger(service.minutes) && service.minutes > 0 && service.minutes <= 480 &&
        Number.isFinite(service.price) && service.price >= 0) return [{ name: item.name, ...service }];
    }
    if (!service && legacyArea && legacy && /^(limpeza de pele|design(?:er)? de sobrancelhas?)$/i.test(legacy[1])) {
      return [{ name: legacy[1], minutes: Number(legacy[2]), price: legacy[3] ? Number(legacy[3].replace(",", ".")) : NaN }];
    }
    return [];
  });
}
