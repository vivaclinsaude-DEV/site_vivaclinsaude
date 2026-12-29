import { normalizeAppointmentWorkflowStatus, normalizeLookupValue } from "./appointment-normalization";
import { isPricingDate } from "./consultation-price-validity";
import { patientDirectoryKey, type SearchablePatient } from "./patient-search";

type Patient = SearchablePatient & { id?: string; birthDate?: string };
type Visit = { patientId?: string; patient: string; date: string; time: string; detail: string; status: string };
const pendingStatuses = new Set(["Agendada", "Aguardando Chegar", "Aguardando Atendimento", "Em atendimento"]);

export function patientsDueForRecall<P extends Patient, V extends Visit>(patients: readonly P[], visits: readonly V[], today: string) {
  const directory = new Map<string, P>();
  const byId = new Map<string, string>();
  const byName = new Map<string, Set<string>>();
  for (const patient of patients) {
    const key = patientDirectoryKey(patient);
    const existing = directory.get(key);
    if (!existing || (!existing.phone && patient.phone) || (!existing.email && patient.email && Boolean(existing.phone) === Boolean(patient.phone))) {
      directory.set(key, patient);
    }
    if (patient.id) byId.set(patient.id, key);
    const name = normalizeLookupValue(patient.name);
    const keys = byName.get(name) ?? new Set<string>();
    keys.add(key);
    byName.set(name, keys);
  }

  const lastVisits = new Map<string, V>();
  const alreadyScheduled = new Set<string>();
  for (const visit of visits) {
    if (!isPricingDate(visit.date)) continue;
    const nameMatches = byName.get(normalizeLookupValue(visit.patient));
    const key = visit.patientId ? byId.get(visit.patientId) : nameMatches?.size === 1 ? nameMatches.values().next().value : undefined;
    const status = normalizeAppointmentWorkflowStatus(visit.status);
    if (!key) {
      // An unresolved recent visit can belong to either of two homonyms.
      if (!visit.patientId && nameMatches && ((visit.date >= today && pendingStatuses.has(status)) ||
          (status === "Finalizada" && visit.date <= today && (Date.parse(today) - Date.parse(visit.date)) / 86_400_000 <= 60))) {
        for (const candidate of nameMatches) alreadyScheduled.add(candidate);
      }
      continue;
    }
    if (visit.date >= today && pendingStatuses.has(status)) alreadyScheduled.add(key);
    if (status !== "Finalizada" || visit.date > today) continue;
    const previous = lastVisits.get(key);
    if (!previous || visit.date > previous.date || (visit.date === previous.date && visit.time > previous.time)) {
      lastVisits.set(key, visit);
    }
  }

  return [...lastVisits].flatMap(([key, visit]) => {
    const days = (Date.parse(today) - Date.parse(visit.date)) / 86_400_000;
    const patient = directory.get(key);
    return patient && days > 60 && !alreadyScheduled.has(key) ? [{ key, patient, visit, days }] : [];
  }).sort((a, b) => b.days - a.days || a.patient.name.localeCompare(b.patient.name, "pt-BR"));
}
