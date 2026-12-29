import type { CareOrderItem, InventoryRequest } from "./inventory-state";

export type HealthPlanBillingMode = "Pagamento na recepção" | "Faturamento mensal";

export type HealthPlanSetting = {
  name: string;
  active: boolean;
  billingMode?: HealthPlanBillingMode;
};

const normalizedName = (value: unknown) => (typeof value === "string" ? value : "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .trim()
  .toLocaleLowerCase("pt-BR");

export function planBillingMode(plans: HealthPlanSetting[], plan: unknown): HealthPlanBillingMode {
  const configured = plans.find(item => normalizedName(item.name) === normalizedName(plan));
  if (configured?.billingMode) return configured.billingMode;
  return normalizedName(plan) === "sindi-asseio" ? "Faturamento mensal" : "Pagamento na recepção";
}

export function planUsesMonthlyBilling(plans: HealthPlanSetting[], plan: unknown) {
  return planBillingMode(plans, plan) === "Faturamento mensal";
}

export function careOrderTotal(items: CareOrderItem[] | undefined) {
  return (items || []).reduce((total, item) => total + item.quantity * item.unitPrice, 0);
}

export function careOrderMayBeClosed(request: InventoryRequest) {
  return request.requestKind === "Medicação/Procedimento" &&
    request.status === "Concluído" &&
    request.billingStatus === "Pendente até a alta";
}

export function careOrderInvoiceNumber(requestId: string, issuedAt = new Date()) {
  const dateKey = issuedAt.toISOString().slice(0, 10).replaceAll("-", "");
  return `NF-${dateKey}-${requestId.replace(/[^A-Za-z0-9]/g, "").slice(-6).toUpperCase()}`;
}
