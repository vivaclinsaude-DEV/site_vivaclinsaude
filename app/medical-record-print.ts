export const baseMedicalRecordPrintItemId = (appointmentKey: string) =>
  `${appointmentKey}::base`;

export const medicalEvolutionPrintItemId = (
  appointmentKey: string,
  originalEvolutionIndex: number,
) => `${appointmentKey}::evolution::${originalEvolutionIndex}`;

export const isMedicalPrintItemSelected = (
  excludedItemIds: string[],
  itemId: string,
) => !excludedItemIds.includes(itemId);

export function updateMedicalPrintItemSelection(
  excludedItemIds: string[],
  itemId: string,
  selected: boolean,
) {
  if (selected) return excludedItemIds.filter(id => id !== itemId);
  return excludedItemIds.includes(itemId)
    ? excludedItemIds
    : [...excludedItemIds, itemId];
}

export function updateAllMedicalPrintItems(
  excludedItemIds: string[],
  printableItemIds: string[],
  selected: boolean,
) {
  const printableIds = new Set(printableItemIds);
  if (selected) return excludedItemIds.filter(id => !printableIds.has(id));
  return Array.from(new Set([...excludedItemIds, ...printableItemIds]));
}
