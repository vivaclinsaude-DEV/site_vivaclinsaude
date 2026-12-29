export type InventoryMaterial = {
  id: string;
  code: string;
  name: string;
  sector: InventorySector;
  category: string;
  unit: string;
  currentStock: number;
  minimumStock: number;
  batch: string;
  expiryDate: string;
  location: string;
  supplier: string;
  purchasePrice: number;
  salePrice: number;
  freeMedication: boolean;
  lastPurchaseDate: string;
  active: boolean;
};

export type InventoryMovement = {
  id: string;
  materialId: string;
  sector: InventorySector;
  type: "Entrada" | "Saída" | "Ajuste";
  quantity: number;
  date: string;
  responsible: string;
  destination: string;
  note: string;
  unitCost: number;
  totalValue: number;
};

export type InventoryPriceAdjustment = {
  id: string;
  materialId: string;
  sector: InventorySector;
  adjustedAt: string;
  adjustedBy: string;
  adjustedByEmail: string;
  reason: string;
  stockAtAdjustment: number;
  previousPurchasePrice: number;
  newPurchasePrice: number;
  previousSalePrice: number;
  newSalePrice: number;
  previousFreeMedication?: boolean;
  newFreeMedication?: boolean;
  purchaseStockImpact: number;
  saleStockImpact: number;
};

export type InventoryRequestItem = {
  id: string;
  materialId: string;
  quantity: number;
  usedQuantity?: number;
  outcome?: "Utilizado" | "Não utilizado" | "Parcialmente utilizado";
  note?: string;
};

export type CareOrderItem = {
  id: string;
  type: "Procedimento" | "Exame" | "Medicação";
  description: string;
  quantity: number;
  unitPrice: number;
};

export type CareOrderBillingStatus =
  | "Pendente até a alta"
  | "Pago na recepção"
  | "Faturado ao convênio"
  | "Fechado";

export type InventoryRequest = {
  id: string;
  sector: InventorySector;
  requestedAt: string;
  requestedBy: string;
  requestedByEmail: string;
  destination: string;
  purpose: string;
  items: InventoryRequestItem[];
  status: "Aguardando Enfermagem" | "Solicitado à Farmácia" | "Solicitado ao Almoxarifado" | "Liberado" | "Concluído" | "Recusado";
  requestKind?: "Rotina" | "Medicação/Procedimento";
  origin?: "Rotina" | "Prontuário médico" | "Pedido médico externo";
  careItems?: CareOrderItem[];
  patient?: string;
  appointmentKey?: string;
  plan?: string;
  paymentMethod?: string;
  billingStatus?: CareOrderBillingStatus;
  invoiceNumber?: string;
  invoiceIssuedAt?: string;
  invoiceIssuedBy?: string;
  authorizedByDoctor?: string;
  forwardedAt?: string;
  forwardedBy?: string;
  releasedAt?: string;
  releasedBy?: string;
  completedAt?: string;
  completedBy?: string;
};

export type LoadMapAsset = {
  id: string;
  patrimony: string;
  description: string;
  category: string;
  brandModel: string;
  serialNumber: string;
  acquisitionDate: string;
  value: number;
  location: string;
  responsible: string;
  condition: "Ótimo" | "Bom" | "Regular" | "Inservível";
  status: "Em uso" | "Em manutenção" | "Baixado";
  note: string;
};

export type InventoryClinicFunction = "Auxiliar de Enfermagem" | "Almoxarifado" | "Farmácia";
export type InventorySector = "Farmácia" | "Almoxarifado";

export const inventorySectors: InventorySector[] = ["Farmácia", "Almoxarifado"];

export const inventoryClinicFunctions: InventoryClinicFunction[] = [
  "Auxiliar de Enfermagem",
  "Almoxarifado",
  "Farmácia",
];

export function normalizeInventoryClinicFunction(value: unknown): InventoryClinicFunction | "" {
  if (typeof value !== "string") return "";
  const normalized = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("pt-BR");
  if (normalized === "auxiliar de enfermagem" || normalized === "auxiliar de saude") return "Auxiliar de Enfermagem";
  if (normalized === "almoxarifado") return "Almoxarifado";
  if (normalized === "farmacia") return "Farmácia";
  return "";
}

