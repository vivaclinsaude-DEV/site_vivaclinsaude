export const receiptMethods = ["Pix", "Dinheiro", "Cartão de débito", "Cartão de crédito"] as const;
export type ReceiptMethod = typeof receiptMethods[number];
export type CardMethod = typeof receiptMethods[2 | 3];
export type CardRate = { acquirer: string; method: CardMethod; installments: number; feeBps: number; surchargeBps: number; active?: boolean; maxInstallments?: number };
export type ReceiptOwner = "Clínica" | "Médica" | "Externo";
export type ReceiptAccount = {
  key: string; owner: ReceiptOwner; ownerName: string; doctorId?: string; professional: string;
  serviceDate: string; originalCents: number; patient?: string; service?: string;
};
export type ReceiptActor = { id: number; name: string };
type Audit = { operationId: string; fingerprint: string; actor: ReceiptActor; at: string };
export type ReceiptEntry = Audit & {
  id: string; account: ReceiptAccount; method: ReceiptMethod; originalCents: number; surchargeCents: number;
  grossCents: number; feeCents: number; netCents: number; receivedOn: string; document: string; reference: string;
  card?: CardRate;
  surchargeAdjustment?: { configuredCents: number; reason: string };
};
export type ReceiptEvent = Audit & (
  | { kind: "reconcile"; receiptId: string; creditedCents: number; effectiveFeeCents?: number; settled: boolean; date: string; reference: string; reason: string }
  | { kind: "reverse"; receiptId: string; date: string; reason: string }
  | { kind: "document"; receiptId: string; document: string; reason: string }
  | { kind: "rate"; rate: CardRate; reason: string }
);
export type ReceiptsLedger = { entries: ReceiptEntry[]; events: ReceiptEvent[] };

export const emptyReceiptsLedger = (): ReceiptsLedger => ({ entries: [], events: [] });
export const receiptText = (value: unknown, max = 160) =>
  typeof value === "string" && value.trim().length <= max ? value.trim() : "";
export const isReceiptDate = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
export const isReceiptCents = (value: unknown, minimum = 0): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= minimum && value <= 100_000_000;
export const isCardMethod = (method: unknown): method is CardMethod =>
  method === "Cartão de débito" || method === "Cartão de crédito";
export const rateKey = (rate: Pick<CardRate, "acquirer" | "method" | "installments">) =>
  JSON.stringify([rate.acquirer.toLocaleLowerCase("pt-BR"), rate.method, rate.installments]);

export function parseCardRate(value: Record<string, unknown>): CardRate | undefined {
  const { method, installments, feeBps, surchargeBps } = value;
  const acquirer = receiptText(value.acquirer, 80);
  if (!acquirer || !isCardMethod(method) || !isReceiptCents(installments, 1) || installments > 48 ||
      !isReceiptCents(feeBps) || feeBps > 10_000 || !isReceiptCents(surchargeBps) || surchargeBps > 10_000 ||
      (method === "Cartão de débito" && installments !== 1)) return;
  const { active, maxInstallments } = value;
  if (active !== undefined && typeof active !== "boolean") return;
  if (maxInstallments !== undefined && (method !== "Cartão de crédito" || installments !== 1 ||
    !isReceiptCents(maxInstallments, 1) || maxInstallments > 48)) return;
  return { acquirer, method, installments, feeBps, surchargeBps,
    ...(active === undefined ? {} : { active }), ...(maxInstallments === undefined ? {} : { maxInstallments }) };
}

export function currentCardRates(ledger: ReceiptsLedger, defaults: readonly CardRate[] = []) {
  const rates = new Map(defaults.map(rate => [rateKey(rate), rate]));
  for (const event of ledger.events) if (event.kind === "rate") rates.set(rateKey(event.rate), event.rate);
  return Array.from(rates.values());
}

export function availableCardRates(configured: readonly CardRate[]) {
  const rules = new Map(configured.map(rate => [rateKey(rate), rate]));
  const available = new Map<string, { rate: CardRate; source: CardRate }>();
  const acquirers = new Map<string, string>();
  for (const rule of configured) {
    const standardKey = rateKey({ ...rule, installments: 1 });
    const standard = rules.get(standardKey);
    if (rule.active === false || (standard?.maxInstallments !== undefined &&
      (standard.active === false || rule.installments > standard.maxInstallments))) continue;
    const acquirer = standard?.acquirer ?? acquirers.get(standardKey) ?? rule.acquirer;
    acquirers.set(standardKey, acquirer);
    available.set(rateKey(rule), { rate: { ...rule, acquirer }, source: rule });
    if (rule.maxInstallments === undefined) continue;
    for (let installments = 2; installments <= rule.maxInstallments; installments++) {
      const rate = { ...rule, acquirer, installments };
      if (!rules.has(rateKey(rate))) available.set(rateKey(rate), { rate, source: rule });
    }
  }
  return [...available.values()];
}

