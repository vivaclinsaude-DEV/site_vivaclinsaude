import { normalizePersonName, professionalNameMatches, registeredProfessionalName, type ProfessionalAccessRecord } from "./professional-access";

export type MedicalProductionPeriodMode = "Dia" | "Mês" | "Ano" | "Período";

export type MedicalProductionSource = {
  date: string;
  time: string;
  patient: string;
  patientCpf?: string;
  patientRecord?: string;
  professional: string;
  specialty: string;
  plan: string;
  consultationType: string;
  modality: string;
  price: number;
  paid: boolean;
  paymentMethod?: string;
};

export type MedicalProductionFilters = {
  mode: MedicalProductionPeriodMode;
  day: string;
  month: string;
  year: string;
  startDate: string;
  endDate: string;
  professional?: string;
  plan?: string;
};

export function medicalProductionRegistry<T extends ProfessionalAccessRecord & { id?: number }>(professionals: readonly T[]) {
  const ordered = professionals.filter(professional => professional.isDoctor && professional.name.trim()).sort((left, right) =>
    Number(right.active !== false) - Number(left.active !== false) ||
    normalizePersonName(right.name).length - normalizePersonName(left.name).length,
  );
  const names: string[] = [];
  const byName = new Map<string, T>();
  const aliases = new Map<string, string>();
  const byId = new Map<number, string>();
  const crm = (professional: T) => professional.registration?.replace(/\D/g, "") || "";
  for (const professional of ordered) {
    const normalized = normalizePersonName(professional.name);
    const matches = [...byName.values()].filter(candidate => {
      const sameCrm = crm(candidate) && crm(candidate) === crm(professional) &&
        candidate.council?.trim().toUpperCase() === professional.council?.trim().toUpperCase();
      return sameCrm || professionalNameMatches(candidate.name, professional.name) &&
        (!crm(candidate) || !crm(professional) || crm(candidate) === crm(professional));
    });
    const exact = byName.get(normalized);
    const canonical = exact ?? (matches.length === 1 ? matches[0] : undefined);
    const name = canonical?.name ?? professional.name;
    aliases.set(normalized, name);
    if (professional.id != null) byId.set(professional.id, name);
    if (!canonical) {
      byName.set(normalized, professional);
      names.push(name);
    }
  }
  return {
    professionals: [...byName.values()].sort((left, right) => left.name.localeCompare(right.name, "pt-BR")),
    resolve({ name, id, corrected }: { name: string; id?: number; corrected?: boolean }) {
      const linked = !corrected && id != null ? byId.get(id) : undefined;
      const normalized = normalizePersonName(name);
      const named = aliases.get(normalized) ?? registeredProfessionalName(name, names);
      // An explicit correction or a different registered name has precedence over an older relation.
      return named ?? (linked && (!normalized || normalized === "profissional nao informado" || professionalNameMatches(linked, name)) ? linked : undefined);
    },
  };
}

export function medicalProductionDateRange(filters: MedicalProductionFilters) {
  if (filters.mode === "Dia") return { startDate: filters.day, endDate: filters.day };
  if (filters.mode === "Mês") {
    const [year, month] = filters.month.split("-").map(Number);
    const lastDay = new Date(year, month, 0).getDate();
    return { startDate: `${filters.month}-01`, endDate: `${filters.month}-${String(lastDay).padStart(2, "0")}` };
  }
  if (filters.mode === "Ano") return { startDate: `${filters.year}-01-01`, endDate: `${filters.year}-12-31` };
  return { startDate: filters.startDate, endDate: filters.endDate };
}

export function filterMedicalProduction<T extends MedicalProductionSource>(rows: T[], filters: MedicalProductionFilters) {
  const { startDate, endDate } = medicalProductionDateRange(filters);
  return rows
    .filter(row => (!startDate || row.date >= startDate) && (!endDate || row.date <= endDate))
    .filter(row => !filters.professional || row.professional === filters.professional)
    .filter(row => !filters.plan || row.plan === filters.plan)
    .sort((left, right) => `${left.date}T${left.time}`.localeCompare(`${right.date}T${right.time}`));
}

export function summarizeMedicalProduction(rows: MedicalProductionSource[]) {
  return rows.reduce((summary, row) => ({
    consultations: summary.consultations + 1,
    gross: summary.gross + row.price,
    received: summary.received + (row.paid ? row.price : 0),
    pending: summary.pending + (row.paid ? 0 : row.price),
  }), { consultations: 0, gross: 0, received: 0, pending: 0 });
}

const csvCell = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;

export function medicalProductionCsv(rows: MedicalProductionSource[]) {
  const header = ["Data", "Horário", "Médico", "Especialidade", "Registro", "Paciente", "CPF", "Atendimento", "Convênio", "Tipo", "Modalidade", "Valor", "Situação financeira", "Forma de pagamento"];
  const lines = rows.map(row => [
    row.date.split("-").reverse().join("/"), row.time, row.professional, row.specialty, row.patientRecord || "", row.patient,
    row.patientCpf || "Não informado", row.plan === "Particular" ? "Particular" : "Convênio", row.plan,
    row.consultationType, row.modality, row.price.toFixed(2).replace(".", ","), row.paid ? "Pago" : "Pendente",
    row.paymentMethod || "Não informado",
  ]);
  return [header, ...lines].map(line => line.map(csvCell).join(";")).join("\r\n");
}
