import { normalizeAppointmentForDisplay, normalizeLookupValue } from "./appointment-normalization";
import { isPricingDate } from "./consultation-price-validity";
import { medicalRecordHasContent, normalizeMedicalRecordValue } from "./medical-record-rich-text";
import { legacyMedicalRecordStorageKey, medicalRecordStorageKey, readMedicalRecordEntry } from "./medical-record-storage";

export type RestorePeriod = { from: string; through: string };
type Data = Record<string, unknown>;
const record = (value: unknown): value is Data => Boolean(value && typeof value === "object" && !Array.isArray(value));
const records = (value: unknown) => Array.isArray(value) ? value.filter(record) : [];
const valueMap = (value: unknown) => record(value) ? value : {};
const string = (value: unknown) => typeof value === "string" ? value : "";
const consultation = (item: Data) => ({
  id: typeof item.id === "number" && Number.isSafeInteger(item.id) && item.id > 0 ? item.id : undefined,
  patientId: string(item.patientId),
  patient: string(item.patient).trim(),
  date: string(item.date),
  time: string(item.time).slice(0, 5),
  detail: string(item.detail).trim(),
});
type Consultation = ReturnType<typeof consultation>;
const identity = (item: Consultation) => JSON.stringify([item.date, item.time, normalizeLookupValue(item.patient), normalizeLookupValue(item.detail)]);
const slot = (item: Consultation) => JSON.stringify([item.date, item.time, normalizeLookupValue(item.detail.split("•").at(-1))]);
const evolutionKey = (item: Data) => JSON.stringify([item.timestamp, normalizeLookupValue(item.professionalName), item.registration, item.specialty]);

