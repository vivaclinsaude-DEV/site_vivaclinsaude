import { normalizeAppointmentWorkflowStatus, normalizeLookupValue } from "./appointment-normalization";
import { isExternalConsultation } from "./external-consultations";
import { responsibleDoctor } from "./appointment-doctor-correction";
import { legacyMedicalRecordStorageKey, medicalRecordStorageKey, type MedicalRecordAppointmentIdentity } from "./medical-record-storage";
import type { InventoryRequest } from "./inventory-state";

export type InvoiceAppointment = MedicalRecordAppointmentIdentity & {
  patientId?: string;
  plan?: string;
  externalFiscalId?: string;
  status: string;
  price?: number;
  paid?: boolean;
  paidOn?: string;
  paymentMethod?: string;
  consultationType?: string;
  modality?: string;
  responsibleDoctor?: string;
};

type InvoicePatient = { id?: string; name: string; cpf?: string; phone?: string };
type InvoiceActor = { userId: number; userName: string; timestamp: string };
export type InvoiceLine = {
  key: string;
  source: "consulta" | "pedido";
  reference: string;
  date: string;
  time: string;
  patient: string;
  cpf?: string;
  phone?: string;
  service: string;
  description: string;
  professional: string;
  amountCents: number;
  quantity?: number;
  unitCents?: number;
};
export type PlanInvoiceDraft = { lines: InvoiceLine[]; totalCents: number; priorReceipts: number };
export type PlanInvoice = PlanInvoiceDraft & {
  id: string;
  number: string;
  plan: string;
  month: string;
  issued: InvoiceActor;
  paid?: InvoiceActor & { date: string; amountCents: number };
};

export const invoiceKey = (plan: string, month: string) => JSON.stringify([normalizeLookupValue(plan), month]);

export function previousInvoiceMonth(date: string) {
  const [year, month] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
}

export const storedPlanInvoices = (payload: Record<string, unknown>): Record<string, PlanInvoice> =>
  (payload.planInvoices && typeof payload.planInvoices === "object" && !Array.isArray(payload.planInvoices))
    ? payload.planInvoices as Record<string, PlanInvoice> : {};

export const invoiceAppointments = (payload: Record<string, unknown>) =>
  Array.isArray(payload.appointments) ? payload.appointments as InvoiceAppointment[] : [];

export const invoiceRequests = (payload: Record<string, unknown>) =>
  Array.isArray(payload.inventoryRequests) ? payload.inventoryRequests as InventoryRequest[] : [];

const cents = (value: unknown) => {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100_000_000) {
    throw new Error("PLAN_INVOICE_INVALID_ITEMS");
  }
  return Math.round(value * 100);
};

function careLines(request: InventoryRequest): InvoiceLine[] {
  const items = request.careItems ?? [];
  if (!items.length || new Set(items.map(item => item.id)).size !== items.length) {
    throw new Error("PLAN_INVOICE_INVALID_ITEMS");
  }
  return items.map(item => {
    const unitCents = cents(item.unitPrice);
    if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0 || !Number.isSafeInteger(item.quantity * unitCents)) {
      throw new Error("PLAN_INVOICE_INVALID_ITEMS");
    }
    return {
      key: JSON.stringify([request.id, item.id]), source: "pedido", reference: request.id,
      date: request.requestedAt.slice(0, 10), time: request.id,
      patient: request.patient || "", service: item.type, description: item.description,
      professional: request.authorizedByDoctor || request.requestedBy,
      amountCents: item.quantity * unitCents, quantity: item.quantity, unitCents,
    };
  });
}

export function buildPlanInvoiceDraft(
  plan: string, month: string, appointments: InvoiceAppointment[], requests: InventoryRequest[], patients: InvoicePatient[],
): PlanInvoiceDraft {
  const planKey = normalizeLookupValue(plan);
  const consultations = appointments.filter(item =>
    !isExternalConsultation(item) && normalizeLookupValue(item.plan) === planKey && item.date.slice(0, 7) === month &&
    normalizeAppointmentWorkflowStatus(item.status) === "Finalizada");
  const care = requests.filter(item => item.requestKind === "Medicação/Procedimento" &&
    normalizeLookupValue(item.plan) === planKey && item.requestedAt.slice(0, 7) === month);
  const pendingConsultations = consultations.filter(item => !item.paid && !item.paidOn);
  const pendingRequests = care.filter(item => item.billingStatus === "Faturado ao convênio");
  const patientsById = new Map(patients.filter(item => item.id).map(item => [item.id, item]));
  const patientsByName = new Map<string, InvoicePatient | null>();
  for (const item of patients) {
    const key = normalizeLookupValue(item.name);
    patientsByName.set(key, patientsByName.has(key) ? null : item);
  }

  const lines: InvoiceLine[] = [
    ...pendingConsultations.map((item): InvoiceLine => {
      const key = medicalRecordStorageKey(item);
      const patient = item.patientId ? patientsById.get(item.patientId) : patientsByName.get(normalizeLookupValue(item.patient));
      return {
        key, source: "consulta", reference: key, date: item.date, time: item.time, patient: item.patient,
        cpf: patient?.cpf, phone: patient?.phone, service: item.detail.split("•")[0].trim(),
        description: [item.consultationType, item.modality].filter(Boolean).join(" • "),
        professional: responsibleDoctor(item), amountCents: cents(item.price),
      };
    }),
    ...pendingRequests.flatMap(careLines),
  ];
  if (new Set(lines.map(item => JSON.stringify([item.source, item.key]))).size !== lines.length ||
      new Set(pendingRequests.map(item => item.id)).size !== pendingRequests.length) {
    throw new Error("PLAN_INVOICE_INVALID_ITEMS");
  }
  const totalCents = lines.reduce((sum, item) => sum + item.amountCents, 0);
  if (!Number.isSafeInteger(totalCents)) throw new Error("PLAN_INVOICE_INVALID_ITEMS");
  return { lines, totalCents, priorReceipts: consultations.filter(item => (item.paid || item.paidOn) && Number(item.price) > 0).length +
    care.filter(item => item.billingStatus === "Fechado" || item.billingStatus === "Pago na recepção").length };
}

