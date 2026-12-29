import { isPricingDate, pricingDateInSaoPaulo } from "./consultation-price-validity";

export const partners = [
  { id: "danielle", name: "Danielle", share: 35 },
  { id: "juliana", name: "Juliana", share: 35 },
  { id: "juber", name: "Juber", share: 15 },
  { id: "alexandre", name: "Alexandre", share: 15 },
] as const;

export const cashMovementKinds = ["Receita externa", "Despesa", "Aporte"] as const;
export type CashMovementKind = typeof cashMovementKinds[number];
export type PartnerId = typeof partners[number]["id"];
export type CashMovement = { id: string; kind: CashMovementKind; date: string; description: string; amount: number; partner: PartnerId | null;
  status?: "pending" | "confirmed"; paidOn?: string; confirmedAt?: string; confirmedBy?: string };
export type CashMovementAction = { action: "create"; movement: CashMovement } | { action: "edit"; movement: CashMovement } |
  { action: "remove"; id: string } | { action: "confirm"; id: string; paidOn: string };
export type Founder = "danielle" | "juliana";
export type FounderAmounts = Record<Founder, number>;
export type FounderPayments = Record<Founder, readonly number[]>;
export type PartnerFinanceInputs = {
  danielle: number | null;
  juliana: number | null;
  otherRevenue: number;
  expenses: number;
  movements?: CashMovement[];
};
export type PartnerFinanceRecord = PartnerFinanceInputs & { revision: string; updatedAt: string; updatedBy: string };

export const partnerFinanceDefaults: PartnerFinanceInputs = { danielle: null, juliana: null, otherRevenue: 0, expenses: 0 };
export const maxFinanceCents = 99_999_999_999;
export const maxFinanceMovements = 500;
export const isFinanceMonth = (month: unknown): month is string =>
  typeof month === "string" && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month);

export const isFinanceDate = (date: unknown): date is string =>
  typeof date === "string" && isFinanceMonth(date.slice(0, 7)) && isPricingDate(date);

const validAmount = (amount: number) => Number.isSafeInteger(amount) && amount >= 0 && amount <= maxFinanceCents;

export function parseFinanceInputs(value: unknown, month?: string): PartnerFinanceInputs | null {
  if (typeof value !== "object" || value === null) return null;
  const { danielle, juliana, otherRevenue, expenses, movements } = value as PartnerFinanceInputs;
  if ((danielle !== null && !validAmount(danielle)) || (juliana !== null && !validAmount(juliana)) ||
      !validAmount(otherRevenue) || !validAmount(expenses)) return null;
  if (movements === undefined) return { danielle, juliana, otherRevenue, expenses };
  if (!Array.isArray(movements) || movements.length > maxFinanceMovements) return null;
  const sanitized: CashMovement[] = [];
  const ids = new Set<string>();
  for (const item of movements) {
    if (!item || !cashMovementKinds.includes(item.kind) || !isFinanceDate(item.date) ||
        (month && !item.date.startsWith(month)) || typeof item.id !== "string" || !/^[a-z0-9-]{1,60}$/i.test(item.id) ||
        ids.has(item.id) || typeof item.description !== "string" || !item.description.trim() || item.description.trim().length > 160 ||
        !validAmount(item.amount) || item.amount === 0 ||
        (item.kind === "Aporte" && !partners.some(partner => partner.id === item.partner))) return null;
    if (item.status !== undefined && item.status !== "pending" && item.status !== "confirmed") return null;
    if (item.status === "confirmed") {
      if (!isFinanceDate(item.paidOn) || typeof item.confirmedAt !== "string" || !Number.isFinite(Date.parse(item.confirmedAt)) ||
          typeof item.confirmedBy !== "string" || !item.confirmedBy.trim()) return null;
    } else if (item.paidOn !== undefined || item.confirmedAt !== undefined || item.confirmedBy !== undefined) return null;
    ids.add(item.id);
    sanitized.push({ id: item.id, kind: item.kind, date: item.date, description: item.description.trim(),
      amount: item.amount, partner: item.kind === "Aporte" ? item.partner : null,
      ...(item.status === undefined ? {} : { status: item.status }),
      ...(item.status === "confirmed" ? { paidOn: item.paidOn, confirmedAt: item.confirmedAt, confirmedBy: item.confirmedBy } : {}) });
  }
  return { danielle, juliana, otherRevenue, expenses, movements: sanitized };
}

export const consultationCommission = (cents: number) => Math.floor((15 * cents + 50) / 100);
const toRemuneration = (cents: number) => Math.floor((70 * cents + 50) / 100);