export function buildBackupRestorePlan(
  backup: Data, current: Data, patients: readonly Data[], structuredAppointments: readonly Data[], period: RestorePeriod,
) {
  if (!isPricingDate(period.from) || !isPricingDate(period.through) || period.from > period.through) throw new Error("BACKUP_PERIOD_INVALID");
  const candidates = records(backup.appointments);
  const existing = [...records(current.appointments), ...structuredAppointments].map(consultation);
  const appointments = [...records(current.appointments)];
  const notes = { ...valueMap(current.savedMedicalNotes) };
  const evolutions = { ...valueMap(current.medicalEvolutions) };
  const backupNotes = valueMap(backup.savedMedicalNotes);
  const backupEvolutions = valueMap(backup.medicalEvolutions);
  const summary = { appointments: 0, notes: 0, evolutions: 0, skipped: 0, unmatchedClinicalReferences: 0 };
  const seen = new Set<string>();

  const restoreClinicalEntries = (target: Consultation, sourceNoteValue: unknown, sourceEvolutions: unknown) => {
    const targetKey = medicalRecordStorageKey(target);
    const sourceNote = sourceNoteValue;
    if (!medicalRecordHasContent(string(readMedicalRecordEntry(notes, target))) && typeof sourceNote === "string") {
      const clean = normalizeMedicalRecordValue(sourceNote);
      if (medicalRecordHasContent(clean)) {
        notes[targetKey] = clean;
        summary.notes += 1;
      }
    }
    const previous = records(readMedicalRecordEntry(evolutions, target));
    const known = new Set(previous.map(evolutionKey));
    const additions = records(sourceEvolutions).flatMap(item => {
      const id = evolutionKey(item);
      const text = normalizeMedicalRecordValue(string(item.text));
      if (!item.timestamp || !item.professionalName || known.has(id) || !medicalRecordHasContent(text)) return [];
      known.add(id);
      return [{
        text, timestamp: string(item.timestamp), professionalName: string(item.professionalName),
        registration: string(item.registration), council: string(item.council), specialty: string(item.specialty),
        lastEditedAt: string(item.lastEditedAt), lastEditedBy: string(item.lastEditedBy),
        lastEditedProfessionalName: string(item.lastEditedProfessionalName),
      }];
    });
    if (additions.length) {
      evolutions[targetKey] = [...previous, ...additions];
      summary.evolutions += additions.length;
    }
  };

  for (const raw of candidates) {
    const original = consultation(raw);
    if (original.date < period.from || original.date > period.through) continue;
    const key = identity(original);
    if (seen.has(key)) continue;
    seen.add(key);
    const eligiblePatients = patients.filter(patient => original.patientId
      ? patient.id === original.patientId
      : normalizeLookupValue(patient.name) === normalizeLookupValue(original.patient));
    if (eligiblePatients.length !== 1 || !isPricingDate(original.date) ||
        !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(original.time) || !original.patient || !original.detail.includes("•")) {
      summary.skipped += 1;
      continue;
    }
    const matching = existing.filter(item => identity(item) === key);
    const distinctIds = new Set(matching.flatMap(item => item.id === undefined ? [] : [item.id]));
    const sameId = original.id === undefined ? undefined : existing.find(item => item.id === original.id);
    if (distinctIds.size > 1 || (sameId && identity(sameId) !== key) ||
        matching.some(item => item.patientId && item.patientId !== eligiblePatients[0].id)) {
      summary.skipped += 1;
      continue;
    }
    let target = matching.find(item => item.id !== undefined) ?? matching[0];
    if (!target) {
      if (existing.some(item => slot(item) === slot(original))) {
        summary.skipped += 1;
        continue;
      }
      const normalized = normalizeAppointmentForDisplay(raw);
      target = { ...original, id: undefined, patientId: string(eligiblePatients[0].id) };
      appointments.push({
        ...target, initials: normalized.initials, plan: normalized.plan,
        consultationType: normalized.consultationType, modality: normalized.modality,
        price: normalized.price, paid: normalized.paid, status: normalized.status, tone: normalized.tone,
        paymentMethod: string(raw.paymentMethod),
      });
      existing.push(target);
      summary.appointments += 1;
    }

    restoreClinicalEntries(target, readMedicalRecordEntry(backupNotes, original), readMedicalRecordEntry(backupEvolutions, original));
  }

  const legacyReference = (item: Consultation) => normalizeLookupValue(legacyMedicalRecordStorageKey(item));
  const represented = new Set(candidates.map(item => legacyReference(consultation(item))));
  const currentByReference = new Map<string, Consultation[]>();
  for (const item of existing) {
    if (item.date < period.from || item.date > period.through) continue;
    const key = legacyReference(item);
    const matches = currentByReference.get(key) || [];
    matches.push(item);
    currentByReference.set(key, matches);
  }
  for (const key of new Set([...Object.keys(backupNotes), ...Object.keys(backupEvolutions)])) {
    const date = key.slice(0, 10);
    const normalized = normalizeLookupValue(key);
    if (!/^\d{4}-\d{2}-\d{2}-\d{2}:\d{2}-/.test(key) || date < period.from || date > period.through || represented.has(normalized)) continue;
    const matches = currentByReference.get(normalized) || [];
    const unique = new Map(matches.map(item => [JSON.stringify([item.id, item.patientId, identity(item)]), item]));
    const choices = [...unique.values()];
    const withId = choices.filter(item => item.id !== undefined);
    const target = choices.length === 1 ? choices[0] : withId.length === 1 &&
      choices.every(item => identity(item) === identity(withId[0]) && (!item.patientId || !withId[0].patientId || item.patientId === withId[0].patientId)) ? withId[0] : undefined;
    const namedPatients = target ? patients.filter(patient => normalizeLookupValue(patient.name) === normalizeLookupValue(target.patient)) : [];
    if (!target || namedPatients.length !== 1 || (target.patientId && target.patientId !== namedPatients[0].id) || !target.detail.includes("•")) {
      summary.unmatchedClinicalReferences += 1;
      continue;
    }
    restoreClinicalEntries(target, backupNotes[key], backupEvolutions[key]);
  }

  return { summary, appointments, savedMedicalNotes: notes, medicalEvolutions: evolutions };
}