export function normalizeInventorySector(value: unknown, category: unknown = ""): InventorySector {
  const normalized = typeof value === "string"
    ? value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("pt-BR")
    : "";
  if (normalized === "farmacia") return "Farmácia";
  if (normalized === "almoxarifado") return "Almoxarifado";

  const normalizedCategory = typeof category === "string"
    ? category.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("pt-BR")
    : "";
  return normalizedCategory === "medicamento" ? "Farmácia" : "Almoxarifado";
}

export function inventoryRequestedStatus(sector: InventorySector): InventoryRequest["status"] {
  return sector === "Farmácia" ? "Solicitado à Farmácia" : "Solicitado ao Almoxarifado";
}

type UnknownRecord = Record<string, unknown>;

const recordValue = (value: unknown): UnknownRecord | null =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as UnknownRecord
    : null;

const textValue = (value: unknown, fallback = "") =>
  typeof value === "string" ? value.trim() : fallback;

const nonNegativeNumber = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : 0;
};

const optionalText = (value: unknown) => {
  const text = textValue(value);
  return text || undefined;
};

const movementTypes = new Set<InventoryMovement["type"]>(["Entrada", "Saída", "Ajuste"]);
const requestStatuses = new Set<InventoryRequest["status"]>(["Aguardando Enfermagem", "Solicitado à Farmácia", "Solicitado ao Almoxarifado", "Liberado", "Concluído", "Recusado"]);
const requestKinds = new Set<NonNullable<InventoryRequest["requestKind"]>>(["Rotina", "Medicação/Procedimento"]);
const requestOrigins = new Set<NonNullable<InventoryRequest["origin"]>>(["Rotina", "Prontuário médico", "Pedido médico externo"]);
const careItemTypes = new Set<CareOrderItem["type"]>(["Procedimento", "Exame", "Medicação"]);
const billingStatuses = new Set<CareOrderBillingStatus>(["Pendente até a alta", "Pago na recepção", "Faturado ao convênio", "Fechado"]);
const requestOutcomes = new Set<NonNullable<InventoryRequestItem["outcome"]>>(["Utilizado", "Não utilizado", "Parcialmente utilizado"]);
const assetConditions = new Set<LoadMapAsset["condition"]>(["Ótimo", "Bom", "Regular", "Inservível"]);
const assetStatuses = new Set<LoadMapAsset["status"]>(["Em uso", "Em manutenção", "Baixado"]);

export function normalizeInventoryMaterials(value: unknown, fallback: InventoryMaterial[] = []) {
  if (!Array.isArray(value)) return fallback;
  return value.flatMap((entry, index) => {
    const item = recordValue(entry);
    if (!item) return [];
    return [{
      id: textValue(item.id, `mat-importado-${index + 1}`),
      code: textValue(item.code, `MAT-${String(index + 1).padStart(4, "0")}`),
      name: textValue(item.name, "Material sem identificação"),
      sector: normalizeInventorySector(item.sector, item.category),
      category: textValue(item.category, "Material clínico"),
      unit: textValue(item.unit, "unidade"),
      currentStock: nonNegativeNumber(item.currentStock),
      minimumStock: nonNegativeNumber(item.minimumStock),
      batch: textValue(item.batch),
      expiryDate: textValue(item.expiryDate),
      location: textValue(item.location, "Almoxarifado"),
      supplier: textValue(item.supplier, "Fornecedor não informado"),
      purchasePrice: nonNegativeNumber(item.purchasePrice),
      salePrice: nonNegativeNumber(item.salePrice),
      freeMedication: item.freeMedication === true && normalizeInventorySector(item.sector, item.category) === "Farmácia" && textValue(item.category).toLocaleLowerCase("pt-BR") === "medicamento",
      lastPurchaseDate: textValue(item.lastPurchaseDate),
      active: item.active !== false,
    }];
  });
}

