import { normalizeAppointmentWorkflowStatus, normalizeLookupValue } from "./appointment-normalization";
import { isExternalConsultation, isExternalConsultationId, externalConsultationDoctor, externalDoctorMatches } from "./external-consultations";
import { isReceiptCents, type ReceiptsLedger } from "./receipts-ledger";

export const dailyInvoiceIssuers = [
  { id: "clinic", label: "Clínica Vivaclin Saúde" },
  { id: "danielle", label: "Dra. Danielle Lima da Costa — consultas externas" },
  { id: "juliana", label: "Dra. Juliana Coimbra Mendonça — consultas externas" },
] as const;
export type DailyInvoiceIssuer = typeof dailyInvoiceIssuers[number]["id"];
export const isDailyInvoiceIssuer = (value: unknown): value is DailyInvoiceIssuer =>
  dailyInvoiceIssuers.some(item => item.id === value);

type Patient = {
  id?: unknown; name: string; cpf?: unknown; street?: unknown; number?: unknown; complement?: unknown;
  neighborhood?: unknown; city?: unknown; state?: unknown; zipCode?: unknown;
};
type Appointment = {
  date: string; time: string; patient: string; detail: string; status: string; plan?: unknown; price?: unknown;
  patientId?: unknown; patientCpf?: unknown; professionalId?: unknown; responsibleDoctor?: unknown;
  externalFiscalId?: unknown; externalReceipt?: { amountCents?: unknown };
};
type Professional = Parameters<typeof externalConsultationDoctor>[0][number];
type FiscalRecord = { id: string; doctorId: string; amountCents: number };
export type DailyInvoiceRow = { name: string; cpf: string; address: string; valueCents: number | null; review: string };
export type DailyInvoiceReportData = {
  date: string; issuer: DailyInvoiceIssuer; rows: DailyInvoiceRow[];
  totalCents: number; reviewCount: number; withoutAmount: number; unassignedExternal: number;
};
const clean = (value: unknown) => {
  const text = typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
  return ["nao informado", "nao informada", "nao possui", "nao cadastrado", "-", "n/a"].includes(normalizeLookupValue(text)) ? "" : text;
};
const digits = (value: unknown) => /^[\d.\s-]+$/.test(clean(value)) ? clean(value).replace(/\D/g, "") : "";
const cpfValid = (cpf: string) => {
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const digit = (length: number) => (cpf.slice(0, length).split("").reduce((sum, char, index) => sum + Number(char) * (length + 1 - index), 0) * 10 % 11) % 10;
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10]);
};
const formatCpf = (cpf: string) => cpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
const formatCep = (cep: string) => cep.replace(/^(\d{5})(\d{3})$/, "$1-$2");

function patientIdentity(appointment: Appointment, patients: readonly Patient[]) {
  const id = clean(appointment.patientId);
  const cpf = digits(appointment.patientCpf);
  const name = normalizeLookupValue(appointment.patient);
  const matchingName = (person: Patient) => Boolean(name) && normalizeLookupValue(person.name) === name;
  const candidates = id ? patients.filter(person => clean(person.id) === id)
    : cpf ? patients.filter(person => digits(person.cpf) === cpf) : patients.filter(matchingName);
  if (candidates.length !== 1 || (cpf && digits(candidates[0].cpf) !== cpf) ||
      (!id && !matchingName(candidates[0]))) return { review: "Vínculo do paciente a conferir" };
  // An old visit without an identifier needs manual confirmation, even if the name is unique.
  return !id && !cpf ? { review: "Vínculo por nome a conferir" } : { patient: candidates[0], review: "" };
}

function clinicValue(price: unknown) {
  if (typeof price !== "number" && (typeof price !== "string" || !/^\d+(?:\.\d+)?$/.test(price))) return null;
  const cents = Math.round(Number(price) * 100);
  return isReceiptCents(cents) ? cents : null;
}

