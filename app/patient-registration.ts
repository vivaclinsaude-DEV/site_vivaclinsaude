import { normalizeLookupValue } from "./appointment-normalization";
import type { PatientIdentity } from "./clinic-state-merge";
import { nextClinicStateTimestamp } from "./clinic-state-persistence";
import type { DatabaseLike } from "./supabase-database";

type RegistryRow = { payload: string; updated_at: string };
type Registry = { lastNumber: number; numbers: Record<string, number> };

const patientKey = (patient: PatientIdentity) => {
  const cpf = String(patient.cpf || "").replace(/\D/g, "");
  return cpf.length === 11 ? `cpf:${cpf}` : `nome:${normalizeLookupValue(patient.name)}`;
};

export async function assignPatientRegistrationNumbers<T extends PatientIdentity>(
  db: DatabaseLike,
  patients: readonly T[],
  previousPatient?: PatientIdentity,
) {
  if (!patients.length) return [];
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const current = await db.prepare(
      "SELECT payload, updated_at FROM clinic_state WHERE state_key = 'patient-registration'",
    ).first<RegistryRow>();
    const registry: Registry = current ? JSON.parse(current.payload) : { lastNumber: 0, numbers: {} };
    let changed = false;
    const registered = patients.map(patient => {
      const key = patient.id ? `id:${patient.id}` : patientKey(patient);
      const previousKey = previousPatient?.id ? `id:${previousPatient.id}`
        : previousPatient ? patientKey(previousPatient) : undefined;
      const registrationNumber = registry.numbers[key]
        || (previousKey ? registry.numbers[previousKey] : undefined)
        || ++registry.lastNumber;
      for (const alias of [key, previousKey]) {
        if (!alias || registry.numbers[alias]) continue;
        registry.numbers[alias] = registrationNumber;
        changed = true;
      }
      return { ...patient, registrationNumber };
    });
    if (!changed) return registered;

    const payload = JSON.stringify(registry);
    const version = nextClinicStateTimestamp(current?.updated_at);
    const saved = current
      ? await db.prepare(
        "UPDATE clinic_state SET payload = ?, updated_at = ? WHERE state_key = 'patient-registration' AND updated_at = ? RETURNING state_key",
      ).bind(payload, version, current.updated_at).first()
      : await db.prepare(
        "INSERT INTO clinic_state (state_key, payload, updated_at) VALUES ('patient-registration', ?, ?) ON CONFLICT(state_key) DO NOTHING RETURNING state_key",
      ).bind(payload, version).first();
    if (saved) return registered;
  }
  throw new Error("PATIENT_REGISTRATION_WRITE_CONFLICT");
}

// A background refresh may display allocated numbers but never allocates them.
export async function readPatientRegistrationNumbers<T extends PatientIdentity>(db: DatabaseLike, patients: readonly T[]) {
  if (!patients.length) return [];
  const row = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'patient-registration'").first<RegistryRow>();
  const registry: Registry | undefined = row ? JSON.parse(row.payload) : undefined;
  return patients.map(patient => {
    const key = patient.id ? `id:${patient.id}` : patientKey(patient);
    const number = registry?.numbers[key];
    return number ? { ...patient, registrationNumber: number } : patient;
  });
}
