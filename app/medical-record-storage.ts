export type MedicalRecordAppointmentIdentity = {
  id?: number;
  date: string;
  time: string;
  patient: string;
  detail: string;
};

const professionalFromDetail = (detail: string) => detail.split("•").pop()?.trim() || detail;

export const legacyMedicalRecordStorageKey = (appointment: MedicalRecordAppointmentIdentity) =>
  `${appointment.date}-${appointment.time}-${appointment.patient}-${professionalFromDetail(appointment.detail)}`;

export const medicalRecordStorageKey = (appointment: MedicalRecordAppointmentIdentity) =>
  Number.isFinite(Number(appointment.id))
    ? `consulta-id::${Number(appointment.id)}`
    : legacyMedicalRecordStorageKey(appointment);

export function readMedicalRecordEntry<T>(
  entries: Record<string, T>,
  appointment: MedicalRecordAppointmentIdentity,
) {
  const stableKey = medicalRecordStorageKey(appointment);
  if (Object.prototype.hasOwnProperty.call(entries, stableKey)) return entries[stableKey];
  return entries[legacyMedicalRecordStorageKey(appointment)];
}

export function writeMedicalRecordEntry<T>(
  entries: Record<string, T>,
  appointment: MedicalRecordAppointmentIdentity,
  value: T,
) {
  const stableKey = medicalRecordStorageKey(appointment);
  const legacyKey = legacyMedicalRecordStorageKey(appointment);
  const nextEntries = { ...entries, [stableKey]: value };
  if (stableKey !== legacyKey) delete nextEntries[legacyKey];
  return nextEntries;
}

export function migrateMedicalRecordEntriesToStableKeys<T>(
  entries: Record<string, T>,
  appointments: readonly MedicalRecordAppointmentIdentity[],
) {
  const migratedEntries = { ...entries };
  for (const appointment of appointments) {
    const stableKey = medicalRecordStorageKey(appointment);
    const legacyKey = legacyMedicalRecordStorageKey(appointment);
    if (stableKey === legacyKey || Object.prototype.hasOwnProperty.call(migratedEntries, stableKey)) continue;
    if (!Object.prototype.hasOwnProperty.call(migratedEntries, legacyKey)) continue;
    migratedEntries[stableKey] = migratedEntries[legacyKey];
    delete migratedEntries[legacyKey];
  }
  return migratedEntries;
}