function externalSource(appointment: Appointment, professionals: readonly Professional[], ledger: ReceiptsLedger, fiscal: readonly FiscalRecord[]) {
  const id = isExternalConsultationId(appointment.externalFiscalId) ? appointment.externalFiscalId : "";
  const entries = id ? ledger.entries.filter(entry => entry.account.key === "external:" + id) : [];
  const records = id ? fiscal.filter(record => record.id === id) : [];
  // The registered fiscal account is authoritative, even if a professional has since been inactivated.
  const ownership = [...entries.map(entry => entry.account.owner === "Médica" ? entry.account.doctorId : undefined), ...records.map(record => record.doctorId)];
  if (ownership.length) {
    const owner = ownership[0];
    if ((owner !== "danielle" && owner !== "juliana") || ownership.some(value => value !== owner)) return {};
    if (entries.length) {
      const amount = entries[0].account.originalCents;
      return { owner, cents: isReceiptCents(amount, 1) && entries.every(entry => entry.account.originalCents === amount) ? amount : null };
    }
    const amount = records[0].amountCents;
    return { owner, cents: isReceiptCents(amount, 1) && records.every(record => record.amountCents === amount) ? amount : null };
  }
  const name = clean(appointment.responsibleDoctor) || appointment.detail.split("•").at(-1)?.trim() || "";
  const matching = professionals.filter(record => record.active && normalizeLookupValue(record.name) === normalizeLookupValue(name) &&
    (appointment.responsibleDoctor || appointment.professionalId == null || String(record.id) === String(appointment.professionalId)));
  const professional = matching.length === 1 ? matching[0] : undefined;
  const doctor = professional && externalConsultationDoctor(professionals, { name, email: professional.email || "" });
  if (!doctor || !externalDoctorMatches(doctor, name, professionals)) return {};
  const amount = appointment.externalReceipt?.amountCents;
  return { owner: doctor.id, cents: isReceiptCents(amount, 1) ? amount : null };
}

export function buildDailyInvoiceReport(date: string, issuer: DailyInvoiceIssuer, appointments: readonly Appointment[],
  patients: readonly Patient[], professionals: readonly Professional[], ledger: ReceiptsLedger, fiscal: readonly FiscalRecord[]): DailyInvoiceReportData {
  const rows: DailyInvoiceRow[] = [];
  let unassignedExternal = 0;
  const daily = appointments.filter(item => item.date === date && normalizeAppointmentWorkflowStatus(item.status) === "Finalizada")
    .sort((a, b) => a.time.localeCompare(b.time) || a.patient.localeCompare(b.patient, "pt-BR"));
  for (const visit of daily) {
    const external = isExternalConsultation(visit);
    let valueCents: number | null;
    if (external) {
      if (issuer === "clinic") continue;
      const source = externalSource(visit, professionals, ledger, fiscal);
      if (!source.owner) { unassignedExternal++; continue; }
      if (source.owner !== issuer) continue;
      valueCents = source.cents ?? null;
    } else {
      if (issuer !== "clinic") continue;
      valueCents = clinicValue(visit.price);
    }
    const identity = patientIdentity(visit, patients);
    const person = identity.patient;
    const cpf = digits(person?.cpf);
    const zip = digits(person?.zipCode);
    const street = clean(person?.street), number = clean(person?.number), neighborhood = clean(person?.neighborhood);
    const city = clean(person?.city), state = clean(person?.state);
    const cep = zip.length === 8 ? formatCep(zip) : "";
    const address = [[street, number].filter(Boolean).join(", "), clean(person?.complement), neighborhood,
      [city, state].filter(Boolean).join("/"), cep && "CEP " + cep].filter(Boolean).join(" — ");
    const notes = [identity.review,
      !cpfValid(cpf) && "CPF a conferir",
      !(street && number && neighborhood && city && /^[A-Z]{2}$/i.test(state) && cep) && "Endereço/CEP incompleto",
      valueCents === null ? "Valor não registrado/a conferir" : valueCents === 0 ? "Sem cobrança" : "",
    ].filter(Boolean);
    rows.push({ name: clean(person?.name) || visit.patient, cpf: cpf.length === 11 ? formatCpf(cpf) : "", address,
      valueCents, review: notes.join("; ") || "Dados completos" });
  }
  return { date, issuer, rows, totalCents: rows.reduce((sum, row) => sum + (row.valueCents ?? 0), 0),
    reviewCount: rows.filter(row => !["Dados completos", "Sem cobrança"].includes(row.review)).length,
    withoutAmount: rows.filter(row => row.valueCents === null).length, unassignedExternal };
}

export const dailyInvoiceHeaders = ["Nome do paciente", "CPF", "Endereço completo com CEP", "Valor da consulta (R$)", "Conferência"];
export const dailyInvoiceWorkbookRows = (report: DailyInvoiceReportData) =>
  report.rows.map(row => [row.name, row.cpf, row.address, row.valueCents === null ? null : row.valueCents / 100, row.review]);
