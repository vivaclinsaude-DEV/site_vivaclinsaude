import type { InventoryMaterial, InventoryMovement, InventoryPriceAdjustment } from "./inventory-state";

export type InventorySummary = {
  activeItems: number;
  physicalUnits: number;
  costValue: number;
  saleValue: number;
  potentialGrossMargin: number;
  lowStockCount: number;
  expiringCount: number;
  missingPriceCount: number;
};

export const materialCostValue = (material: InventoryMaterial) =>
  material.currentStock * material.purchasePrice;

export const materialSaleValue = (material: InventoryMaterial) =>
  material.freeMedication ? 0 : material.currentStock * material.salePrice;

export const materialGrossMarginPercent = (material: InventoryMaterial) => {
  if (material.freeMedication) return 0;
  if (material.salePrice <= 0) return 0;
  return ((material.salePrice - material.purchasePrice) / material.salePrice) * 100;
};

export const suggestedReorderQuantity = (material: InventoryMaterial) => {
  if (!material.active || material.currentStock > material.minimumStock) return 0;
  const targetStock = Math.max(material.minimumStock * 2, 1);
  return Math.max(0, targetStock - material.currentStock);
};

export const inventorySummary = (
  materials: InventoryMaterial[],
  referenceDate: string,
  expiryLimitDate: string,
): InventorySummary => {
  const active = materials.filter(material => material.active);
  const costValue = active.reduce((total, material) => total + materialCostValue(material), 0);
  const saleValue = active.reduce((total, material) => total + materialSaleValue(material), 0);
  return {
    activeItems: active.length,
    physicalUnits: active.reduce((total, material) => total + material.currentStock, 0),
    costValue,
    saleValue,
    potentialGrossMargin: saleValue - costValue,
    lowStockCount: active.filter(material => material.currentStock <= material.minimumStock).length,
    expiringCount: active.filter(material =>
      Boolean(material.expiryDate) && material.expiryDate >= referenceDate && material.expiryDate <= expiryLimitDate
    ).length,
    missingPriceCount: active.filter(material => material.purchasePrice <= 0 || (!material.freeMedication && material.salePrice <= 0)).length,
  };
};

export const monthlyMaterialConsumption = (
  materialId: string,
  movements: InventoryMovement[],
  referenceDate: string,
) => {
  const month = referenceDate.slice(0, 7);
  return movements
    .filter(movement =>
      movement.materialId === materialId &&
      movement.type === "Saída" &&
      movement.date.slice(0, 7) === month
    )
    .reduce((total, movement) => total + movement.quantity, 0);
};

export const estimatedStockCoverageDays = (
  material: InventoryMaterial,
  movements: InventoryMovement[],
  referenceDate: string,
) => {
  const monthlyConsumption = monthlyMaterialConsumption(material.id, movements, referenceDate);
  if (monthlyConsumption <= 0) return null;
  return Math.floor(material.currentStock / (monthlyConsumption / 30));
};

export const inventoryMovementValue = (quantity: number, unitCost: number) =>
  Math.max(0, quantity) * Math.max(0, unitCost);

export const priceAdjustmentImpact = (stock: number, previousPrice: number, newPrice: number) =>
  Math.max(0, stock) * (Math.max(0, newPrice) - Math.max(0, previousPrice));

export const inventoryPriceAdjustmentSummary = (adjustments: InventoryPriceAdjustment[]) => ({
  count: adjustments.length,
  purchaseStockImpact: adjustments.reduce((total, adjustment) => total + adjustment.purchaseStockImpact, 0),
  saleStockImpact: adjustments.reduce((total, adjustment) => total + adjustment.saleStockImpact, 0),
});

const normalizeMaterialCode = (value: string) => value.trim().toLocaleUpperCase("pt-BR");

export const findInventoryMaterialByCode = (
  materials: InventoryMaterial[],
  code: string,
) => materials.find(material => normalizeMaterialCode(material.code) === normalizeMaterialCode(code));

export const materialWeightedAverageCost = (
  material: InventoryMaterial,
  quantity: number,
  unitCost: number,
) => {
  const incomingQuantity = Math.max(0, quantity);
  const incomingCost = Math.max(0, unitCost);
  const nextStock = material.currentStock + incomingQuantity;
  if (nextStock <= 0) return material.purchasePrice;
  return ((material.currentStock * material.purchasePrice) + (incomingQuantity * incomingCost)) / nextStock;
};

export const replenishInventoryMaterial = (
  material: InventoryMaterial,
  quantity: number,
  unitCost: number,
  updates: Partial<Pick<InventoryMaterial, "name" | "category" | "unit" | "minimumStock" | "batch" | "expiryDate" | "location" | "supplier" | "salePrice" | "freeMedication" | "lastPurchaseDate">> = {},
): InventoryMaterial => ({
  ...material,
  ...updates,
  active: true,
  currentStock: material.currentStock + Math.max(0, quantity),
  purchasePrice: materialWeightedAverageCost(material, quantity, unitCost),
});
