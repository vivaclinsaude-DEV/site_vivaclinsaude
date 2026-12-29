export type SearchablePatient = {
  name: string;
  phone: string;
  cpf: string;
  rg?: string;
  passport?: string;
  email?: string;
};

const normalizeSearchValue = (value: string) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .trim()
  .replace(/\s+/g, " ")
  .toLocaleLowerCase("pt-BR");

export function patientMatchesSearch(patient: SearchablePatient, search: string) {
  const terms = normalizeSearchValue(search).split(" ").filter(Boolean);
  if (!terms.length) return true;

  const searchableValues = [
    patient.name,
    patient.phone,
    patient.cpf,
    patient.rg || "",
    patient.passport || "",
    patient.email || "",
  ].map(normalizeSearchValue);

  return terms.every(term => searchableValues.some(value => value.includes(term)));
}

type DirectoryPatient = SearchablePatient & { id?: string; birthDate?: string };

export function patientDirectoryKey(patient: DirectoryPatient) {
  const cpf = (patient.cpf || "").replace(/\D/g, "");
  const name = normalizeSearchValue(patient.name);
  if (cpf.length === 11 && !/^(\d)\1{10}$/.test(cpf)) return "cpf:" + JSON.stringify([cpf, name]);
  if (patient.id) return "id:" + patient.id;
  return "legacy:" + JSON.stringify([name, patient.birthDate || "", patient.phone || "", patient.rg || "", patient.passport || "", patient.email || ""]);
}

export function uniqueDirectoryPatients<T extends DirectoryPatient>(patients: readonly T[]) {
  const keys = new Set<string>();
  const ids = new Set<string>();
  return patients.filter(patient => {
    const key = patientDirectoryKey(patient);
    if (keys.has(key) || (patient.id && ids.has(patient.id))) return false;
    keys.add(key);
    if (patient.id) ids.add(patient.id);
    return true;
  });
}

export function searchPatientDirectory<T extends DirectoryPatient>(patients: readonly T[], query: string) {
  const search = normalizeSearchValue(query);
  if (!search) return uniqueDirectoryPatients(patients);
  const exactNames = patients.filter(patient => normalizeSearchValue(patient.name) === search);
  if (exactNames.length) return uniqueDirectoryPatients(exactNames);

  const numeric = /^[\d\s().+\/-]+$/.test(search) ? search.replace(/\D/g, "") : "";
  if (numeric) {
    const numericFields = (patient: T) => [patient.cpf, patient.phone, patient.rg]
      .filter(Boolean).map(value => (value || "").replace(/\D/g, ""));
    const exactIds = patients.filter(patient => numericFields(patient).includes(numeric));
    return uniqueDirectoryPatients(exactIds.length ? exactIds : patients.filter(patient => numericFields(patient).some(value => value.includes(numeric))));
  }
  const tokens = search.split(" ");
  return uniqueDirectoryPatients(patients.filter(patient => {
    const words = normalizeSearchValue(patient.name).split(" ");
    const matchName = words.some((_, start) => tokens.every((token, offset) => words[start + offset]?.startsWith(token)));
    return matchName || [patient.rg, patient.passport, patient.email]
      .some(value => value && normalizeSearchValue(value).includes(search));
  }));
}