function splitCents(amount: number, shares: readonly number[]) {
  const portions = shares.map(share => {
    const numerator = Math.abs(amount) * share;
    return { cents: Math.floor(numerator / 100), remainder: numerator % 100 };
  });
  const remaining = Math.abs(amount) - portions.reduce((total, portion) => total + portion.cents, 0);
  portions.map((portion, index) => ({ ...portion, index }))
    .sort((left, right) => right.remainder - left.remainder || left.index - right.index)
    .slice(0, remaining)
    .forEach(({ index }) => { portions[index].cents += 1; });
  return portions.map(({ cents }) => cents ? cents * Math.sign(amount) : 0);
}

export function partnerFinanceReport(automatic: FounderAmounts, inputs: PartnerFinanceInputs, payments?: FounderPayments) {
  const grossByFounder = {
    danielle: inputs.danielle ?? automatic.danielle,
    juliana: inputs.juliana ?? automatic.juliana,
  };
  const gross = grossByFounder.danielle + grossByFounder.juliana;
  const remuneration = toRemuneration(grossByFounder.danielle) + toRemuneration(grossByFounder.juliana);
  const retained = gross - remuneration;
  const movements = (inputs.movements ?? []).filter(item => item.status !== "pending");
  const movementTotal = (kind: CashMovementKind, partner?: PartnerId) => movements.reduce((total, item) =>
    item.kind === kind && (!partner || item.partner === partner) ? total + item.amount : total, 0);
  const otherRevenue = inputs.otherRevenue + movementTotal("Receita externa");
  const expenses = inputs.expenses + movementTotal("Despesa");
  const contributions = movementTotal("Aporte");
  const clinicRevenue = retained + otherRevenue;
  const result = clinicRevenue - expenses;
  const founderCommission = (founder: Founder) => inputs[founder] !== null || !payments
    ? consultationCommission(grossByFounder[founder])
    : payments[founder].reduce((total, cents) => total + consultationCommission(cents), 0);
  const commissionPerNewPartner = founderCommission("danielle") + founderCommission("juliana");
  const availableCommission = Math.min(Math.max(0, result), retained, commissionPerNewPartner * 2);
  const commissions = splitCents(availableCommission, [50, 50]);
  const distributable = result - availableCommission;
  const portions = splitCents(distributable, partners.map(partner => partner.share));
  const rows = partners.map((partner, index) => {
    const founder = partner.id === "danielle" || partner.id === "juliana";
    const production = founder ? toRemuneration(grossByFounder[partner.id as Founder]) : 0;
    const commission = founder ? 0 : commissionPerNewPartner;
    const available = founder ? 0 : commissions[index - 2];
    const allocation = portions[index];
    return { ...partner, production, commission, available, deferred: commission - available,
      allocation, contribution: movementTotal("Aporte", partner.id), balance: production + available + allocation };
  });
  return { gross, remuneration, retained, otherRevenue, expenses, contributions, clinicRevenue, result,
    availableCommission, distributable, rows, cashAfterContributions: result + contributions,
    totalBalance: remuneration + result };
}

export const financeToday = pricingDateInSaoPaulo;

export function confirmConsultationReceipt(item: { paid: boolean; paidOn?: string }) {
  return { paid: true, paidOn: item.paid ? item.paidOn : financeToday() };
}


// Legacy cash entries were recorded as realized before payment confirmation existed.
// New entries stay pending until authorized confirmation; actual cash belongs to paidOn.
export function realizedCashMovements(months: Record<string, PartnerFinanceRecord>, month: string): CashMovement[] {
  return Object.values(months).flatMap(record => (record.movements ?? []).filter(item =>
    item.status !== "pending" && (item.status === "confirmed" ? item.paidOn : item.date)?.startsWith(month)));
}
export function cashMovementStatus(item: CashMovement, today = financeToday()) {
  return item.status === "confirmed" ? "Confirmado" : item.status === "pending"
    ? item.date < today ? "Vencido" : "Pendente" : "Histórico";
}
export function parseCashMovementAction(value: unknown): CashMovementAction | null {
  if (!value || typeof value !== "object") return null;
  const data = value as { action: string; movement?: CashMovement; id?: string; paidOn?: string };
  if (data.action === "create" || data.action === "edit") {
    if (!data.movement || data.movement.status !== undefined || data.movement.paidOn !== undefined ||
        data.movement.confirmedBy !== undefined || data.movement.confirmedAt !== undefined) return null;
    const movement = parseFinanceInputs({ ...partnerFinanceDefaults, movements: [data.movement] })?.movements?.[0];
    return movement ? { action: data.action, movement } : null;
  }
  if (typeof data.id !== "string" || !/^[a-z0-9-]{1,60}$/i.test(data.id)) return null;
  if (data.action === "remove") return { action: "remove", id: data.id };
  if (data.action === "confirm" && isFinanceDate(data.paidOn) && data.paidOn <= financeToday()) return { action: "confirm", id: data.id, paidOn: data.paidOn };
  return null;
}