export function normalizeInventoryMovements(value: unknown, fallback: InventoryMovement[] = []) {
  if (!Array.isArray(value)) return fallback;
  return value.flatMap((entry, index) => {
    const item = recordValue(entry);
    if (!item) return [];
    const type = movementTypes.has(item.type as InventoryMovement["type"])
      ? item.type as InventoryMovement["type"]
      : "Ajuste";
    const quantity = nonNegativeNumber(item.quantity);
    const unitCost = nonNegativeNumber(item.unitCost);
    return [{
      id: textValue(item.id, `mov-importado-${index + 1}`),
      materialId: textValue(item.materialId),
      sector: normalizeInventorySector(item.sector, item.destination),
      type,
      quantity,
      date: textValue(item.date),
      responsible: textValue(item.responsible, "Não informado"),
      destination: textValue(item.destination),
      note: textValue(item.note),
      unitCost,
      totalValue: nonNegativeNumber(item.totalValue) || quantity * unitCost,
    }];
  });
}

export function normalizeInventoryPriceAdjustments(value: unknown, fallback: InventoryPriceAdjustment[] = []) {
  if (!Array.isArray(value)) return fallback;
  return value.flatMap((entry, index) => {
    const item = recordValue(entry);
    if (!item) return [];
    const stockAtAdjustment = nonNegativeNumber(item.stockAtAdjustment);
    const previousPurchasePrice = nonNegativeNumber(item.previousPurchasePrice);
    const newPurchasePrice = nonNegativeNumber(item.newPurchasePrice);
    const previousSalePrice = nonNegativeNumber(item.previousSalePrice);
    const newSalePrice = nonNegativeNumber(item.newSalePrice);
    const purchaseStockImpact = Number(item.purchaseStockImpact);
    const saleStockImpact = Number(item.saleStockImpact);
    return [{
      id: textValue(item.id, `preco-importado-${index + 1}`),
      materialId: textValue(item.materialId),
      sector: normalizeInventorySector(item.sector),
      adjustedAt: textValue(item.adjustedAt),
      adjustedBy: textValue(item.adjustedBy, "Não informado"),
      adjustedByEmail: textValue(item.adjustedByEmail),
      reason: textValue(item.reason, "Motivo não informado"),
      stockAtAdjustment,
      previousPurchasePrice,
      newPurchasePrice,
      previousSalePrice,
      newSalePrice,
      previousFreeMedication: item.previousFreeMedication === true,
      newFreeMedication: item.newFreeMedication === true,
      purchaseStockImpact: Number.isFinite(purchaseStockImpact)
        ? purchaseStockImpact
        : stockAtAdjustment * (newPurchasePrice - previousPurchasePrice),
      saleStockImpact: Number.isFinite(saleStockImpact)
        ? saleStockImpact
        : stockAtAdjustment * (newSalePrice - previousSalePrice),
    }];
  });
}

const normalizeRequestItems = (value: unknown, requestIndex: number) => {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry, itemIndex) => {
    const item = recordValue(entry);
    if (!item) return [];
    const outcome = requestOutcomes.has(item.outcome as NonNullable<InventoryRequestItem["outcome"]>)
      ? item.outcome as InventoryRequestItem["outcome"]
      : undefined;
    const usedQuantity = item.usedQuantity === undefined
      ? undefined
      : nonNegativeNumber(item.usedQuantity);
    return [{
      id: textValue(item.id, `item-importado-${requestIndex + 1}-${itemIndex + 1}`),
      materialId: textValue(item.materialId),
      quantity: nonNegativeNumber(item.quantity),
      ...(usedQuantity === undefined ? {} : { usedQuantity }),
      ...(outcome ? { outcome } : {}),
      ...(optionalText(item.note) ? { note: optionalText(item.note) } : {}),
    }];
  });
};

const normalizeCareOrderItems = (value: unknown, requestIndex: number) => {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry, itemIndex) => {
    const item = recordValue(entry);
    if (!item) return [];
    const type = careItemTypes.has(item.type as CareOrderItem["type"])
      ? item.type as CareOrderItem["type"]
      : "Procedimento";
    return [{
      id: textValue(item.id, `cuidado-importado-${requestIndex + 1}-${itemIndex + 1}`),
      type,
      description: textValue(item.description, "Item não informado"),
      quantity: Math.max(1, nonNegativeNumber(item.quantity)),
      unitPrice: nonNegativeNumber(item.unitPrice),
    }];
  });
};

