import {
  isAppointmentCanceled,
  normalizeAppointmentWorkflowStatus,
  normalizeLookupValue,
} from "./appointment-normalization";

export type MarketingAppointmentSummary = {
  total: number;
  attended: number;
  absent: number;
  canceled: number;
  open: number;
  returns: number;
  consultations: number;
  particular: number;
  insurance: number;
};

export type MarketingSpecialtyRow = MarketingAppointmentSummary & {
  specialty: string;
  attendanceRate: number;
  absenceRate: number;
  cancellationRate: number;
};

export type MarketingAcquisitionStatistics = {
  totalPatients: number;
  informedPatients: number;
  notInformedPatients: number;
  sources: Array<{ label: string; count: number; share: number }>;
  appointmentSummary: MarketingAppointmentSummary;
  specialties: MarketingSpecialtyRow[];
  generatedAt: string;
  period: { startDate: string | null; endDate: string | null };
  sourceFilter: string | null;
};

type ConfigItem = { name?: unknown; active?: unknown };

const emptyAppointmentSummary = (): MarketingAppointmentSummary => ({
  total: 0,
  attended: 0,
  absent: 0,
  canceled: 0,
  open: 0,
  returns: 0,
  consultations: 0,
  particular: 0,
  insurance: 0,
});

const configuredItems = (configItems: Record<string, unknown>, category: string) =>
  (Array.isArray(configItems[category]) ? configItems[category] as ConfigItem[] : [])
    .filter(item => item?.active !== false)
    .map(item => String(item?.name || "").trim())
    .filter(Boolean);

const specialtyLabel = (value: unknown) =>
  (String(value || "").split("•")[0]?.trim() || "Não informada")
    .replace(/\s+—\s+\d+\s*min(?:utos?)?.*$/i, "")
    .trim() || "Não informada";

const addSummary = (summary: MarketingAppointmentSummary, row: MarketingAppointmentSummary) => {
  summary.total += row.total;
  summary.attended += row.attended;
  summary.absent += row.absent;
  summary.canceled += row.canceled;
  summary.open += row.open;
  summary.returns += row.returns;
  summary.consultations += row.consultations;
  summary.particular += row.particular;
  summary.insurance += row.insurance;
  return summary;
};

const validDateKey = (value: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))
  ? String(value)
  : null;

export function normalizeMarketingPeriod(startDate: unknown, endDate: unknown) {
  const start = validDateKey(startDate);
  const end = validDateKey(endDate);
  if (!start || !end || start > end) return { startDate: null, endDate: null };
  return { startDate: start, endDate: end };
}

const dateWithinPeriod = (value: unknown, startDate: string | null, endDate: string | null) => {
  const date = validDateKey(String(value || "").slice(0, 10));
  return Boolean(date && startDate && endDate && date >= startDate && date <= endDate);
};