export function invoiceReferences(invoices: Record<string, PlanInvoice>) {
  const consultations = new Map<string, PlanInvoice>();
  const requests = new Map<string, PlanInvoice>();
  for (const invoice of Object.values(invoices)) {
    for (const line of invoice.lines) {
      (line.source === "consulta" ? consultations : requests).set(line.reference, invoice);
    }
  }
  return { consultations, requests };
}

export function applyInvoiceConsultationPayments<T extends InvoiceAppointment>(
  appointments: T[], references: ReturnType<typeof invoiceReferences>["consultations"],
) {
  return appointments.map(item => {
    const invoice = references.get(medicalRecordStorageKey(item));
    if (!invoice?.paid || isExternalConsultation(item)) return item;
    return { ...item, paid: true, paidOn: item.paidOn || invoice.paid.date, paymentMethod: `Fatura ${invoice.plan}` };
  });
}

export function settlePlanInvoice(
  invoice: PlanInvoice, appointments: InvoiceAppointment[], requests: InventoryRequest[], paid: NonNullable<PlanInvoice["paid"]>,
) {
  const conflicts = () => { throw new Error("PLAN_INVOICE_ITEM_CONFLICT"); };
  const expectedConsultations = new Map(invoice.lines.filter(item => item.source === "consulta").map(item => [item.reference, item]));
  const expectedRequests = new Map<string, InvoiceLine[]>();
  for (const line of invoice.lines) {
    if (line.source !== "pedido") continue;
    const items = expectedRequests.get(line.reference);
    if (items) items.push(line);
    else expectedRequests.set(line.reference, [line]);
  }
  const consultationReceipts: InvoiceAppointment[] = [];
  const requestReceipts: InventoryRequest[] = [];
  for (const item of appointments) {
    const key = medicalRecordStorageKey(item);
    const line = expectedConsultations.get(key);
    if (!line) continue;
    if (isExternalConsultation(item) || item.paid || item.paidOn || item.date !== line.date || item.time !== line.time ||
        normalizeLookupValue(item.plan) !== normalizeLookupValue(invoice.plan) ||
        normalizeAppointmentWorkflowStatus(item.status) !== "Finalizada" || cents(item.price) !== line.amountCents) conflicts();
    consultationReceipts.push({ ...item, paid: true, paidOn: paid.date, paymentMethod: `Fatura ${invoice.plan}` });
  }
  for (const item of requests) {
    const lines = expectedRequests.get(item.id);
    if (!lines) continue;
    if (item.requestKind !== "Medicação/Procedimento" || item.billingStatus !== "Faturado ao convênio" ||
        normalizeLookupValue(item.plan) !== normalizeLookupValue(invoice.plan) ||
        JSON.stringify(careLines(item)) !== JSON.stringify(lines)) conflicts();
    requestReceipts.push({ ...item, billingStatus: "Fechado" });
  }
  if (consultationReceipts.length !== expectedConsultations.size ||
      new Set(consultationReceipts.map(medicalRecordStorageKey)).size !== expectedConsultations.size ||
      requestReceipts.length !== expectedRequests.size ||
      new Set(requestReceipts.map(item => item.id)).size !== expectedRequests.size) conflicts();
  return { consultationReceipts, requestReceipts };
}

export function invoiceIncludesConsultation(payload: Record<string, unknown>, key: string, appointment?: MedicalRecordAppointmentIdentity) {
  const refs = invoiceReferences(storedPlanInvoices(payload)).consultations;
  return refs.has(key) || Boolean(appointment && refs.has(legacyMedicalRecordStorageKey(appointment)));
}
