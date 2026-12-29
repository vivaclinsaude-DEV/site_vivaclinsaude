export type MedicalPrescriptionItem = {
  id: string;
  medication: string;
  presentation: string;
  route: string;
  frequency: string;
  duration: string;
  quantity: string;
  instructions: string;
};

export type MedicalPrescriptionDraft = {
  prescriptionCategory: "Comum" | "Medicamento controlado";
  prescriptionDate: string;
  specialty: string;
  items: MedicalPrescriptionItem[];
  generalInstructions: string;
};

export type MedicalPrescriptionRecord = MedicalPrescriptionDraft & {
  id: string;
  consultationKey: string;
  patientName: string;
  patientCpf: string;
  patientAddress: string;
  consultationDate: string;
  createdAt: string;
  professionalName: string;
  council: string;
  registration: string;
  specialty: string;
};

const text = (value: unknown, maximum = 240) => String(value || "").trim().slice(0, maximum);

const dateKeyInSaoPaulo = (value: Date) => new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(value);

export function normalizePrescriptionDate(value: unknown, fallback = new Date()) {
  const candidate = text(value, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(candidate)) {
    const parsed = new Date(`${candidate}T12:00:00-03:00`);
    if (!Number.isNaN(parsed.getTime()) && dateKeyInSaoPaulo(parsed) === candidate) return candidate;
  }
  return dateKeyInSaoPaulo(fallback);
}

const patientNameKey = (value: unknown) => text(value)
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLocaleLowerCase("pt-BR")
  .replace(/[^a-z0-9]+/g, " ")
  .trim();

const patientCpfKey = (value: unknown) => text(value).replace(/\D/g, "");

export function prescriptionsForPatient(
  entries: Record<string, MedicalPrescriptionRecord[]>,
  patient: { name: string; cpf?: string },
) {
  const targetCpf = patientCpfKey(patient.cpf);
  const targetName = patientNameKey(patient.name);
  const seen = new Set<string>();
  return Object.values(entries).flat().filter(record => {
    const recordCpf = patientCpfKey(record.patientCpf);
    const matches = Boolean(targetCpf && recordCpf)
      ? targetCpf === recordCpf
      : patientNameKey(record.patientName) === targetName;
    if (!matches || seen.has(record.id)) return false;
    seen.add(record.id);
    return true;
  });
}

export function normalizePrescriptionItem(value: Partial<MedicalPrescriptionItem>): MedicalPrescriptionItem {
  return {
    id: text(value.id, 100) || crypto.randomUUID(),
    medication: text(value.medication),
    presentation: text(value.presentation),
    route: text(value.route, 80),
    frequency: text(value.frequency),
    duration: text(value.duration, 120),
    quantity: text(value.quantity, 120),
    instructions: text(value.instructions, 600),
  };
}

export function prescriptionItemIsComplete(value: Partial<MedicalPrescriptionItem>) {
  const item = normalizePrescriptionItem(value);
  return Boolean(item.medication && item.frequency && item.quantity);
}

export function createMedicalPrescriptionRecord(
  draft: MedicalPrescriptionDraft,
  identity: Omit<MedicalPrescriptionRecord, "id" | "createdAt" | "items" | "generalInstructions" | "specialty" | "prescriptionCategory" | "prescriptionDate">,
  now = new Date(),
): MedicalPrescriptionRecord {
  const items = draft.items.map(normalizePrescriptionItem).filter(prescriptionItemIsComplete);
  if (!items.length) throw new Error("PRESCRIPTION_WITHOUT_ITEMS");
  const specialty = text(draft.specialty, 160);
  if (!specialty) throw new Error("PRESCRIPTION_WITHOUT_SPECIALTY");
  const prescriptionCategory = draft.prescriptionCategory === "Medicamento controlado" ? "Medicamento controlado" : "Comum";
  if (prescriptionCategory === "Medicamento controlado" && !text(identity.patientAddress, 500)) {
    throw new Error("CONTROLLED_PRESCRIPTION_WITHOUT_PATIENT_ADDRESS");
  }
  if (!text(identity.patientName) || !text(identity.professionalName) || !text(identity.registration)) {
    throw new Error("PRESCRIPTION_WITHOUT_IDENTITY");
  }
  return {
    ...identity,
    id: crypto.randomUUID(),
    createdAt: now.toISOString(),
    prescriptionDate: normalizePrescriptionDate(draft.prescriptionDate, now),
    items,
    specialty,
    prescriptionCategory,
    generalInstructions: text(draft.generalInstructions, 1200),
  };
}