export function buildMarketingStatistics({
  patients = [],
  appointments = [],
  configItems = {},
  generatedAt = new Date().toISOString(),
  startDate,
  endDate,
  sourceFilter,
}: {
  patients?: Array<Record<string, unknown>>;
  appointments?: Array<Record<string, unknown>>;
  configItems?: Record<string, unknown>;
  generatedAt?: string;
  startDate?: unknown;
  endDate?: unknown;
  sourceFilter?: unknown;
}): MarketingAcquisitionStatistics {
  const period = normalizeMarketingPeriod(startDate, endDate);
  const hasPeriod = Boolean(period.startDate && period.endDate);
  const sourceNames = configuredItems(configItems, "Como conheceu a clínica?");
  const sourceLabels = new Map(sourceNames.map(label => [normalizeLookupValue(label), label]));
  sourceLabels.set(normalizeLookupValue("Não informado"), "Não informado");
  const requestedSource = String(sourceFilter || "").trim();
  const selectedSource = requestedSource
    ? sourceLabels.get(normalizeLookupValue(requestedSource)) || requestedSource
    : null;
  const patientSource = (patient?: Record<string, unknown>) => {
    const recordedSource = String(patient?.acquisitionSource || "").trim()
      || (patient?.googleAdOrigin === "Sim" ? "Google" : "Não informado");
    return sourceLabels.get(normalizeLookupValue(recordedSource)) || recordedSource;
  };
  const sourceMatches = (source: string) => !selectedSource
    || normalizeLookupValue(source) === normalizeLookupValue(selectedSource);
  const basePeriodAppointments = hasPeriod
    ? appointments.filter(appointment => dateWithinPeriod(appointment.date, period.startDate, period.endDate))
    : appointments;
  const periodPatientNames = new Set(basePeriodAppointments.map(appointment => normalizeLookupValue(appointment.patient)).filter(Boolean));
  const basePeriodPatients = hasPeriod
    ? patients.filter(patient => {
      const registrationDate = patient.createdAt || patient.registeredAt || patient.registrationDate;
      return dateWithinPeriod(registrationDate, period.startDate, period.endDate)
        || periodPatientNames.has(normalizeLookupValue(patient.name));
    })
    : patients;
  const periodPatients = selectedSource
    ? basePeriodPatients.filter(patient => sourceMatches(patientSource(patient)))
    : basePeriodPatients;
  const patientsById = new Map<string, Record<string, unknown>>(patients
    .filter(patient => patient.id !== undefined && patient.id !== null)
    .map(patient => [String(patient.id), patient] as const));
  const patientsByName = new Map<string, Record<string, unknown>>(patients
    .map(patient => [normalizeLookupValue(patient.name), patient] as const)
    .filter(([name]) => Boolean(name)));
  const appointmentSource = (appointment: Record<string, unknown>) => {
    const patient = (appointment.patientId !== undefined && appointment.patientId !== null
      ? patientsById.get(String(appointment.patientId))
      : undefined) || patientsByName.get(normalizeLookupValue(appointment.patient));
    return patientSource(patient);
  };
  const periodAppointments = selectedSource
    ? basePeriodAppointments.filter(appointment => sourceMatches(appointmentSource(appointment)))
    : basePeriodAppointments;
  const visibleSourceNames = selectedSource ? [selectedSource] : sourceNames;
  const sourceCounts = visibleSourceNames.reduce<Record<string, number>>((totals, label) => {
    totals[label] = 0;
    return totals;
  }, selectedSource ? {} : { "Não informado": 0 });

  for (const patient of periodPatients) {
    const source = patientSource(patient);
    sourceCounts[source] = (sourceCounts[source] || 0) + 1;
  }

  const totalPatients = periodPatients.length;
  const sources = Object.entries(sourceCounts)
    .map(([label, count]) => ({ label, count, share: totalPatients ? count / totalPatients * 100 : 0 }))
    .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label, "pt-BR"));
  const informedPatients = sources
    .filter(source => source.label !== "Não informado")
    .reduce((total, source) => total + source.count, 0);

  const specialtyNames = configuredItems(configItems, "Especialidades").map(specialtyLabel);
  const specialtyLabels = new Map(specialtyNames.map(label => [normalizeLookupValue(label), label]));
  const specialtyTotals = specialtyNames.reduce<Record<string, MarketingAppointmentSummary & { specialty: string }>>((totals, specialty) => {
    totals[specialty] ||= { specialty, ...emptyAppointmentSummary() };
    return totals;
  }, {});

  for (const appointment of periodAppointments) {
    const recordedSpecialty = specialtyLabel(appointment.detail);
    const specialty = specialtyLabels.get(normalizeLookupValue(recordedSpecialty)) || recordedSpecialty;
    const row = specialtyTotals[specialty] ||= { specialty, ...emptyAppointmentSummary() };
    const status = normalizeAppointmentWorkflowStatus(String(appointment.status || "Agendada"));
    row.total += 1;
    if (status === "Finalizada") row.attended += 1;
    else if (status === "Faltou") row.absent += 1;
    else if (isAppointmentCanceled(String(appointment.status || ""))) row.canceled += 1;
    else row.open += 1;
    if (normalizeLookupValue(appointment.consultationType) === "retorno") row.returns += 1;
    else row.consultations += 1;
    if (normalizeLookupValue(appointment.plan) === "particular") row.particular += 1;
    else row.insurance += 1;
  }

  const specialties = Object.values(specialtyTotals)
    .map(row => ({
      ...row,
      attendanceRate: row.total ? row.attended / row.total * 100 : 0,
      absenceRate: row.total ? row.absent / row.total * 100 : 0,
      cancellationRate: row.total ? row.canceled / row.total * 100 : 0,
    }))
    .sort((left, right) => right.total - left.total || left.specialty.localeCompare(right.specialty, "pt-BR"));
  const appointmentSummary = specialties.reduce(addSummary, emptyAppointmentSummary());

  return {
    totalPatients,
    informedPatients,
    notInformedPatients: Math.max(0, totalPatients - informedPatients),
    sources,
    appointmentSummary,
    specialties,
    generatedAt,
    period,
    sourceFilter: selectedSource,
  };
}