export function receiptAmounts(originalCents: number, card?: CardRate, passSurcharge = false, actualSurchargeCents?: number) {
  const surchargeCents = card && passSurcharge
    ? actualSurchargeCents ?? Math.round(originalCents * card.surchargeBps / 10_000) : 0;
  const grossCents = originalCents + surchargeCents;
  const feeCents = card ? Math.round(grossCents * card.feeBps / 10_000) : 0;
  return { originalCents, surchargeCents, grossCents, feeCents, netCents: grossCents - feeCents };
}

export function receiptHistory(ledger: ReceiptsLedger, entry: ReceiptEntry) {
  const events = ledger.events.filter(event => event.kind !== "rate" && event.receiptId === entry.id);
  const reversal = events.find(event => event.kind === "reverse");
  const reconciliation = events.findLast(event => event.kind === "reconcile");
  const document = events.findLast(event => event.kind === "document")?.document ?? entry.document;
  const creditedCents = reconciliation?.creditedCents ?? 0;
  const balance = entry.netCents - creditedCents;
  const status = reversal ? "Estornado" : !reconciliation || (!reconciliation.settled && balance > 0) ? "Pendente"
    : balance === 0 ? "Conciliado" : "Divergente";
  return { events, reversal, reconciliation, document, creditedCents, status, differenceCents: creditedCents - entry.netCents };
}

export function accountPayment(ledger: ReceiptsLedger, account: ReceiptAccount) {
  const entries = ledger.entries.filter(entry => entry.account.key === account.key);
  const reversed = new Set(ledger.events.flatMap(event => event.kind === "reverse" ? [event.receiptId] : []));
  const active = entries.filter(entry => !reversed.has(entry.id));
  const originalCents = entries[0]?.account.originalCents ?? account.originalCents;
  const receivedCents = active.reduce((sum, entry) => sum + entry.originalCents, 0);
  return { managed: entries.length > 0, originalCents, receivedCents, pendingCents: Math.max(0, originalCents - receivedCents),
    paidOn: receivedCents >= originalCents ? active.map(entry => entry.receivedOn).sort().at(-1) : undefined };
}

export function receiptAccountingCsv(ledger: ReceiptsLedger, month: string) {
  const csv = (value: string | number) => {
    const text = String(value);
    return '"' + (/^[\s]*[=+@-]/.test(text) && typeof value !== "number" ? "'" : "") + text.replaceAll('"', '""') + '"';
  };
  const headers = ["Origem", "Titularidade", "Titular", "Profissional", "Atendimento", "Competência atendimento", "Recebimento", "Competência recebimento",
    "Lançamento", "Meio", "Adquirente", "Parcelas", "Taxa (pontos-base)", "Original centavos", "Acréscimo centavos", "Bruto centavos", "Taxa centavos",
    "Líquido previsto centavos", "Taxa efetiva centavos", "Creditado centavos", "Diferença centavos", "Conciliação", "Data crédito", "Comprovante", "Documento fiscal",
    "Estorno", "Justificativa estorno", "Responsável estorno", "Operador recebimento", "Registrado em", "Trilha de eventos",
    "Acréscimo configurado centavos", "Justificativa ajuste de acréscimo"];
  const rows = ledger.entries.flatMap(entry => {
    const h = receiptHistory(ledger, entry);
    if (!entry.receivedOn.startsWith(month) && !h.events.some(event => "date" in event && event.date.startsWith(month))) return [];
    const a = entry.account;
    const accountReference = ledger.entries.find(item => item.account.key === a.key)?.id ?? entry.id;
    return [[accountReference, a.owner, a.ownerName, a.professional, a.serviceDate, a.serviceDate.slice(0, 7),
      entry.receivedOn, entry.receivedOn.slice(0, 7), entry.id, entry.method, entry.card?.acquirer ?? "", entry.card?.installments ?? "",
      entry.card?.feeBps ?? "", entry.originalCents, entry.surchargeCents, entry.grossCents, entry.feeCents, entry.netCents, h.reconciliation?.effectiveFeeCents ?? "", h.creditedCents,
      h.differenceCents, h.status, h.reconciliation?.date ?? "", h.reconciliation?.reference || entry.reference, h.document,
      h.reversal?.date ?? "", h.reversal?.reason ?? "", h.reversal?.actor.name ?? "", entry.actor.name, entry.at, JSON.stringify(h.events),
      entry.surchargeAdjustment?.configuredCents ?? "", entry.surchargeAdjustment?.reason ?? ""]];
  });
  return "\uFEFF" + [headers, ...rows].map(row => row.map(csv).join(";")).join("\r\n");
}
