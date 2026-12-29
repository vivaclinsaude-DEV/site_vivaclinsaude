import { patientDirectoryKey } from "./patient-search";
import { professionalNameMatches } from "./professional-access";
import { normalizeLookupValue } from "./appointment-normalization";
import { isPricingDate } from "./consultation-price-validity";
import { medicalRecordHasContent, medicalRecordPlainText, normalizeMedicalRecordValue } from "./medical-record-rich-text";
import { legacyMedicalRecordStorageKey, medicalRecordStorageKey, readMedicalRecordEntry, type MedicalRecordAppointmentIdentity } from "./medical-record-storage";

type State = Record<string, unknown>;
type Appointment = MedicalRecordAppointmentIdentity & { patientId?: string; status?: string };
type Patient = { id?: string; name: string; cpf?: string };

const dictionary = (value: unknown): State =>
  value && typeof value === "object" && !Array.isArray(value) ? value as State : {};
const note = (value: unknown) => typeof value === "string" ? normalizeMedicalRecordValue(value) : "";
const entries = (value: unknown): State[] => Array.isArray(value) ? value.filter(item => item && typeof item === "object" && !Array.isArray(item)) : [];

export function findClinicalReferences(source: State, query: string) {
  const terms = normalizeLookupValue(query).split(" ").filter(Boolean);
  if (!terms.length || terms.join("").length < 3) return { references: [], count: 0 };
  const notes = dictionary(source.savedMedicalNotes);
  const evolutions = dictionary(source.medicalEvolutions);
  const matches = [...new Set([...Object.keys(notes), ...Object.keys(evolutions)])].flatMap(key => {
    const reference = key.trim().replace(/[‐‑‒–—−]/g, "-").replace(/\s*-\s*/g, "-");
    const match = /^(\d{4}-\d{2}-\d{2})-((?:[01]\d|2[0-3]):[0-5]\d)-(.+)$/.exec(reference);
    if (!match || !isPricingDate(match[1]) || !terms.every(term => normalizeLookupValue(match[3]).includes(term))) return [];
    return [{ reference: key, date: match[1], time: match[2] }];
  }).sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  return { references: matches.slice(0, 100), count: matches.length };
}

export function listClinicalRelink(current: State, source: State, appointments: Appointment[], patient: Patient, patients: Patient[]) {
  const normalizedReference = (value: string) => normalizeLookupValue(value).replace(/[‐‑‒–—−]/g, "-").replace(/\s*-\s*/g, "-");
  const name = normalizedReference(patient.name);
  const directoryKey = (item: Patient) => patientDirectoryKey({ ...item, cpf: item.cpf || "", phone: "" });
  const patientKey = directoryKey(patient);
  const isSelected = (item: Patient) => item === patient || Boolean(item.id && item.id === patient.id) ||
    (patientKey.startsWith("cpf:") && directoryKey(item) === patientKey);
  const selectedIds = new Set(patients.filter(isSelected).map(item => item.id).filter(Boolean));
  const sameName = patients.filter(item => normalizedReference(item.name) === name);
  const uniqueName = sameName.length > 0 && sameName.every(isSelected);
  const diagnostics = { referencesFound: 0, ambiguous: 0, alreadyLinked: 0 };
  const appointmentsByLegacyKey = new Map<string, Appointment[]>();
  for (const appointment of appointments) {
    const key = legacyMedicalRecordStorageKey(appointment);
    const matching = appointmentsByLegacyKey.get(key) || [];
    matching.push(appointment);
    appointmentsByLegacyKey.set(key, matching);
  }
  const mapping = dictionary(current.relinkedEvolutionSources);
  const notes = dictionary(source.savedMedicalNotes);
  const evolutions = dictionary(source.medicalEvolutions);
  const clinicalEntries = [...new Set([...Object.keys(notes), ...Object.keys(evolutions)])].flatMap(key => {
    const normalized = normalizedReference(key);
    const match = /^(\d{4}-\d{2}-\d{2})-((?:[01]\d|2[0-3]):[0-5]\d)-(.+)$/.exec(normalized);
    if (!match || !isPricingDate(match[1]) || !match[3].startsWith(name + "-")) return [];
    diagnostics.referencesFound += 1;
    const exactAppointments = appointmentsByLegacyKey.get(key) || [];
    const exact = exactAppointments.length === 1 ? exactAppointments[0] : undefined;
    const visibleInRecord = source === current && exact &&
      (!medicalRecordHasContent(note(notes[key])) || readMedicalRecordEntry(notes, exact) === notes[key]) &&
      (!entries(evolutions[key]).length || readMedicalRecordEntry(evolutions, exact) === evolutions[key]);
    if (visibleInRecord || Object.hasOwn(mapping, key)) {
      diagnostics.alreadyLinked += 1;
      return [];
    }
    const matchedNames = patients.filter(item => match[3].startsWith(normalizedReference(item.name) + "-"));
    const original = key.trim().match(/^\d{4}-\d{2}-\d{2}[‐‑‒–—−-]\s*\d{2}:\d{2}\s*[‐‑‒–—−-]\s*(.+)$/)?.[1] || match[3];
    const separator = [...original.matchAll(/[‐‑‒–—−-]/g)].find(item => normalizedReference(original.slice(0, item.index)) === name)?.index;
    const professional = separator === undefined ? match[3].slice(name.length + 1) : original.slice(separator + 1).trim();
    if (matchedNames.some(item => !isSelected(item))) {
      // Homonyms can only be separated by a unique original visit with an explicit patient ID.
      const evidence = appointments.filter(item => item.date === match[1] && item.time === match[2] &&
        normalizedReference(item.patient) === name && professionalNameMatches(item.detail.split("•").at(-1)?.trim() || "", professional));
      if (matchedNames.some(item => normalizedReference(item.name) !== name) ||
          evidence.length !== 1 || !evidence[0].patientId || !selectedIds.has(evidence[0].patientId)) {
        diagnostics.ambiguous += 1;
        return [];
      }
    }
    const count = entries(evolutions[key]).filter(item => medicalRecordHasContent(note(item.text))).length +
      Number(medicalRecordHasContent(note(notes[key])));
    return count ? [{ key, date: match[1], time: match[2], professional, count, excerpt: medicalRecordPlainText(note(notes[key]) || note(entries(evolutions[key])[0]?.text)).slice(0, 500) }] : [];
  }).sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));

  const targets = appointments.filter(item => item.patientId
    ? selectedIds.has(item.patientId)
    : uniqueName && normalizedReference(item.patient) === name);
  const targetKeys = targets.map(medicalRecordStorageKey);
  return {
    clinicalEntries,
    diagnostics,
    consultations: targets.filter(item => targetKeys.filter(key => key === medicalRecordStorageKey(item)).length === 1)
      .map(item => ({ key: medicalRecordStorageKey(item), date: item.date, time: item.time, detail: item.detail, status: item.status })),
  };
}

