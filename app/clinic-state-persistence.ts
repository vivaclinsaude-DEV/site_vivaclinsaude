import type { DatabaseLike } from "./supabase-database";

export function nextClinicStateTimestamp(previous?: string | null) {
  const previousTime = previous ? Date.parse(previous) : Number.NaN;
  return new Date(Math.max(Date.now(), Number.isFinite(previousTime) ? previousTime + 1 : 0)).toISOString();
}

export async function savePatientSnapshot(db: DatabaseLike, serialized: string, previousVersion: string | null, userId: number | null) {
  const version = nextClinicStateTimestamp(previousVersion);
  const confirmed = previousVersion === null
    ? await db.prepare(
      "INSERT INTO clinic_state (state_key, payload, updated_at, updated_by) VALUES ('main', ?, ?, ?) ON CONFLICT(state_key) DO NOTHING RETURNING state_key",
    ).bind(serialized, version, userId).first()
    : await db.prepare(
      "UPDATE clinic_state SET payload = ?, updated_at = ?, updated_by = ? WHERE state_key = 'main' AND updated_at = ? RETURNING state_key",
    ).bind(serialized, version, userId, previousVersion).first();
  if (!confirmed) throw new Error("PATIENT_STATE_WRITE_CONFLICT");
  return version;
}

type ClinicStateRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is ClinicStateRecord =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));

const mergeRecordField = (current: unknown, incoming: unknown) => ({
  ...(isRecord(current) ? current : {}),
  ...(isRecord(incoming) ? incoming : {}),
});

const mergeAuditRecords = (current: unknown, incoming: unknown) => {
  if (!Array.isArray(incoming)) return current;
  const incomingIds = new Set(incoming.map(item => isRecord(item) ? item.id : undefined));
  const preserved = Array.isArray(current)
    ? current.filter(item => !incomingIds.has(isRecord(item) ? item.id : undefined))
    : [];
  return [...incoming, ...preserved];
};

export function mergeClinicStatePayload(
  currentPayload: ClinicStateRecord,
  incomingPayload: ClinicStateRecord,
) {
  const mergedPayload: ClinicStateRecord = { ...currentPayload, ...incomingPayload };
  if (isRecord(incomingPayload.weeklySchedules)) {
    mergedPayload.weeklySchedules = mergeRecordField(currentPayload.weeklySchedules, incomingPayload.weeklySchedules);
  }
  if (isRecord(incomingPayload.savedMedicalNotes)) {
    mergedPayload.savedMedicalNotes = mergeRecordField(
      currentPayload.savedMedicalNotes,
      incomingPayload.savedMedicalNotes,
    );
  }
  if (isRecord(incomingPayload.medicalEvolutions)) {
    mergedPayload.medicalEvolutions = mergeRecordField(
      currentPayload.medicalEvolutions,
      incomingPayload.medicalEvolutions,
    );
  }
  if (isRecord(incomingPayload.medicalPrescriptions)) {
    mergedPayload.medicalPrescriptions = mergeRecordField(
      currentPayload.medicalPrescriptions,
      incomingPayload.medicalPrescriptions,
    );
  }
  if (isRecord(incomingPayload.prescriptionSpecialties)) {
    mergedPayload.prescriptionSpecialties = mergeRecordField(
      currentPayload.prescriptionSpecialties,
      incomingPayload.prescriptionSpecialties,
    );
  }
  if (Array.isArray(incomingPayload.medicalAudits)) {
    mergedPayload.medicalAudits = mergeAuditRecords(
      currentPayload.medicalAudits,
      incomingPayload.medicalAudits,
    );
  }
  if (Array.isArray(incomingPayload.appointmentScheduleChanges)) {
    mergedPayload.appointmentScheduleChanges = mergeAuditRecords(
      currentPayload.appointmentScheduleChanges,
      incomingPayload.appointmentScheduleChanges,
    );
  }
  return mergedPayload;
}

const recordContainsIncoming = (persisted: unknown, incoming: unknown) => {
  if (!isRecord(incoming)) return true;
  if (!isRecord(persisted)) return false;
  return Object.entries(incoming).every(([key, value]) =>
    JSON.stringify(persisted[key]) === JSON.stringify(value)
  );
};

export function clinicStateConfirmsClinicalWrite(
  persistedPayload: ClinicStateRecord,
  incomingPayload: ClinicStateRecord,
) {
  if (Array.isArray(incomingPayload.appointments) &&
      JSON.stringify(persistedPayload.appointments) !== JSON.stringify(incomingPayload.appointments)) return false;
  if (Array.isArray(incomingPayload.patients) &&
      JSON.stringify(persistedPayload.patients) !== JSON.stringify(incomingPayload.patients)) return false;
  if (Array.isArray(incomingPayload.pricingRules) &&
      JSON.stringify(persistedPayload.pricingRules) !== JSON.stringify(incomingPayload.pricingRules)) return false;
  if (Array.isArray(incomingPayload.inventoryRequests) &&
      JSON.stringify(persistedPayload.inventoryRequests) !== JSON.stringify(incomingPayload.inventoryRequests)) return false;
  if (Object.hasOwn(incomingPayload, "clinicDetails") &&
      JSON.stringify(persistedPayload.clinicDetails) !== JSON.stringify(incomingPayload.clinicDetails)) return false;
  if (!recordContainsIncoming(persistedPayload.savedMedicalNotes, incomingPayload.savedMedicalNotes)) return false;
  if (!recordContainsIncoming(persistedPayload.medicalEvolutions, incomingPayload.medicalEvolutions)) return false;
  if (!recordContainsIncoming(persistedPayload.medicalPrescriptions, incomingPayload.medicalPrescriptions)) return false;
  if (!recordContainsIncoming(persistedPayload.prescriptionSpecialties, incomingPayload.prescriptionSpecialties)) return false;
  if (Array.isArray(incomingPayload.medicalAudits)) {
    if (!Array.isArray(persistedPayload.medicalAudits)) return false;
    const persistedById = new Map(
      persistedPayload.medicalAudits
        .filter(isRecord)
        .map(item => [item.id, item]),
    );
    if (!incomingPayload.medicalAudits.every(item =>
      isRecord(item) && JSON.stringify(persistedById.get(item.id)) === JSON.stringify(item)
    )) return false;
  }
  if (Array.isArray(incomingPayload.appointmentScheduleChanges)) {
    if (!Array.isArray(persistedPayload.appointmentScheduleChanges)) return false;
    const persistedById = new Map(
      persistedPayload.appointmentScheduleChanges
        .filter(isRecord)
        .map(item => [item.id, item]),
    );
    if (!incomingPayload.appointmentScheduleChanges.every(item =>
      isRecord(item) && JSON.stringify(persistedById.get(item.id)) === JSON.stringify(item)
    )) return false;
  }
  return true;
}