export function normalizeInventoryRequests(value: unknown, fallback: InventoryRequest[] = []) {
  if (!Array.isArray(value)) return fallback;
  return value.flatMap((entry, index) => {
    const item = recordValue(entry);
    if (!item) return [];
    const legacyStatus = item.status === "Guia emitida"
      ? "Aguardando Enfermagem"
      : item.status === "Solicitado"
        ? "Solicitado à Farmácia"
        : item.status;
    const legacyKind = item.requestKind === "Procedimento médico" ? "Medicação/Procedimento" : item.requestKind;
    const requestKind = requestKinds.has(legacyKind as NonNullable<InventoryRequest["requestKind"]>)
      ? legacyKind as InventoryRequest["requestKind"]
      : "Rotina";
    const sector = requestKind === "Medicação/Procedimento"
      ? "Farmácia"
      : normalizeInventorySector(item.sector, item.destination);
    let status = requestStatuses.has(legacyStatus as InventoryRequest["status"])
      ? legacyStatus as InventoryRequest["status"]
      : inventoryRequestedStatus(sector);
    if (requestKind === "Rotina" && (status === "Solicitado à Farmácia" || status === "Solicitado ao Almoxarifado")) {
      status = inventoryRequestedStatus(sector);
    }
    const inferredOrigin = requestKind === "Medicação/Procedimento" ? "Prontuário médico" : "Rotina";
    const origin = requestOrigins.has(item.origin as NonNullable<InventoryRequest["origin"]>)
      ? item.origin as InventoryRequest["origin"]
      : inferredOrigin;
    const billingStatus = billingStatuses.has(item.billingStatus as CareOrderBillingStatus)
      ? item.billingStatus as CareOrderBillingStatus
      : requestKind === "Medicação/Procedimento" ? "Pendente até a alta" : undefined;
    return [{
      id: textValue(item.id, `PED-IMPORTADO-${index + 1}`),
      sector,
      requestedAt: textValue(item.requestedAt),
      requestedBy: textValue(item.requestedBy, "Não informado"),
      requestedByEmail: textValue(item.requestedByEmail),
      destination: textValue(item.destination, "Almoxarifado"),
      purpose: textValue(item.purpose, "Não informado"),
      items: normalizeRequestItems(item.items, index),
      status,
      requestKind,
      origin,
      careItems: normalizeCareOrderItems(item.careItems, index),
      patient: optionalText(item.patient),
      appointmentKey: optionalText(item.appointmentKey),
      plan: optionalText(item.plan),
      paymentMethod: optionalText(item.paymentMethod),
      ...(billingStatus ? { billingStatus } : {}),
      invoiceNumber: optionalText(item.invoiceNumber),
      invoiceIssuedAt: optionalText(item.invoiceIssuedAt),
      invoiceIssuedBy: optionalText(item.invoiceIssuedBy),
      authorizedByDoctor: optionalText(item.authorizedByDoctor),
      forwardedAt: optionalText(item.forwardedAt),
      forwardedBy: optionalText(item.forwardedBy),
      releasedAt: optionalText(item.releasedAt),
      releasedBy: optionalText(item.releasedBy),
      completedAt: optionalText(item.completedAt),
      completedBy: optionalText(item.completedBy),
    }];
  });
}

export function normalizeLoadMapAssets(value: unknown, fallback: LoadMapAsset[] = []) {
  if (!Array.isArray(value)) return fallback;
  return value.flatMap((entry, index) => {
    const item = recordValue(entry);
    if (!item) return [];
    const condition = assetConditions.has(item.condition as LoadMapAsset["condition"])
      ? item.condition as LoadMapAsset["condition"]
      : "Bom";
    const status = assetStatuses.has(item.status as LoadMapAsset["status"])
      ? item.status as LoadMapAsset["status"]
      : "Em uso";
    return [{
      id: textValue(item.id, `bem-importado-${index + 1}`),
      patrimony: textValue(item.patrimony, "Sem patrimônio"),
      description: textValue(item.description, "Bem sem descrição"),
      category: textValue(item.category, "Bem permanente"),
      brandModel: textValue(item.brandModel),
      serialNumber: textValue(item.serialNumber),
      acquisitionDate: textValue(item.acquisitionDate),
      value: nonNegativeNumber(item.value),
      location: textValue(item.location, "Local não informado"),
      responsible: textValue(item.responsible, "Responsável não informado"),
      condition,
      status,
      note: textValue(item.note),
    }];
  });
}