export function readFullClinicalSource(source: State, key: string) {
  const primary = note(dictionary(source.savedMedicalNotes)[key]);
  const additional = entries(dictionary(source.medicalEvolutions)[key]).map(item => note(item.text));
  return [primary, ...additional].filter(medicalRecordHasContent).map(medicalRecordPlainText);
}

export async function clinicalRelinkVersion(
  patientKey: string, source: State, result: ReturnType<typeof listClinicalRelink>,
) {
  const notes = dictionary(source.savedMedicalNotes);
  const evolutions = dictionary(source.medicalEvolutions);
  const clinicalEntries = result.clinicalEntries.map(({ key }) =>
    [key, notes[key], evolutions[key]]).sort(([a], [b]) => String(a).localeCompare(String(b)));
  const consultations = [...result.consultations].sort((a, b) => a.key.localeCompare(b.key));
  const data = JSON.stringify([patientKey, clinicalEntries, consultations]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export function linkClinicalSource(current: State, source: State, sourceKey: string, target: Appointment, actor: string, when: string) {
  const targetKey = medicalRecordStorageKey(target);
  const notes = { ...dictionary(current.savedMedicalNotes) };
  const evolutions = { ...dictionary(current.medicalEvolutions) };
  const oldNote = note(dictionary(source.savedMedicalNotes)[sourceKey]);
  const targetNote = note(readMedicalRecordEntry(notes, target));
  const originalEntries = entries(dictionary(source.medicalEvolutions)[sourceKey]);
  if (medicalRecordHasContent(oldNote) && medicalRecordHasContent(targetNote) && targetNote !== oldNote) {
    throw new Error("CLINICAL_RELINK_NOTE_CONFLICT");
  }
  if (medicalRecordHasContent(oldNote) && !medicalRecordHasContent(targetNote)) notes[targetKey] = oldNote;
  const previous = entries(readMedicalRecordEntry(evolutions, target));
  const known = new Set(previous.map(item => JSON.stringify([note(item.text), item.timestamp, item.professionalName])));
  const added = originalEntries.flatMap(item => {
    const text = note(item.text);
    const identity = JSON.stringify([text, item.timestamp, item.professionalName]);
    if (!medicalRecordHasContent(text) || known.has(identity)) return [];
    known.add(identity);
    return [{ ...item, text }];
  });
  if (added.length) evolutions[targetKey] = [...previous, ...added];
  const audits = dictionary(current.administrativeAudits);
  return {
    ...current,
    savedMedicalNotes: notes,
    medicalEvolutions: evolutions,
    relinkedEvolutionSources: { ...dictionary(current.relinkedEvolutionSources), [sourceKey]: targetKey },
    administrativeAudits: { ...audits, "Importação de backups": [{
      title: "Evolução vinculada à consulta", detail: `${sourceKey} → ${legacyMedicalRecordStorageKey(target)}`, user: actor, when,
    }, ...(Array.isArray(audits["Importação de backups"]) ? audits["Importação de backups"] : [])] },
  };
}
