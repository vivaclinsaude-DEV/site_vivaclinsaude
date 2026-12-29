type SearchPatient = {
  name: string;
  phone: string;
  cpf: string;
  rg?: string;
  passport?: string;
};

const normalizeSearchValue = (value: string) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .trim()
  .replace(/\s+/g, " ")
  .toLocaleLowerCase("pt-BR");

const patientMatches = (patient: SearchPatient, search: string) => {
  const terms = normalizeSearchValue(search).split(" ").filter(Boolean);
  const values = [patient.name, patient.phone, patient.cpf, patient.rg || "", patient.passport || ""]
    .map(normalizeSearchValue);
  return terms.every(term => values.some(value => value.includes(term)));
};

type SearchAppointment = {
  patient: string;
  detail: string;
  plan: string;
  consultationType: string;
  modality: string;
  status: string;
  date: string;
  time: string;
};

export function appointmentMatchesGlobalSearch(
  appointment: SearchAppointment,
  patient: SearchPatient | undefined,
  search: string,
) {
  const terms = normalizeSearchValue(search).split(" ").filter(Boolean);
  if (!terms.length) return true;
  if (patient && patientMatches(patient, search)) return true;

  const values = [
    appointment.patient,
    appointment.detail,
    appointment.plan,
    appointment.consultationType,
    appointment.modality,
    appointment.status,
    appointment.date,
    appointment.time,
  ].map(normalizeSearchValue);

  return terms.every(term => values.some(value => value.includes(term)));
}
