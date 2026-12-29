"use client";
import { bookingPatientConflict, bookingPatientConflictMessage } from "./public-booking";

import { returnBenefitTaken, returnConsultationKey, returnOrigin, returnUsesBenefit } from "./return-benefit";
import { PortalReturnRequestButton, PortalReturnReview, portalReturnEndpoint } from "./PortalReturnApproval";
import { canApprovePortalReturn, canRequestPortalReturn, type PortalReturnRequest } from "./portal-return-approval";
import { AppointmentActionsMenu } from "./AppointmentActionsMenu";
import { PortalAccessLayout } from "./PortalAccessLayout";

import { patientsDueForRecall } from "./patient-recall";
import { ClinicDetailsPanel } from "./ClinicDetailsPanel";
import { defaultClinicDetails, normalizeClinicDetails, type ClinicDetails } from "./clinic-details";

import { Component, Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { createPortal, flushSync } from "react-dom";
import { ClinicSyncGate, bindClinicSyncTriggers, clinicFullSyncIntervalMs, clinicSyncUrl, clinicVersionToken, hasUnsavedClinicFields, sameClinicValue } from "./clinic-live-sync";
import { BackupRestorePanel } from "./BackupRestorePanel";
import { formatPatientCpf, formatPatientPhone } from "./patient-contact-format";
import { ClinicalRelinkPanel } from "./ClinicalRelinkPanel";
import { MedicalProductionPrint, type MedicalProductionPrintRow } from "./MedicalProductionPrint";
import {
  appointmentBlocksSchedule,
  canCancelAppointment,
  appointmentQueueStatusLabel,
  appointmentStatusTone,
  deduplicateAppointments,
  isAppointmentCanceled,
  isAppointmentAnnulled,
  isAppointmentCareLocked,
  normalizeAppointmentForDisplay,
  normalizeAppointmentWorkflowStatus,
  normalizeLookupValue,
  uniqueNormalizedValues,
} from "./appointment-normalization";
import {
  medicalRecordAccessScope,
  medicalRecordAccessScopeForRole,
  professionalCanAccessMedicalRecord,
  professionalMayAttend,
  professionalHasRegisteredCrm,
  professionalMatchesIdentity,
  professionalNameMatches,
  registeredProfessionalName,
  registeredProfessionalNames,
} from "./professional-access";
import { applyFinalizedReturnCorrections, eligibleFinalizedReturnOrigins, finalizedReturnRestriction, type FinalizedReturnCorrection } from "./finalized-return-correction";
import { appointmentResponsibilityDetail, responsibleDoctor } from "./appointment-doctor-correction";
import { patientDirectoryKey, patientMatchesSearch, searchPatientDirectory } from "./patient-search";
import { savePatientWithRetry } from "./patient-persistence";
import { weeklyDay, weeklyIntervals, weeklyWindowAllows, sharedWeeklyAvailability, sharedWeeklyScheduleUpdate, type WeeklyAvailability, type WeeklySchedules } from "./weekly-availability";
import { agendaModalityLabel, agendaMatchesModality, agendaOccupiedPresentation, agendaWeekRegularTimes, agendaWeekDisplayTimes, agendaWeekEmptySlotStatus, agendaWeekStatusVisible } from "./agenda-presentation";
import { patientAgeLabel } from "./patient-age";
import { appointmentMatchesGlobalSearch } from "./global-search";
import {
  latestClinicalActivitySortKey,
  sortMedicalEvolutionsNewestFirst,
} from "./medical-history";
import {
  mayEditCurrentMedicalEvolution,
  mayFinalizeHistoricalConsultation,
  mayEditMedicalEvolution,
  mayRegisterNewMedicalEvolution,
} from "./medical-record-rules";
import {
  baseMedicalRecordPrintItemId,
  isMedicalPrintItemSelected,
  medicalEvolutionPrintItemId,
  updateAllMedicalPrintItems,
  updateMedicalPrintItemSelection,
} from "./medical-record-print";
import {
  addScheduleBlockUnlockRange,
  describeScheduleBlockRecurrence,
  describeScheduleUnlockRange,
  isActiveScheduleBlock,
  markScheduleBlockAsUnblocked,
  scheduleBlockCovers,
  scheduleBlockOccursOn,
  scheduleBlocksOverlap,
  type ScheduleRecurrence,
  type ScheduleRecurrenceUnit,
  type ScheduleBlock,
  type ScheduleUnlockRange,
  type ScheduleUnlockScope,
} from "./schedule-blocks";
import {
  queueAppointmentMatchesAccess,
  queueRoleCanFilterAllSchedules,
} from "./queue-access";
import {
  medicalRecordStorageKey,
  readMedicalRecordEntry,
  writeMedicalRecordEntry,
} from "./medical-record-storage";
import {
  medicalRecordHasContent,
  medicalRecordPlainText,
  normalizeMedicalRecordValue,
} from "./medical-record-rich-text";
import { resolveMedicalRecordForFinalization } from "./medical-record-finalization";
import {
  MedicalRecordContent,
  MedicalRecordRichTextEditor,
} from "./MedicalRecordRichTextEditor";
import {
  MedicalPrescriptionPanel,
  PrintableMedicalPrescription,
} from "./MedicalPrescriptionPanel";
import {
  createMedicalPrescriptionRecord,
  prescriptionsForPatient,
  type MedicalPrescriptionDraft,
  type MedicalPrescriptionRecord,
} from "./medical-prescription";
import SystemManual from "./SystemManual";
import { mergeProfessionalSpecialties } from "./clinic-state-merge";
import {
  appointmentWasRescheduled,
  createAppointmentScheduleChange,
  scheduleChangeStatistics,
  type AppointmentScheduleChange,
  type ScheduleChangeOrigin,
} from "./appointment-schedule-history";
import {
  consultationSlotKind,
  consultationStartTimes,
  normalizeConsultationSchedules,
  type ConsultationSchedule,
  type ConsultationSchedules,
} from "./consultation-schedule";
import {
  defaultViewForRole,
  roleCanAccessView,
  roleCanScheduleAppointments,
  roleCanUseGlobalSearch,
} from "./role-access";
import {
  inventoryClinicFunctions,
  inventoryRequestedStatus,
  inventorySectors,
  normalizeInventoryClinicFunction,
  normalizeInventoryMaterials,
  normalizeInventoryMovements,
  normalizeInventoryPriceAdjustments,
  normalizeInventoryRequests,
  normalizeInventorySector,
  normalizeLoadMapAssets,
  type InventoryClinicFunction,
  type InventorySector,
  type CareOrderItem,
  type InventoryMaterial,
  type InventoryMovement,
  type InventoryPriceAdjustment,
  type InventoryRequest,
  type InventoryRequestItem,
  type LoadMapAsset,
} from "./inventory-state";
import {
  careOrderInvoiceNumber,
  careOrderMayBeClosed,
  careOrderTotal,
  planBillingMode,
  planUsesMonthlyBilling,
  type HealthPlanBillingMode,
} from "./care-workflow";
import {
  estimatedStockCoverageDays,
  findInventoryMaterialByCode,
  inventoryMovementValue,
  inventoryPriceAdjustmentSummary,
  inventorySummary,
  materialCostValue,
  materialGrossMarginPercent,
  materialSaleValue,
  priceAdjustmentImpact,
  replenishInventoryMaterial,
  suggestedReorderQuantity,
} from "./inventory-management";
import { activePricingConflictIds, savePricingRuleChange, setPricingRuleActive, deleteInactivePricingRule, emptyPricingRuleFilters, pricingRuleMatchesFilters, pricingFiltersAfterSave, calculateBookingDiscount, consultationPriceQuote, sameAppointmentPriceBasis, isBookingAdjustmentSpecialty, isPricingDate, patientEligibleForBookingDiscount, pricingDateInSaoPaulo, withApprovedPrivateAdjustments, type BookingDiscount, type RecordedBookingDiscount } from "./consultation-price-validity";
import { applicationRoles, isAdministrativeRole, type ApplicationRole } from "./user-role";
import { isInReturnWindow, returnWindow } from "./return-window";
import { APP_RELEASE, APP_REVISION } from "./release-version";
import PartnerFinancePanel from "./PartnerFinancePanel";
import { FinanceTabs } from "./FinanceTabs";
import { DailyInvoiceReport } from "./DailyInvoiceReport";
import { ReceiptsPanel } from "./ReceiptsPanel";
import { AgendaAttendedPatients } from "./AgendaAttendedPatients";
import { MarketingPatientExport } from "./MarketingPatientExport";
import { MarketingBirthdaysPanel } from "./MarketingBirthdaysPanel";
import { AestheticServiceSettings } from "./AestheticServiceSettings";
import { aestheticServiceKey, aestheticServicePrice, aestheticServices, isAestheticSpecialty, type AestheticService } from "./aesthetic-services";
import { ExternalConsultationsReport } from "./ExternalConsultationsPanel";
import { externalConsultationDoctor, externalDoctorMatches, isExternalBookingProfessional, showExternalBookingClassification, isExternalConsultation, isFacilConsultaPlan, isExternalConsultationPlan, type ExternalPayment, type ExternalPaymentConfirmation } from "./external-consultations";
import { PlanInvoicePanel } from "./PlanInvoicePanel";
import { applyInvoiceConsultationPayments, type PlanInvoice } from "./plan-invoice";
import { confirmConsultationReceipt, isFinanceDate } from "./partner-finance";
import { buildMarketingStatistics, type MarketingAcquisitionStatistics } from "./marketing-statistics";
import {
  filterMedicalProduction,
  medicalProductionCsv,
  medicalProductionDateRange,
  medicalProductionRegistry,
  summarizeMedicalProduction,
  type MedicalProductionPeriodMode,
} from "./medical-production-report";

type View = "Pacientes atendidos" | "Notificações" | "Estatísticas do profissional" | "Painel Vivaclin" | "Fila de Atendimento" | "Prontuários" | "Agenda do Dia" | "Check-in" | "Confirmar Presença" | "Retornos" | "Histórico" | "Consultas" | "Pacientes" | "Financeiro" | "Procedimentos e Exames" | "Almoxarifado" | "Estoque de Materiais" | "Mapa de Carga" | "Pendências de Pagamento" | "Bloquear Agenda" | "Configurações" | "Estatísticas de Marketing" | "Usuários" | "Auditoria" | "Manual do Sistema";
type ScheduleUnblockScope = "Bloqueio completo" | ScheduleUnlockScope;
type UserRole = ApplicationRole;
type UserAccessProfile = UserRole | InventoryClinicFunction;
type UserAccount = { initials: string; name: string; email: string; role: UserRole; active: boolean; clinicFunction?: InventoryClinicFunction };
const userAccessProfiles: UserAccessProfile[] = [...applicationRoles, ...inventoryClinicFunctions];
const roleForAccessProfile = (profile: UserAccessProfile): UserRole =>
  normalizeInventoryClinicFunction(profile) ? "Profissional" : profile as UserRole;
const clinicFunctionForAccessProfile = (profile: UserAccessProfile): InventoryClinicFunction | undefined =>
  normalizeInventoryClinicFunction(profile) || undefined;
const accessProfileForUser = (user: Pick<UserAccount, "role" | "clinicFunction">): UserAccessProfile =>
  normalizeInventoryClinicFunction(user.clinicFunction) || user.role;
type AuthenticatedUser = {
  id: number;
  username: string;
  name: string;
  role: UserRole;
  mustChangePassword: boolean;
};
type PrivacyRequestRecord = {
  id: string; protocol: string; requestType: string; fullName: string; email: string;
  phone: string; message: string; status: "Recebida" | "Em análise" | "Concluída" | "Arquivada";
  createdAt: string; updatedAt: string;
};
const initialUsers: UserAccount[] = [];

const menu: { section?: string; label: View; icon: string }[] = [
  { label: "Painel Vivaclin", icon: "▦" },
  { section: "ATENDIMENTO", label: "Fila de Atendimento", icon: "♙" },
  { label: "Prontuários", icon: "▤" },
  { label: "Agenda do Dia", icon: "▣" },
  { label: "Check-in", icon: "✓" },
  { label: "Confirmar Presença", icon: "◉" },
  { label: "Retornos", icon: "↻" },
  { label: "Histórico", icon: "◷" },
  { section: "GESTÃO", label: "Consultas", icon: "⊞" },
  { label: "Pacientes", icon: "♧" },
  { label: "Financeiro", icon: "▤" },
  { label: "Procedimentos e Exames", icon: "✚" },
  { label: "Pendências de Pagamento", icon: "!" },
  { label: "Bloquear Agenda", icon: "⊘" },
  { section: "FARMÁCIA E ALMOXARIFADO", label: "Almoxarifado", icon: "▦" },
  { label: "Estoque de Materiais", icon: "▤" },
  { label: "Mapa de Carga", icon: "▣" },
  { section: "MARKETING", label: "Estatísticas de Marketing", icon: "◎" },
  { section: "ADMINISTRAÇÃO", label: "Configurações", icon: "⚙" },
  { label: "Usuários", icon: "♙" },
  { label: "Auditoria", icon: "◷" },
  { section: "SUPORTE", label: "Manual do Sistema", icon: "?" },
];

const consultationRules = {
  "Clínico Geral": { duration: 30, particular: 150 },
  "Geriatria": { duration: 30, particular: 180 },
  "Gastroenterologia": { duration: 30, particular: 180 },
  "Reumatologia": { duration: 30, particular: 180 },
  "Psicologia": { duration: 60, particular: 100 },
  "Nutrição": { duration: 90, particular: 120 },
  "Nutrição Oncológica": { duration: 90, particular: 160 },
  "Esteticista": { duration: 60, particular: 0 },
} as const;

type Specialty = keyof typeof consultationRules;
const specialtyOptions = Object.keys(consultationRules) as Specialty[];
const normalizedSpecialty = (value: string) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .trim()
  .toLocaleLowerCase("pt-BR");
const prescriptionSpecialtyOwnerKey = (professional: Pick<ProfessionalRecord, "council" | "registration">) =>
  `${professional.council.trim().toLocaleUpperCase("pt-BR")}::${professional.registration.replace(/\s+/g, "").toLocaleUpperCase("pt-BR")}`;
const professionalSpecialties = (professional: Pick<ProfessionalRecord, "specialty">) => {
  const configured = mergeProfessionalSpecialties(professional.specialty)
    .split("•")
    .map(item => normalizedSpecialty(item));
  return specialtyOptions.filter(specialty => configured.includes(normalizedSpecialty(specialty)) ||
    (isAestheticSpecialty(specialty) && configured.some(isAestheticSpecialty)));
};
const professionalServesSpecialty = (professional: Pick<ProfessionalRecord, "specialty">, specialty: Specialty) =>
  professionalSpecialties(professional).includes(specialty);
const setProfessionalSpecialty = (current: string, specialty: Specialty, selected: boolean) => {
  const next = new Set(professionalSpecialties({ specialty: current }));
  if (selected) next.add(specialty);
  else next.delete(specialty);
  return specialtyOptions.filter(item => next.has(item)).join(" • ");
};
type ConsultationIntervals = ConsultationSchedules<Specialty>;
type SettingItem = { name: string; active: boolean; billingMode?: HealthPlanBillingMode; aestheticService?: Omit<AestheticService, "name"> };
type PricingSpecialty = Specialty | "Especialidades médicas";
type PricingRule = {
  service?: string;
  privateAdjustment?: boolean;
  bookingAdjustment?: boolean;
  patientRegisteredFrom?: string;
  pricingCatalogInitialized?: boolean;
  professional?: string;
  id: string;
  plan: string;
  specialty: PricingSpecialty;
  mode: "fixed" | "discount";
  value: number;
  startsOn?: string;
  active: boolean;
};
type TransferSpecialty = Specialty | "Todas as especialidades";
type ProfessionalTransferRule = {
  id: string;
  professional: string;
  specialty: TransferSpecialty;
  mode: "percentage" | "fixed";
  value: number;
  active: boolean;
};
const defaultConsultationIntervals: ConsultationIntervals = {
  "Clínico Geral": { startTime: "08:00", endTime: "19:00", intervalMinutes: 30, returnIntervalMinutes: 20 },
  "Geriatria": { startTime: "08:00", endTime: "19:00", intervalMinutes: 30, returnIntervalMinutes: 20 },
  "Gastroenterologia": { startTime: "08:00", endTime: "19:00", intervalMinutes: 30, returnIntervalMinutes: 20 },
  "Reumatologia": { startTime: "08:00", endTime: "18:00", intervalMinutes: 30, returnIntervalMinutes: 20 },
  "Psicologia": { startTime: "08:00", endTime: "18:00", intervalMinutes: 60, returnIntervalMinutes: 20 },
  "Nutrição": { startTime: "08:00", endTime: "18:00", intervalMinutes: 90, returnIntervalMinutes: 20 },
  "Nutrição Oncológica": { startTime: "08:00", endTime: "18:00", intervalMinutes: 90, returnIntervalMinutes: 20 },
  "Esteticista": { startTime: "08:00", endTime: "18:00", intervalMinutes: 60, returnIntervalMinutes: 20 },
};
const defaultPricingRules: PricingRule[] = [
  { id: "particular-clinico", plan: "Particular", specialty: "Clínico Geral", mode: "fixed", value: 150, active: true },
  { id: "particular-geriatria", plan: "Particular", specialty: "Geriatria", mode: "fixed", value: 180, active: true },
  { id: "particular-gastro", plan: "Particular", specialty: "Gastroenterologia", mode: "fixed", value: 180, active: true },
  { id: "particular-reumato", plan: "Particular", specialty: "Reumatologia", mode: "fixed", value: 180, active: true },
  { id: "particular-psicologia", plan: "Particular", specialty: "Psicologia", mode: "fixed", value: 100, active: true },
  { id: "particular-nutricao", plan: "Particular", specialty: "Nutrição", mode: "fixed", value: 120, active: true },
  { id: "particular-nutricao-oncologica", plan: "Particular", specialty: "Nutrição Oncológica", mode: "fixed", value: 160, active: true },
  { id: "sindi-medicas", plan: "Sindi-Asseio", specialty: "Especialidades médicas", mode: "fixed", value: 133, active: true },
  { id: "sindi-reumato", plan: "Sindi-Asseio", specialty: "Reumatologia", mode: "fixed", value: 153, active: true },
  { id: "zelo-medicas", plan: "Grupo Zelo", specialty: "Especialidades médicas", mode: "discount", value: 15, active: true },
  { id: "triade-medicas", plan: "Tríade", specialty: "Especialidades médicas", mode: "discount", value: 15, active: true },
  { id: "ducash-medicas", plan: "Ducash", specialty: "Especialidades médicas", mode: "discount", value: 15, active: true },
];
const defaultTransferRules: ProfessionalTransferRule[] = [
  { id: "repasse-psicologia", professional: "Todos os profissionais", specialty: "Psicologia", mode: "percentage", value: 20, active: true },
  { id: "repasse-nutricao", professional: "Todos os profissionais", specialty: "Nutrição", mode: "percentage", value: 20, active: true },
  { id: "repasse-nutricao-oncologica", professional: "Todos os profissionais", specialty: "Nutrição Oncológica", mode: "percentage", value: 20, active: true },
];
const defaultConfigItems: Record<string, SettingItem[]> = {
  "Especialidades": [{name:"Clínico Geral — 30 min",active:true},{name:"Geriatria — 30 min",active:true},{name:"Gastroenterologia — 30 min",active:true},{name:"Reumatologia — 30 min",active:true},{name:"Psicologia — 60 min",active:true},{name:"Nutrição — 90 min",active:true},{name:"Nutrição Oncológica — 90 min",active:true},{name:"Esteticista — 60 min",active:true}],
  "Convênios": [{name:"Particular",active:true,billingMode:"Pagamento na recepção"},{name:"Sindi-Asseio",active:true,billingMode:"Faturamento mensal"},{name:"Grupo Zelo",active:true,billingMode:"Pagamento na recepção"},{name:"Tríade",active:true,billingMode:"Pagamento na recepção"},{name:"Ducash",active:true,billingMode:"Pagamento na recepção"}],
  "Tipos de consulta": [{name:"Consulta",active:true},{name:"Acompanhamento",active:true},{name:"Retorno",active:true},{name:"Avaliação",active:true}],
  "Modalidades de atendimento": [{name:"Presencial",active:true},{name:"Teleconsulta",active:true},{name:"Domiciliar",active:true}],
  "Como conheceu a clínica?": [{name:"Google",active:true},{name:"Instagram",active:true},{name:"Facebook",active:true},{name:"Indicação",active:true},{name:"Paciente antigo",active:true},{name:"Outros",active:true}],
  "Formas de pagamento": [{name:"Pix",active:true},{name:"Dinheiro",active:true},{name:"Cartão de débito",active:true},{name:"Cartão de crédito",active:true},{name:"Fatura Sindi-Asseio",active:true}],
  "Taxas financeiras": [{name:"Débito — 2%",active:true},{name:"Crédito — 3%",active:true}],
  "Configuração da auditoria": [{name:"Prontuários",active:true},{name:"Consultas e agenda",active:true},{name:"Financeiro e pagamentos",active:true},{name:"Pacientes e cadastros",active:true},{name:"Usuários e permissões",active:true},{name:"Estoque e almoxarifado",active:true},{name:"Exclusões e cancelamentos",active:true}],
  "Cadastro de profissionais": [
    {name:"Dra. Danielle Costa — Clínico Geral e Gastroenterologia — CRM/MG",active:true},
    {name:"Dra. Juliana Coimbra — Clínico Geral, Geriatria e Reumatologia — CRM/MG",active:true},
    {name:"Dra. Marina Alves — Geriatria — CRM/MG",active:true},
    {name:"Dr. Carlos Mendes — Clínico Geral — CRM/MG",active:true},
  ],
};

const mergeSpecialtyConfiguration = (savedConfigItems: Record<string, SettingItem[]>) => {
  const savedSpecialties = Array.isArray(savedConfigItems["Especialidades"])
    ? savedConfigItems["Especialidades"]
    : [];
  const configuredNames = new Set(
    savedSpecialties.map(item => normalizedSpecialty(item.name.split("—")[0])),
  );
  const missingDefaults = defaultConfigItems["Especialidades"].filter(item =>
    !configuredNames.has(normalizedSpecialty(item.name.split("—")[0]))
  );
  const savedPlans = Array.isArray(savedConfigItems["Convênios"])
    ? savedConfigItems["Convênios"].map(item => ({
        ...item,
        billingMode: item.billingMode || planBillingMode(defaultConfigItems["Convênios"], item.name),
      }))
    : defaultConfigItems["Convênios"];
  return {
    ...defaultConfigItems,
    ...savedConfigItems,
    "Especialidades": [...savedSpecialties, ...missingDefaults],
    "Convênios": savedPlans,
  };
};
const money = (value: unknown) => {
  const numericValue = typeof value === "number" ? value : Number(value);
  return (Number.isFinite(numericValue) ? numericValue : 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
};
const isHomologation = process.env.NEXT_PUBLIC_APP_ENV === "homologacao";

type AppointmentRecord = { aestheticServiceId?: string; aestheticService?: string; aestheticDuration?: number; requestedDiscount?: BookingDiscount; consultationDiscount?: RecordedBookingDiscount; managedReceipt?: boolean; managedReceiptBalanceCents?: number; managedReceiptReceivedCents?: number; doctorAuthorizedReturn?: boolean; externalFiscalId?: string; externalReceipt?: ExternalPayment; id?: number; professionalId?: number; publicBooking?: boolean; responsibleDoctor?: string; patientId?: string; date: string; time: string; initials: string; patient: string; detail: string; attendanceType?: "Particular" | "Convênio"; plan: string; consultationType: string; modality: string; price: number; paymentMethod?: string; transferAmount?: number; transferRuleLabel?: string; paid: boolean; paidOn?: string; status: string; tone: string; returnReferenceKey?: string; lateReturnJustification?: string; scheduleChanges?: AppointmentScheduleChange[] };

const minutesFromTime = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
};
const timeFromMinutes = (totalMinutes: number) => {
  const hour = Math.floor(totalMinutes / 60).toString().padStart(2, "0");
  const minute = (totalMinutes % 60).toString().padStart(2, "0");
  return `${hour}:${minute}`;
};
const professionalFromDetail = (detail: unknown) => {
  const text = typeof detail === "string" ? detail : "Profissional não informado";
  return text.split("•").pop()?.trim() || text;
};
const specialtyFromDetail = (detail: unknown) => {
  const text = typeof detail === "string" ? detail : "Especialidade não informada";
  return text.split("•")[0]?.trim() || text;
};
const bookingFromAppointment = (appointment: AppointmentRecord) => ({
  patient: appointment.patient,
  patientId: appointment.patientId,
  date: appointment.date,
  time: appointment.time,
  specialty: specialtyOptions.find(option => normalizeLookupValue(option) === normalizeLookupValue(specialtyFromDetail(appointment.detail))) ?? "Clínico Geral",
  professional: professionalFromDetail(appointment.detail),
  plan: appointment.plan,
  externalClassification: isExternalConsultation(appointment),
  consultationType: appointment.consultationType,
  modality: appointment.modality,
  isReturn: appointment.consultationType === "Retorno",
});
type AgendaSelection = { date: string; time: string; professionalId: number; professional: string; specialties: Specialty[]; consultationType: string; modality?: string };
const newBooking = (): ReturnType<typeof bookingFromAppointment> => ({
  patient: "", patientId: undefined, date: currentLocalDateKey(), time: "09:00", specialty: "Clínico Geral",
  professional: "Dra. Danielle Costa", plan: "Particular", consultationType: "Consulta", modality: "Presencial", isReturn: false, externalClassification: false,
});
const appointmentKey = (appointment: AppointmentRecord) => `${appointment.date}-${appointment.time}-${appointment.patient}-${professionalFromDetail(appointment.detail)}`;
const formatDate = (date: string) => date.split("-").reverse().join("/");
const currentLocalDateKey = () => {
  const now = new Date();
  const localTime = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return localTime.toISOString().slice(0, 10);
};
const addDays = (date: string, days: number) => {
  const result = new Date(`${date}T12:00:00`);
  result.setDate(result.getDate() + days);
  return result.toISOString().slice(0, 10);
};
const shiftMonth = (month: string, offset: number) => {
  const reference = new Date(`${month}-15T12:00:00`);
  reference.setMonth(reference.getMonth() + offset);
  return reference.toISOString().slice(0, 7);
};
const calendarDaysBetween = (start: string, end: string) => {
  const startDate = new Date(`${start}T12:00:00`);
  const endDate = new Date(`${end}T12:00:00`);
  return Math.round((endDate.getTime() - startDate.getTime()) / 86_400_000);
};
const isSameReturnCare = (left: AppointmentRecord, right: AppointmentRecord) =>
  (left.patientId && right.patientId ? left.patientId === right.patientId : normalizeLookupValue(left.patient) === normalizeLookupValue(right.patient)) &&
  normalizeLookupValue(specialtyFromDetail(left.detail)) === normalizeLookupValue(specialtyFromDetail(right.detail)) &&
  professionalNameMatches(responsibleDoctor(left), responsibleDoctor(right));
const returnReferenceIdentity = returnConsultationKey;
const returnIsAvailable = (items: AppointmentRecord[], reference: AppointmentRecord, date: string, editingKey?: string | null) =>
  !isAestheticSpecialty(specialtyFromDetail(reference.detail)) && reference.status === "Finalizada" && reference.consultationType !== "Retorno" &&
  isInReturnWindow(reference.date, date) &&
  !returnBenefitTaken(items, reference, isSameReturnCare, item => appointmentKey(item) === editingKey);
const eligibleReturnReferences = (items: AppointmentRecord[], referenceDate = currentLocalDateKey()) => {
  const completedConsultations = items
    .filter(item =>
      item.status === "Finalizada" &&
      item.consultationType !== "Retorno" &&
      item.date <= referenceDate &&
      returnWindow(item.date).lastDate >= referenceDate
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  const listedPatientsAndSpecialties = new Set<string>();
  const consumedReferences = new Set<AppointmentRecord>();
  if (completedConsultations.length) {
    const byId = new Map<AppointmentRecord["patientId"], AppointmentRecord[]>();
    const byName = new Map<string, AppointmentRecord[]>();
    const withoutIdByName = new Map<string, AppointmentRecord[]>();
    const order = new Map(items.map((item, index) => [item, index]));
    for (const item of items) {
      const name = normalizeLookupValue(item.patient);
      const named = byName.get(name) ?? [];
      named.push(item);
      byName.set(name, named);
      if (item.patientId) {
        const identified = byId.get(item.patientId) ?? [];
        identified.push(item);
        byId.set(item.patientId, identified);
      } else {
        const legacy = withoutIdByName.get(name) ?? [];
        legacy.push(item);
        withoutIdByName.set(name, legacy);
      }
    }
    for (const visit of items) {
      if (!returnUsesBenefit(visit)) continue;
      const name = normalizeLookupValue(visit.patient);
      const candidates = visit.patientId
        ? [...(byId.get(visit.patientId) ?? []), ...(withoutIdByName.get(name) ?? [])]
          .sort((left, right) => order.get(left)! - order.get(right)!)
        : byName.get(name) ?? [];
      const origin = returnOrigin(candidates, visit, isSameReturnCare);
      if (origin) consumedReferences.add(origin);
    }
  }

  return completedConsultations.flatMap(reference => {
    const eligibilityKey = `${reference.patientId || normalizeLookupValue(reference.patient)}::${normalizeLookupValue(reference.detail)}`;
    if (listedPatientsAndSpecialties.has(eligibilityKey)) return [];
    const { firstDate, lastDate: deadline } = returnWindow(reference.date);
    if (consumedReferences.has(reference) || !isInReturnWindow(reference.date, referenceDate < firstDate ? firstDate : referenceDate)) return [];

    listedPatientsAndSpecialties.add(eligibilityKey);
    return [{
      patientName: reference.patient,
      reference,
      deadline,
      daysRemaining: calendarDaysBetween(referenceDate, deadline),
    }];
  });
};
type PatientRecord = { id?: string; marketingBirthdayContact?: boolean; marketingCampaignContact?: boolean; sex?: string; maritalStatus?: string; preferredPlan?: string; registrationNumber?: number; acquisitionSource?: string; name: string; phone: string; cpf: string; rg?: string; passport?: string; nationality?: string; email?: string; birthDate?: string; createdAt?: string; registeredByProfessional?: string; registeredByUserEmail?: string; googleAdOrigin: "Sim" | "Não"; zipCode: string; street: string; number: string; complement: string; neighborhood: string; city: string; state: string; guardianName: string; guardianRelationship: string; guardianPhone: string; guardianCpf: string };
const prescriptionPatientAddress = (patient: PatientRecord) => {
  const streetLine = [patient.street?.trim(), patient.number?.trim()].filter(Boolean).join(", ");
  return [
    streetLine,
    patient.complement?.trim(),
    patient.neighborhood?.trim() ? `Bairro ${patient.neighborhood.trim()}` : "",
    [patient.city?.trim(), patient.state?.trim()].filter(Boolean).join("/"),
    patient.zipCode?.trim() ? `CEP ${patient.zipCode.trim()}` : "",
  ].filter(Boolean).join(" - ");
};
type ProfessionalRecord = { id: number; name: string; cpf: string; rg: string; birthDate: string; phone: string; email: string; isDoctor: boolean; professionalType: "Funcionário da clínica" | "Prestador de serviço"; clinicRole: string; serviceProvided: string; council: string; registration: string; graduation?: string; specializations?: string; specialty: string; practiceSpecialty: string; zipCode: string; street: string; number: string; complement: string; neighborhood: string; city: string; state: string; active: boolean };
type ClinicStatePayload = {
  agendaBooking?: { key: string; professionalId: number };
  attendanceFinalization: { mode?: "save-evolution" | "finalize-historical"; key: string; evolution: string; previousEvolution: string; audit: MedicalAuditRecord };
  appointments: AppointmentRecord[];
  appointmentReplacement: { previousKey: string; nextKey: string };
  externalPaymentConfirmation: ExternalPaymentConfirmation;
  professionalPaymentRegistration: { key: string; value: number; previous: number };
  appointmentScheduleChanges: AppointmentScheduleChange[];
  patients: PatientRecord[];
  professionals: ProfessionalRecord[];
  users: UserAccount[];
  scheduleBlocks: ScheduleBlock[];
  administrativeAudits: Record<string, AdministrativeAuditRecord[]>;
  savedMedicalNotes: Record<string, string>;
  medicalEvolutions: Record<string, MedicalEvolutionRecord[]>;
  medicalPrescriptions: Record<string, MedicalPrescriptionRecord[]>;
  prescriptionSpecialties: Record<string, string[]>;
  medicalAudits: MedicalAuditRecord[];
  clinicDetails: ClinicDetails;
  configItems: Record<string, SettingItem[]>;
  consultationIntervals: ConsultationIntervals;
  weeklySchedules: WeeklySchedules;
  pricingRules: PricingRule[];
  transferRules: ProfessionalTransferRule[];
  inventoryMaterials: InventoryMaterial[];
  inventoryMovements: InventoryMovement[];
  inventoryPriceAdjustments: InventoryPriceAdjustment[];
  inventoryRequests: InventoryRequest[];
  loadMapAssets: LoadMapAsset[];
};
const initialInventoryMaterials: InventoryMaterial[] = [];
const initialLoadMapAssets: LoadMapAsset[] = [];
type MedicalAuditRecord = { id: number; consultationKey: string; patient: string; consultationDate: string; consultationTime: string; timestamp: string; changedBy: string; userName: string; professionalName: string; specialty: string; action: string };
type MedicalEvolutionRecord = { text: string; timestamp: string; professionalName: string; council: string; registration: string; specialty: string; lastEditedAt?: string; lastEditedBy?: string; lastEditedProfessionalName?: string };
type AdministrativeAuditRecord = { title: string; detail: string; user: string; when: string };
const emptyProfessional: Omit<ProfessionalRecord, "id" | "active"> = { graduation: "", specializations: "", name: "", cpf: "", rg: "", birthDate: "", phone: "", email: "", isDoctor: false, professionalType: "Prestador de serviço", clinicRole: "", serviceProvided: "", council: "", registration: "", specialty: "", practiceSpecialty: "", zipCode: "", street: "", number: "", complement: "", neighborhood: "", city: "", state: "MG" };

const views: Record<View, { title: string; subtitle: string }> = {
  "Painel Vivaclin": { title: "Bom dia, Júber!", subtitle: "Acompanhe o movimento da clínica hoje." },
  "Fila de Atendimento": { title: "Fila de Atendimento", subtitle: "Pacientes aguardando e em atendimento neste momento." },
  "Prontuários": { title: "Prontuários", subtitle: "Registros clínicos dos pacientes vinculados aos seus atendimentos." },
  "Agenda do Dia": { title: "Agenda do Dia", subtitle: "Visão consolidada dos horários e profissionais." },
  "Check-in": { title: "Check-in", subtitle: "Registre a chegada e a situação financeira do paciente." },
  "Confirmar Presença": { title: "Confirmar Presença", subtitle: "Confirme consultas agendadas, remarcadas ou atrasadas." },
  "Retornos": { title: "Retornos", subtitle: "Controle de retornos gratuitos e autorizações excepcionais." },
  "Histórico": { title: "Histórico de Atendimentos", subtitle: "Consulte atendimentos por paciente, telefone, CPF ou período." },
  "Consultas": { title: "Consultas", subtitle: "Cadastre, edite e acompanhe todas as consultas." },
  "Pacientes": { title: "Cadastro de Pacientes", subtitle: "Dados essenciais, contatos e histórico clínico-administrativo." },
  "Financeiro": { title: "Painel Financeiro", subtitle: "Recebimentos, pendências e produtividade da clínica." },
  "Procedimentos e Exames": { title: "Procedimentos e Exames", subtitle: "Acompanhe pedidos clínicos, materiais solicitados, execução e faturamento." },
  "Almoxarifado": { title: "Farmácia e Almoxarifado", subtitle: "Visão gerencial dos estoques separados e dos bens patrimoniados." },
  "Estoque de Materiais": { title: "Estoque de Materiais", subtitle: "Controle separado de saldos, lotes, validade, valores e movimentações por setor." },
  "Mapa de Carga": { title: "Mapa de Carga", subtitle: "Controle bens patrimoniados por localização, responsável e estado de conservação." },
  "Pendências de Pagamento": { title: "Pendências de Pagamento", subtitle: "Consulte e regularize pagamentos não efetuados no check-in." },
  "Bloquear Agenda": { title: "Bloquear Agenda", subtitle: "Crie bloqueios integrais, parciais ou por período." },
  "Configurações": { title: "Configurações", subtitle: "Especialidades, convênios, pagamentos, valores e repasses." },
  "Estatísticas de Marketing": { title: "Estatísticas de Marketing", subtitle: "Indicadores quantitativos de captação, especialidades, comparecimento, faltas e desmarcações." },
  "Usuários": { title: "Usuários e Perfis", subtitle: "Gerencie acessos de administradores, gerentes, usuários e profissionais." },
  "Auditoria": { title: "Auditoria", subtitle: "Rastreabilidade das ações realizadas nos módulos do sistema." },
  "Pacientes atendidos": { title: "Pacientes atendidos", subtitle: "Atendimentos concluídos por profissional." },
  "Notificações": { title: "Notificações", subtitle: "Histórico de eventos da agenda." },
  "Estatísticas do profissional": { title: "Estatísticas do profissional", subtitle: "Atendimentos e cancelamentos no período." },
  "Manual do Sistema": { title: "Manual do Sistema", subtitle: "Orientações completas para utilizar a Vivaclin Saúde." },
};

const normalizeApplicationView = (value: string): View => {
  if (value === "Estoque / Mapa Carga" || value === "Estoque / Mapa-Carga" || value === "Estoque e Mapa-Carga") return "Almoxarifado";
  return Object.prototype.hasOwnProperty.call(views, value) ? value as View : "Painel Vivaclin";
};

function Status({ children, tone = "gray" }: { children: React.ReactNode; tone?: string }) {
  return <span className={`status status-${tone}`}><i />{children}</span>;
}

class ModuleErrorBoundary extends Component<{
  children: React.ReactNode;
  resetKey: string;
  onReturn: () => void;
}, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    void fetch("/api/client-errors", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        module: this.props.resetKey,
        message: error.message.slice(0, 500),
        componentStack: info.componentStack?.slice(0, 2_000) || "",
      }),
    }).catch(() => undefined);
  }

  componentDidUpdate(previousProps: Readonly<{ resetKey: string }>) {
    if (this.state.hasError && previousProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return <section className="panel module-panel module-error" role="alert">
      <span>!</span>
      <div><h2>Não foi possível abrir este módulo</h2><p>O sistema preservou os dados e impediu que a tela ficasse em branco.</p></div>
      <button type="button" className="primary" onClick={this.props.onReturn}>Voltar ao Painel Vivaclin</button>
      <button type="button" className="secondary" onClick={() => window.location.reload()}>Recarregar o sistema</button>
    </section>;
  }
}

export default function ClinicSystem() {
  const [authenticatedUser, setAuthenticatedUser] = useState<AuthenticatedUser | null>();
  const [rememberedUsername, setRememberedUsername] = useState("");

  useEffect(() => {
    Promise.resolve().then(() => {
      setRememberedUsername(window.localStorage.getItem("vivaclin_remembered_user") ?? "");
    });
    fetch("/api/auth/session", { credentials: "same-origin" })
      .then(async response => response.ok ? (await response.json()).user as AuthenticatedUser : null)
      .then(setAuthenticatedUser)
      .catch(() => setAuthenticatedUser(null));
  }, []);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => undefined);
    setAuthenticatedUser(null);
  };

  if (authenticatedUser === undefined) return <AuthLoading />;
  if (!authenticatedUser) {
    return (
      <LoginScreen
        key={rememberedUsername}
        rememberedUsername={rememberedUsername}
        onAuthenticated={setAuthenticatedUser}
      />
    );
  }
  if (authenticatedUser.mustChangePassword) {
    return (
      <PasswordChangeScreen
        user={authenticatedUser}
        onChanged={setAuthenticatedUser}
        onLogout={logout}
      />
    );
  }

  return <ClinicApplication key={authenticatedUser.username} authenticatedUser={authenticatedUser} onLogout={logout} />;
}

function AuthBrand() {
  return (
    <div className="auth-brand">
      <span>V</span>
      <div><strong>Viva<em>clin</em></strong><small>SAÚDE</small></div>
    </div>
  );
}

function AuthLoading() {
  return (
    <main className="auth-screen">
      <section className="auth-card auth-loading" aria-live="polite">
        <AuthBrand />
        <span className="auth-spinner" />
        <p>Verificando acesso seguro…</p>
      </section>
    </main>
  );
}

function LoginScreen({
  rememberedUsername,
  onAuthenticated,
}: {
  rememberedUsername: string;
  onAuthenticated: (user: AuthenticatedUser) => void;
}) {
  const [username, setUsername] = useState(rememberedUsername);
  const [password, setPassword] = useState("");
  const [rememberUser, setRememberUser] = useState(Boolean(rememberedUsername));
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [previewAccessAvailable, setPreviewAccessAvailable] = useState(false);

  useEffect(() => {
    fetch("/api/auth/preview-access", { cache: "no-store" })
      .then(async response => response.ok ? await response.json() as { available?: boolean } : null)
      .then(result => setPreviewAccessAvailable(result?.available === true))
      .catch(() => setPreviewAccessAvailable(false));
  }, []);

  const openPreviewProfile = async (role: "Administrador" | "AdministradorMedico" | "Profissional" | "Marketing") => {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/preview-access", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role }) });
      const result = await response.json() as { user?: AuthenticatedUser; error?: string };
      if (!response.ok || !result.user) throw new Error(result.error || "Não foi possível abrir o perfil de teste.");
      onAuthenticated(result.user);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível abrir o perfil de teste.");
    } finally { setBusy(false); }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const result = await response.json() as {
        user?: AuthenticatedUser;
        error?: string;
        reference?: string;
      };
      if (!response.ok || !result.user) {
        const reference = result.reference
          ? ` Referência: ${result.reference}.`
          : "";
        setError(`${result.error ?? "Não foi possível entrar no sistema."}${reference}`);
        return;
      }
      if (rememberUser) window.localStorage.setItem("vivaclin_remembered_user", username.trim());
      else window.localStorage.removeItem("vivaclin_remembered_user");
      onAuthenticated(result.user);
    } catch {
      setError("Não foi possível acessar o sistema. Tente novamente.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <PortalAccessLayout portal="admin" variant="login"
      eyebrow="GESTÃO CLÍNICA INTEGRADA"
      title="Cuidado organizado, atendimento mais humano."
      description="Acesse a agenda, os atendimentos e a gestão da Vivaclin em um ambiente protegido."
      storyFooter="Vivaclin Saúde • Contagem/MG">
          <form className="auth-form" onSubmit={submit}>
          <span className="auth-lock">✓</span>
          <small>ACESSO AO SISTEMA</small>
          <h2>Bem-vindo à Vivaclin</h2>
          <p>Informe seu e-mail e sua senha para continuar.</p>
          <label>E-mail
            <input
              autoComplete="username"
              value={username}
              onChange={event => setUsername(event.target.value)}
              placeholder="nome@dominio.com.br"
              required
            />
          </label>
          <label>Senha
            <span className="password-field">
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={event => setPassword(event.target.value)}
                placeholder="Digite sua senha"
                required
              />
              <button type="button" onClick={() => setShowPassword(current => !current)}>
                {showPassword ? "Ocultar" : "Mostrar"}
              </button>
            </span>
          </label>
          <label className="remember-user">
            <input
              type="checkbox"
              checked={rememberUser}
              onChange={event => setRememberUser(event.target.checked)}
            />
            <span>Lembrar usuário</span>
          </label>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="auth-submit" type="submit" disabled={busy}>
            {busy ? "Aguarde…" : "Entrar"}
          </button>
          {previewAccessAvailable && <section className="preview-access-box"><small>ACESSO DE HOMOLOGAÇÃO</small><b>Teste sem informar senha</b><span>Escolha o perfil que deseja conferir nesta prévia privada.</span><div><button type="button" disabled={busy} onClick={() => void openPreviewProfile("Administrador")}>Entrar como Administrador</button><button type="button" disabled={busy} onClick={() => void openPreviewProfile("AdministradorMedico")}>Entrar como Médico Administrador</button><button type="button" disabled={busy} onClick={() => void openPreviewProfile("Profissional")}>Entrar como Médico</button><button type="button" disabled={busy} onClick={() => void openPreviewProfile("Marketing")}>Ver painel de Marketing</button></div></section>}
          <p className="auth-admin-reset"><b>Esqueceu a senha?</b> Solicite ao Administrador do sistema a geração de uma nova senha provisória.</p>
          <small className="auth-privacy">A opção “Lembrar usuário” não armazena sua senha.</small>
          </form>
    </PortalAccessLayout>
  );
}

function PasswordChangeScreen({
  user,
  onChanged,
  onLogout,
}: {
  user: AuthenticatedUser;
  onChanged: (user: AuthenticatedUser) => void;
  onLogout: () => void;
}) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmation }),
      });
      const result = await response.json() as { user?: AuthenticatedUser; error?: string };
      if (!response.ok || !result.user) {
        setError(result.error ?? "Não foi possível alterar a senha.");
        return;
      }
      onChanged(result.user);
    } catch {
      setError("Não foi possível alterar a senha. Tente novamente.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-screen password-change-screen">
      <section className="auth-card password-change-card">
        <AuthBrand />
        <small>PRIMEIRO ACESSO</small>
        <h1>Crie sua nova senha</h1>
        <p>Olá, {user.name}. Por segurança, substitua a senha inicial antes de entrar no sistema.</p>
        <form onSubmit={submit}>
          <label>Nova senha
            <input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              required
            />
          </label>
          <label>Confirmar nova senha
            <input
              type="password"
              autoComplete="new-password"
              value={confirmation}
              onChange={event => setConfirmation(event.target.value)}
              required
            />
          </label>
          <div className="password-rules">
            <b>A nova senha deve ter:</b>
            <span>8 ou mais caracteres</span>
            <span>Letra maiúscula e minúscula</span>
            <span>Vogal, número e caractere especial</span>
          </div>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="auth-submit" type="submit" disabled={busy}>
            {busy ? "Salvando…" : "Salvar nova senha"}
          </button>
          <button className="auth-cancel" type="button" onClick={onLogout}>Sair</button>
        </form>
      </section>
    </main>
  );
}

function ClinicApplication({
  authenticatedUser,
  onLogout,
}: {
  authenticatedUser: AuthenticatedUser;
  onLogout: () => void;
}) {
  const isPreviewSession = /^(?:administrador|medico|medico\.administrador|marketing)\.preview@vivaclinsaude\.com\.br$/i.test(authenticatedUser.username);
  const [{ view, selectedMedicalAppointmentKey, appointmentToEdit, returnBookingReference, globalPatientSelection, bookingPatient, agendaBooking, agendaReturn }, setNavigation] = useState<{
    view: View;
    selectedMedicalAppointmentKey: string | null;
    appointmentToEdit?: AppointmentRecord;
    returnBookingReference?: AppointmentRecord;
    globalPatientSelection?: { name: string; key: string };
    bookingPatient?: PatientRecord;
    agendaBooking?: AgendaSelection;
    agendaReturn?: Pick<AgendaSelection, "date" | "professionalId">;
  }>({ view: "Painel Vivaclin", selectedMedicalAppointmentKey: null });
  const setView = (nextView: View, appointmentKey: string | null = null) => {
    setNavigation({ view: nextView, selectedMedicalAppointmentKey: appointmentKey });
  };
  const navigateToAgendaBooking = (agendaBooking: AgendaSelection) => {
    setNavigation({ view: "Consultas", selectedMedicalAppointmentKey: null, agendaBooking });
  };
  const returnToAgenda = (agendaReturn: Pick<AgendaSelection, "date" | "professionalId">) => {
    setNavigation({ view: "Agenda do Dia", selectedMedicalAppointmentKey: null, agendaReturn });
  };
  const openPatientBooking = (patient: PatientRecord) => {
    setNavigation({ view: "Consultas", selectedMedicalAppointmentKey: null, bookingPatient: patient });
  };
  const openAppointmentEditor = (appointment: AppointmentRecord) => {
    setNavigation({ view: "Consultas", selectedMedicalAppointmentKey: null, appointmentToEdit: appointment });
  };
  const openReturnEditor = (reference: AppointmentRecord) => {
    setNavigation({ view: "Consultas", selectedMedicalAppointmentKey: null, returnBookingReference: reference });
  };
  const setSelectedMedicalAppointmentKey = (appointmentKey: string | null) => {
    setNavigation(current => ({ ...current, selectedMedicalAppointmentKey: appointmentKey }));
  };
  const [mobile, setMobile] = useState(false);
  const [query, setQuery] = useState("");
  const [globalPatientKey, setGlobalPatientKey] = useState("");
  const [globalSearchFocused, setGlobalSearchFocused] = useState(false);
  const [notice, setNotice] = useState("");
  const flash = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2600);
  }, []);
  useEffect(() => {
    let noticeTimer: number | undefined;
    const readSession = window.setTimeout(() => {
      if (window.sessionStorage.getItem("vivaclin-finalized-appointment-corrected") === "1") {
        window.sessionStorage.removeItem("vivaclin-finalized-appointment-corrected");
        setNavigation({ view: "Consultas", selectedMedicalAppointmentKey: null });
        setNotice("Correção salva. Consulta mantida como finalizada.");
      }
      const linkedAppointmentKey = window.sessionStorage.getItem("vivaclin-clinical-relink-completed");
      if (linkedAppointmentKey) {
        window.sessionStorage.removeItem("vivaclin-clinical-relink-completed");
        setNavigation({ view: "Prontuários", selectedMedicalAppointmentKey: linkedAppointmentKey === "1" ? null : linkedAppointmentKey });
        setNotice("Evolução vinculada ao prontuário.");
        noticeTimer = window.setTimeout(() => setNotice(""), 5000);
      } else if (window.sessionStorage.getItem("vivaclin-restore-completed") === "1") {
        window.sessionStorage.removeItem("vivaclin-restore-completed");
        setNotice("Recuperação concluída e registrada na auditoria.");
        noticeTimer = window.setTimeout(() => setNotice(""), 5000);
      }
    }, 0);
    return () => {
      window.clearTimeout(readSession);
      window.clearTimeout(noticeTimer);
    };
  }, []);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsRead, setNotificationsRead] = useState(false);
  const [, setCheckins] = useState<Record<string, string>>({});
  const [appointmentList, setAppointmentList] = useState<AppointmentRecord[]>([]);
  const [appointmentScheduleChanges, setAppointmentScheduleChanges] = useState<AppointmentScheduleChange[]>([]);
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [professionals, setProfessionals] = useState<ProfessionalRecord[]>([]);
  const [users, setUsers] = useState<UserAccount[]>(initialUsers);
  const [scheduleBlocks, setScheduleBlocks] = useState<ScheduleBlock[]>([]);
  const [administrativeAudits, setAdministrativeAudits] = useState<Record<string, AdministrativeAuditRecord[]>>({ "Consultas e agenda": [], "Usuários e permissões": [] });
  const [savedMedicalNotes, setSavedMedicalNotes] = useState<Record<string, string>>({});
  const [medicalEvolutions, setMedicalEvolutions] = useState<Record<string, MedicalEvolutionRecord[]>>({});
  const [medicalPrescriptions, setMedicalPrescriptions] = useState<Record<string, MedicalPrescriptionRecord[]>>({});
  const [medicalAudits, setMedicalAudits] = useState<MedicalAuditRecord[]>([]);
  const [clinicDetails, setClinicDetails] = useState(defaultClinicDetails);
  const [configItems, setConfigItems] = useState<Record<string, SettingItem[]>>(defaultConfigItems);
  const [weeklySchedules, setWeeklySchedules] = useState<WeeklySchedules>({});
  const [consultationIntervals, setConsultationIntervals] = useState<ConsultationIntervals>(defaultConsultationIntervals);
  const [pricingRules, setPricingRules] = useState<PricingRule[]>(() => withApprovedPrivateAdjustments(defaultPricingRules));
  const [transferRules, setTransferRules] = useState<ProfessionalTransferRule[]>(defaultTransferRules);
  const [professionalPayments, setProfessionalPayments] = useState<Record<string, number>>({});
  const [inventoryMaterials, setInventoryMaterials] = useState<InventoryMaterial[]>(initialInventoryMaterials);
  const [inventoryMovements, setInventoryMovements] = useState<InventoryMovement[]>([]);
  const [inventoryPriceAdjustments, setInventoryPriceAdjustments] = useState<InventoryPriceAdjustment[]>([]);
  const [inventoryRequests, setInventoryRequests] = useState<InventoryRequest[]>([]);
  const [loadMapAssets, setLoadMapAssets] = useState<LoadMapAsset[]>(initialLoadMapAssets);
  const [marketingAcquisitionStatistics, setMarketingAcquisitionStatistics] = useState<MarketingAcquisitionStatistics | null>(null);
  const [prescriptionSpecialties, setPrescriptionSpecialties] = useState<Record<string, string[]>>({});
  const [dataReady, setDataReady] = useState(false);
  const [clinicLoadFailed, setClinicLoadFailed] = useState(false);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const savedAutosaveState = useRef<Partial<ClinicStatePayload> | null>(null);
  // Appointments, patients, pricing, professionals, users and blocks have explicit
  // saves. Never send an old copy of them from the generic autosave.
  const autosaveState = { administrativeAudits, configItems, consultationIntervals, transferRules, inventoryMaterials, inventoryMovements, inventoryPriceAdjustments, inventoryRequests, loadMapAssets };
  const latestAutosaveState = useRef<Partial<ClinicStatePayload>>(autosaveState);
  useLayoutEffect(() => { latestAutosaveState.current = autosaveState; });
  const syncGate = useRef(new ClinicSyncGate());
  const clinicStateVersion = useRef<string | undefined>(undefined);
  const activeClinicRead = useRef<AbortController | null>(null);
  const clinicMounted = useRef(false);
  const clinicLoaded = useRef(false);
  const lastFullClinicRead = useRef(0);
  const lastClinicAttempt = useRef(0);
  const syncAfterWrite = useRef<number | undefined>(undefined);
  const refreshClinicRef = useRef<(force?: boolean, discard?: boolean) => Promise<void>>(async () => {});
  const [syncStatus, setSyncStatus] = useState<"loading" | "current" | "pending" | "offline">("loading");
  const [lastClinicSync, setLastClinicSync] = useState("");
  const beginClinicWrite = useCallback(() => {
    syncGate.current.beginWrite();
    activeClinicRead.current?.abort();
    setSyncStatus("pending");
  }, []);
  const finishClinicWrite = useCallback(() => {
    syncGate.current.finishWrite();
    if (!clinicMounted.current || syncGate.current.writing) return;
    window.clearTimeout(syncAfterWrite.current);
    syncAfterWrite.current = window.setTimeout(() => { void refreshClinicRef.current(true); }, 300);
  }, []);
  const reflectInvoicePayment = (invoice: PlanInvoice) => {
    const consultations = new Map(invoice.lines.filter(line => line.source === "consulta").map(line => [line.reference, invoice]));
    const requests = new Set(invoice.lines.filter(line => line.source === "pedido").map(line => line.reference));
    const updateAppointments = (current: AppointmentRecord[]) => applyInvoiceConsultationPayments(current, consultations);
    const updateRequests = (current: InventoryRequest[]): InventoryRequest[] => current.map(item =>
      requests.has(item.id) ? { ...item, billingStatus: "Fechado" } : item);
    const baseline = savedAutosaveState.current;
    if (baseline?.appointments) baseline.appointments = updateAppointments(baseline.appointments);
    if (baseline?.inventoryRequests) baseline.inventoryRequests = updateRequests(baseline.inventoryRequests);
    setAppointmentList(updateAppointments);
    setInventoryRequests(updateRequests);
  };

  const persistClinicState = useCallback((payload: Partial<ClinicStatePayload>, changedOnly = false) => {
    const expectedVersion = payload.agendaBooking ? undefined : clinicStateVersion.current;
    beginClinicWrite();
    const queuedSave = saveQueue.current.catch(() => undefined).then(async () => {
      const saved = savedAutosaveState.current;
      // Pricing is saved explicitly after each action. A queued autosave from an
      // older render must never restore a deleted or edited pricing rule.
      const changes = changedOnly
        ? Object.fromEntries(Object.entries(payload).filter(([field, value]) =>
          field !== "pricingRules" && sameClinicValue(latestAutosaveState.current[field as keyof ClinicStatePayload], value) &&
          !sameClinicValue(saved?.[field as keyof ClinicStatePayload], value)))
        : payload;
      if (!Object.keys(changes).length) return;
      const agenda = payload.agendaBooking;
      const requestBody = agenda ? {
        agendaBooking: agenda,
        appointments: payload.appointments?.filter(item => medicalRecordStorageKey(item) === agenda.key),
      } : changes;
      const response = await fetch("/api/clinic-state", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", ...(expectedVersion ? { "x-vivaclin-state-version": expectedVersion } : {}) },
        body: JSON.stringify(requestBody),
      });
      const result = await response.json().catch(() => null) as { error?: string; saved?: boolean; updatedAt?: string | null; lateReturnAudits?: AdministrativeAuditRecord[] } | null;
      if (!response.ok || result?.saved !== true) {
        throw new Error(result?.error || "Não foi possível gravar os dados no banco.");
      }
      if (result.updatedAt !== undefined) clinicStateVersion.current = clinicVersionToken(result.updatedAt);
      const audits = result.lateReturnAudits;
      if (audits?.length) {
        setAdministrativeAudits(current => ({
          ...current,
          "Consultas e agenda": [...audits, ...(current["Consultas e agenda"] || [])],
        }));
      }
      if (saved) {
        Object.assign(saved, changes);
        delete saved.agendaBooking;
      }
    }).finally(finishClinicWrite);
    saveQueue.current = queuedSave.catch(() => undefined);
    return queuedSave;
  }, [beginClinicWrite, finishClinicWrite]);

  const persistPatient = useCallback((patient: PatientRecord, previousName?: string) => {
    beginClinicWrite();
    let confirmedPatient: PatientRecord | undefined;
    const queuedSave = saveQueue.current.catch(() => undefined).then(async () => {
      confirmedPatient = await savePatientWithRetry({ patient, previousName });
    }).finally(finishClinicWrite);
    saveQueue.current = queuedSave.catch(() => undefined);
    return queuedSave.then(() => confirmedPatient as PatientRecord);
  }, [beginClinicWrite, finishClinicWrite]);


  type ClinicReadPayload = Partial<ClinicStatePayload> & { professionalPayments?: Record<string, number>; marketingAcquisitionStatistics?: MarketingAcquisitionStatistics };
  const applyRemoteClinicState = useCallback((state: ClinicReadPayload | null | undefined) => {
    const accept = <T,>(key: string, setter: Dispatch<SetStateAction<T>>, value: NoInfer<T>) => {
      if (savedAutosaveState.current) Object.assign(savedAutosaveState.current, { [key]: value });
      setter(previous => sameClinicValue(previous, value) ? previous : value);
    };
    if (state?.appointments) {
      const normalizedAppointments = deduplicateAppointments(state.appointments.map(appointment => {
      const normalizedAppointment = normalizeAppointmentForDisplay(appointment) as AppointmentRecord;
      const status = normalizeAppointmentWorkflowStatus(normalizedAppointment.status);
      return {
        ...normalizedAppointment,
        status,
        tone: appointmentStatusTone(status),
      };
      }));
      accept("appointments", setAppointmentList, normalizedAppointments);
    }
    if (Array.isArray(state?.appointmentScheduleChanges)) accept("appointmentScheduleChanges", setAppointmentScheduleChanges, state.appointmentScheduleChanges);
    if (state?.patients) accept("patients", setPatients, state.patients);
    if (state?.professionals) {
      const normalizedProfessionals = state.professionals.map(professional => {
      const normalizedProfessional = {
        ...professional,
        clinicRole: normalizeInventoryClinicFunction(professional.clinicRole) || (typeof professional.clinicRole === "string" ? professional.clinicRole : ""),
      };
      return normalizedProfessional;
      });
      accept("professionals", setProfessionals, normalizedProfessionals);
    }
    if (state?.users) accept("users", setUsers, state.users.map(user => ({
      ...user,
      clinicFunction: normalizeInventoryClinicFunction(user.clinicFunction) || undefined,
    })));
    if (Array.isArray(state?.scheduleBlocks)) {
      accept("scheduleBlocks", setScheduleBlocks, state.scheduleBlocks.map(block => ({
        ...block,
        status: block.status ?? "Bloqueada",
        timeZone: block.timeZone ?? "America/Sao_Paulo",
        recurrence: block.recurrence ?? "none",
        recurrenceInterval: block.recurrenceInterval ?? 1,
        recurrenceUnit: block.recurrenceUnit ?? "week",
        recurrenceWeekdays: block.recurrenceWeekdays ?? [],
        recurrenceEndDate: block.recurrenceEndDate ?? "",
        unlockedRanges: Array.isArray(block.unlockedRanges) ? block.unlockedRanges : [],
      })));
    }
    if (state?.administrativeAudits && typeof state.administrativeAudits === "object") {
      accept("administrativeAudits", setAdministrativeAudits, state.administrativeAudits);
    }
    if (state?.savedMedicalNotes && typeof state.savedMedicalNotes === "object") accept("savedMedicalNotes", setSavedMedicalNotes, state.savedMedicalNotes);
    if (state?.medicalEvolutions && typeof state.medicalEvolutions === "object") accept("medicalEvolutions", setMedicalEvolutions, state.medicalEvolutions);
    if (state?.medicalPrescriptions && typeof state.medicalPrescriptions === "object") accept("medicalPrescriptions", setMedicalPrescriptions, state.medicalPrescriptions);
    if (state?.prescriptionSpecialties && typeof state.prescriptionSpecialties === "object") accept("prescriptionSpecialties", setPrescriptionSpecialties, state.prescriptionSpecialties);
    if (Array.isArray(state?.medicalAudits)) accept("medicalAudits", setMedicalAudits, state.medicalAudits);
    accept("clinicDetails", setClinicDetails, normalizeClinicDetails(state?.clinicDetails));
    if (state?.configItems && typeof state.configItems === "object") accept("configItems", setConfigItems, mergeSpecialtyConfiguration(state.configItems));
    if (state?.weeklySchedules) accept("weeklySchedules", setWeeklySchedules, state.weeklySchedules);
    if (state?.consultationIntervals && typeof state.consultationIntervals === "object") {
      accept("consultationIntervals", setConsultationIntervals, normalizeConsultationSchedules(defaultConsultationIntervals, state.consultationIntervals));
    }
    if (Array.isArray(state?.pricingRules)) accept("pricingRules", setPricingRules, withApprovedPrivateAdjustments(state.pricingRules));
    if (Array.isArray(state?.transferRules)) accept("transferRules", setTransferRules, state.transferRules);
    accept("professionalPayments", setProfessionalPayments, state?.professionalPayments ?? {});
    if (state?.inventoryMaterials !== undefined) accept("inventoryMaterials", setInventoryMaterials, normalizeInventoryMaterials(state.inventoryMaterials, initialInventoryMaterials));
    if (state?.inventoryMovements !== undefined) accept("inventoryMovements", setInventoryMovements, normalizeInventoryMovements(state.inventoryMovements));
    if (state?.inventoryPriceAdjustments !== undefined) accept("inventoryPriceAdjustments", setInventoryPriceAdjustments, normalizeInventoryPriceAdjustments(state.inventoryPriceAdjustments));
    if (state?.inventoryRequests !== undefined) accept("inventoryRequests", setInventoryRequests, normalizeInventoryRequests(state.inventoryRequests));
    if (state?.loadMapAssets !== undefined) accept("loadMapAssets", setLoadMapAssets, normalizeLoadMapAssets(state.loadMapAssets, initialLoadMapAssets));
    if (state?.marketingAcquisitionStatistics) accept("marketingAcquisitionStatistics", setMarketingAcquisitionStatistics, state.marketingAcquisitionStatistics);
  }, []);

  const refreshClinicState = useCallback(async (force = false, discard = false) => {
    if (!clinicMounted.current || activeClinicRead.current || syncGate.current.writing) return;
    const dirty = () => hasUnsavedClinicFields(savedAutosaveState.current, latestAutosaveState.current);
    if (!discard && dirty()) { setSyncStatus("pending"); return; }
    const now = Date.now();
    if (!force && now - lastClinicAttempt.current < 1200) return;
    lastClinicAttempt.current = now;
    const initial = !clinicLoaded.current;
    const full = initial || force || now - lastFullClinicRead.current >= clinicFullSyncIntervalMs;
    const epoch = syncGate.current.epoch;
    const controller = new AbortController();
    activeClinicRead.current = controller;
    const deadline = window.setTimeout(() => controller.abort(), 30_000);
    try {
      const response = await fetch(initial ? "/api/clinic-state" : clinicSyncUrl(clinicStateVersion.current, full),
        { credentials: "same-origin", cache: "no-store", signal: controller.signal });
      if (response.status === 401 && clinicMounted.current && !controller.signal.aborted) { onLogout(); return; }
      if (!response.ok) throw new Error("CLINIC_STATE_LOAD_FAILED");
      const result = await response.json() as { payload?: ClinicReadPayload | null; updatedAt?: string | null; unchanged?: boolean };
      if (!clinicMounted.current || controller.signal.aborted || !syncGate.current.canApply(epoch, !discard && dirty())) return;
      if (result.updatedAt === undefined || (!result.unchanged && result.payload === undefined)) throw new Error("CLINIC_STATE_LOAD_FAILED");
      const version = clinicVersionToken(result.updatedAt);
      if (!version) throw new Error("CLINIC_STATE_LOAD_FAILED");
      if (!result.unchanged) {
        // Update the autosave baseline before rendering the server values, so the
        // refresh itself can never trigger another save or restore stale data.
        flushSync(() => {
          applyRemoteClinicState(result.payload);
          setDataReady(true);
          setClinicLoadFailed(false);
        });
        if (initial) savedAutosaveState.current = { ...latestAutosaveState.current };
        clinicLoaded.current = true;
        lastFullClinicRead.current = Date.now();
      }
      clinicStateVersion.current = version;
      syncGate.current.acceptedRead();
      setSyncStatus("current");
      setLastClinicSync(new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    } catch {
      if (clinicMounted.current && syncGate.current.epoch === epoch && !syncGate.current.writing) {
        if (initial) setClinicLoadFailed(true);
        setSyncStatus("offline");
      }
    } finally {
      window.clearTimeout(deadline);
      if (activeClinicRead.current === controller) activeClinicRead.current = null;
    }
  }, [applyRemoteClinicState, onLogout]);

  useEffect(() => {
    clinicMounted.current = true;
    refreshClinicRef.current = refreshClinicState;
    void refreshClinicState(true);
    const unbind = bindClinicSyncTriggers(force => {
      if (force && Date.now() - lastClinicAttempt.current < 1000) return;
      void refreshClinicState(force);
    });
    return () => {
      clinicMounted.current = false;
      unbind();
      activeClinicRead.current?.abort();
      activeClinicRead.current = null;
      window.clearTimeout(syncAfterWrite.current);
    };
  }, [refreshClinicState]);

  const manualClinicSync = () => {
    if (syncGate.current.writing) return;
    const dirty = hasUnsavedClinicFields(savedAutosaveState.current, latestAutosaveState.current);
    if (dirty && !window.confirm("Há alterações ainda não gravadas. Deseja descartá-las e carregar os dados do banco? Os formulários em edição serão mantidos.")) return;
    void refreshClinicState(true, dirty);
  };

  useEffect(() => {
    if (!dataReady || authenticatedUser.role === "Marketing") return;
    const current = latestAutosaveState.current;
    if (!savedAutosaveState.current) {
      savedAutosaveState.current = { ...current };
      return;
    }
    if (!hasUnsavedClinicFields(savedAutosaveState.current, current)) return;
    const timer = window.setTimeout(() => {
      void persistClinicState(current, true).catch(error => {
        setNotice(error instanceof Error ? error.message : "Não foi possível gravar os dados no banco.");
        window.setTimeout(() => setNotice(""), 4200);
      });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [administrativeAudits, configItems, consultationIntervals, transferRules, inventoryMaterials, inventoryMovements, inventoryPriceAdjustments, inventoryRequests, loadMapAssets, dataReady, authenticatedUser.role, persistClinicState]);
  const currentUser = authenticatedUser.name;
  const currentAccount = users.find(user =>
    user.email?.trim().toLocaleLowerCase("pt-BR") === authenticatedUser.username.trim().toLocaleLowerCase("pt-BR")
  ) ?? users.find(user => user.name === currentUser) ?? {
    initials: currentUser.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toLocaleUpperCase("pt-BR"),
    name: currentUser,
    email: authenticatedUser.username,
    role: authenticatedUser.role,
    active: true,
  };
  const currentRole = authenticatedUser.role === "Master" || currentAccount?.role === "Master"
    ? authenticatedUser.role
    : currentAccount?.role || "Usuário";
  const currentUserActive = currentAccount?.active ?? false;
  const isPreviewMedicalAdministrator = isPreviewSession && currentRole === "Administrador" &&
    (authenticatedUser.username.trim().toLocaleLowerCase("pt-BR") === "medico.administrador.preview@vivaclinsaude.com.br" || professionalNameMatches(currentUser, "Dra. Danielle Costa"));
  const matchedCurrentProfessional = professionals.find(professional =>
    (professional.active || isPreviewMedicalAdministrator) && professionalMatchesIdentity(professional, { name: currentUser, email: authenticatedUser.username })
  );
  const currentProfessional = isPreviewMedicalAdministrator && matchedCurrentProfessional
    ? { ...matchedCurrentProfessional, active: true, isDoctor: true, council: matchedCurrentProfessional.council || "CRM/MG", registration: matchedCurrentProfessional.registration || "000000 - HOMOLOGAÇÃO" }
    : matchedCurrentProfessional;
  const currentClinicFunction = normalizeInventoryClinicFunction(currentAccount.clinicFunction || currentProfessional?.clinicRole);
  const currentMedicalRecordScope = medicalRecordAccessScopeForRole(currentProfessional, currentRole);
  const accessContext = {
    role: currentRole,
    active: currentUserActive,
    medicalRecordScope: currentMedicalRecordScope,
    clinicFunction: currentClinicFunction,
    canRegisterExternalConsultations: currentRole === "Profissional" &&
      Boolean(externalConsultationDoctor(professionals, { name: currentUser, email: authenticatedUser.username })),
  };
  const [attendedAgendaProfessional, setAttendedAgendaProfessional] = useState<number>();
  const linkedDoctor = professionals.filter(item => item.active && normalizeLookupValue(item.email) === normalizeLookupValue(authenticatedUser.username));
  const canAccessAttendedPatients = currentUserActive && isAdministrativeRole(currentRole) && linkedDoctor.length === 1 && linkedDoctor[0].isDoctor && professionalHasRegisteredCrm(linkedDoctor[0]);
  const visibleMenu = menu.filter(item => item.label !== "Pacientes atendidos" && item.label !== "Notificações" && item.label !== "Estatísticas do profissional" && roleCanAccessView(item.label, accessContext));
  const defaultView = defaultViewForRole(accessContext);
  const requestedView = normalizeApplicationView(view);
  const agendaRelatedView = requestedView === "Notificações" || requestedView === "Estatísticas do profissional";
  const canAccessAgenda = roleCanAccessView("Agenda do Dia", accessContext);
  const effectiveView = (requestedView === "Pacientes atendidos" ? canAccessAttendedPatients : agendaRelatedView ? canAccessAgenda : roleCanAccessView(requestedView, accessContext))
    ? requestedView
    : defaultView ?? "Manual do Sistema";
  const canUseGlobalSearch = roleCanUseGlobalSearch(accessContext);
  const patientsByName = useMemo(() => {
    const directory = new Map<string, PatientRecord>();
    for (const patient of patients) {
      if (!directory.has(patient.name)) directory.set(patient.name, patient);
    }
    return directory;
  }, [patients]);
  const filtered = useMemo(() => query.trim() ? appointmentList.filter(appointment =>
    appointmentMatchesGlobalSearch(
      appointment,
      patientsByName.get(appointment.patient),
      query,
    )
  ) : appointmentList, [query, appointmentList, patientsByName]);
  const globalPatientResults = useMemo(() => query.trim()
    ? searchPatientDirectory(patients, query).slice(0, 5)
    : [], [query, patients]);
  const globalAppointmentResults = useMemo(() =>
    query.trim() && !globalPatientResults.some(patient => normalizeLookupValue(patient.name) === normalizeLookupValue(query))
      ? filtered.slice(0, 5) : [], [query, filtered, globalPatientResults]);
  const openGlobalPatient = (patient: PatientRecord) => {
    setQuery(patient.name);
    setGlobalPatientKey(patientDirectoryKey(patient));
    setNavigation({ view: "Pacientes", selectedMedicalAppointmentKey: null, globalPatientSelection: { name: patient.name, key: patientDirectoryKey(patient) } });
    setGlobalSearchFocused(false);
  };
  const openGlobalAppointment = (appointment: AppointmentRecord) => {
    setQuery(appointment.patient);
    setGlobalPatientKey("");
    setView("Consultas");
    setGlobalSearchFocused(false);
  };
  const todayQueueDate = currentLocalDateKey();
  const queueCount = appointmentList.filter(item => {
    const isInQueue = item.status === "Aguardando Atendimento" || item.status === "Em atendimento";
    return item.date === todayQueueDate && isInQueue && queueAppointmentMatchesAccess({
      role: currentRole,
      assignedProfessional: professionalFromDetail(item.detail),
      specialty: specialtyFromDetail(item.detail),
      activeProfessionalName: currentProfessional?.name,
    });
  }).length;
  const pendingPaymentCount = appointmentList.filter(item => item.status === "Finalizada" && !isExternalConsultation(item) && item.price > 0 && !item.paid).length;
  const tomorrowQueueDate = addDays(todayQueueDate, 1);
  const confirmationCount = appointmentList.filter(item => item.status === "Agendada" && item.date >= todayQueueDate && item.date <= tomorrowQueueDate).length;
  const needsUpcomingReturns = effectiveView === "Painel Vivaclin" || (currentRole !== "Marketing" && currentRole !== "Profissional");
  const upcomingReturns = needsUpcomingReturns
    ? eligibleReturnReferences(appointmentList, todayQueueDate)
      .filter(item => item.daysRemaining <= 7)
      .sort((a, b) => a.daysRemaining - b.daysRemaining)
    : [];
  const upcomingReturnCount = upcomingReturns.length;
  const managesPortalReturns = currentUserActive && canApprovePortalReturn(currentRole);
  const [portalReturnRequests, setPortalReturnRequests] = useState<PortalReturnRequest[]>([]);
  const [portalReturnsLoading, setPortalReturnsLoading] = useState(false);
  const [portalReturnsError, setPortalReturnsError] = useState("");
  const portalReturnsRequest = useRef<AbortController | null>(null);
  const refreshPortalReturns = useCallback(async (force = false) => {
    if (!force && portalReturnsRequest.current && !portalReturnsRequest.current.signal.aborted) return;
    portalReturnsRequest.current?.abort();
    const controller = new AbortController();
    portalReturnsRequest.current = controller;
    setPortalReturnsLoading(true);
    try {
      const response = await fetch(portalReturnEndpoint, { cache: "no-store", signal: controller.signal });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível consultar as solicitações.");
      if (controller.signal.aborted) return;
      setPortalReturnRequests(result.requests);
      setPortalReturnsError("");
    } catch (error) {
      if (controller.signal.aborted) return;
      setPortalReturnsError(error instanceof Error ? error.message : "Não foi possível consultar as solicitações.");
    } finally {
      if (portalReturnsRequest.current === controller) {
        portalReturnsRequest.current = null;
        if (!controller.signal.aborted) setPortalReturnsLoading(false);
      }
    }
  }, [setPortalReturnRequests, setPortalReturnsError, setPortalReturnsLoading]);
  useEffect(() => {
    if (!managesPortalReturns) return;
    const refreshVisible = () => { if (document.visibilityState === "visible") void refreshPortalReturns(); };
    const initialRefresh = window.setTimeout(refreshVisible, 0);
    const timer = window.setInterval(refreshVisible, 60_000);
    document.addEventListener("visibilitychange", refreshVisible);
    return () => {
      window.clearTimeout(initialRefresh);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshVisible);
      portalReturnsRequest.current?.abort();
    };
  }, [managesPortalReturns, refreshPortalReturns]);
  useEffect(() => {
    if (!managesPortalReturns || (!notificationsOpen && effectiveView !== "Retornos")) return;
    const timer = window.setTimeout(() => void refreshPortalReturns(), 0);
    return () => window.clearTimeout(timer);
  }, [managesPortalReturns, notificationsOpen, effectiveView, refreshPortalReturns]);
  const notificationItems: { icon: string; title: string; description: string; destination: View }[] = [
    ...(managesPortalReturns && portalReturnRequests.length ? [{
      icon: "↻", title: `${portalReturnRequests.length} retorno(s) aguardando autorização`,
      description: "Revise a consulta e a justificativa em Retornos.", destination: "Retornos" as View,
    }] : []),
    ...(currentRole === "Marketing" ? [] : [
    ...(queueCount > 0 ? [{ icon: "♙", title: `${queueCount} paciente(s) na fila`, description: "Aguardando atendimento ou em atendimento hoje.", destination: "Fila de Atendimento" as View }] : []),
    ...(currentRole !== "Profissional" && confirmationCount > 0 ? [{ icon: "◷", title: `${confirmationCount} confirmação(ões) pendente(s)`, description: "Consultas de hoje e de amanhã ainda estão agendadas.", destination: "Confirmar Presença" as View }] : []),
    ...(currentRole !== "Profissional" && pendingPaymentCount > 0 ? [{ icon: "$", title: `${pendingPaymentCount} pagamento(s) pendente(s)`, description: "Consultas finalizadas ainda precisam de baixa.", destination: "Pendências de Pagamento" as View }] : []),
    ...(currentRole !== "Profissional" && upcomingReturnCount > 0 ? [{ icon: "↻", title: `${upcomingReturnCount} retorno(s) próximo(s)`, description: "Pacientes elegíveis com prazo nos próximos sete dias.", destination: "Retornos" as View }] : []),
    ]),
    ...(currentRole === "Marketing" ? [] : [{ icon: "?", title: `Manual da versão ${APP_RELEASE} atualizado`, description: `Revisão ${APP_REVISION}: consulte o sumário ou baixe o manual completo em PDF.`, destination: "Manual do Sistema" as View }]),
  ];
  const agendaNavigationMenu = (professionalId?: number) => <details className="agenda-navigation-menu">
    <summary aria-label="Menu da Agenda">⋯</summary>
    <div>
      {canAccessAttendedPatients && <button onClick={() => { setAttendedAgendaProfessional(professionalId); setView("Pacientes atendidos"); }}>Pacientes</button>}
      <button disabled title="Não há módulo de clínicas">Clínicas</button>
      <button disabled title="Não há módulo de avaliações recebidas">Avaliações</button>
      {roleCanAccessView("Manual do Sistema", accessContext) && <button onClick={() => setView("Manual do Sistema")}>Central de Conteúdos</button>}
      {canAccessAgenda && <button onClick={() => setView("Estatísticas do profissional")}>Estatísticas</button>}
      <button disabled title="Não há edição de perfil pelo próprio usuário">Editar perfil</button>
      <button onClick={onLogout}>Sair</button>
    </div>
  </details>;
  const eventIsVisible = (professional: string) => currentRole !== "Profissional" ||
    Boolean(currentProfessional && professionalNameMatches(professional, currentProfessional.name));
  const notificationHistory = canAccessAgenda && (notificationsOpen || effectiveView === "Notificações") ? [
    ...appointmentList.filter(item => !isAppointmentCanceled(item.status) && eventIsVisible(professionalFromDetail(item.detail))).map(item => ({
      id: `appointment-${appointmentKey(item)}`, kind: "Agendamento", day: item.date, at: "",
      details: `${item.patient} · ${professionalFromDetail(item.detail)} · ${formatDate(item.date)} às ${item.time}`,
    })),
    ...appointmentScheduleChanges.filter(item => eventIsVisible(item.previousProfessional)).map(item => ({
      id: `change-${item.id}`, kind: item.kind, day: item.recordedAt.slice(0, 10), at: item.recordedAt,
      details: `${item.patient} · ${item.previousProfessional} · ${formatDate(item.previousDate)} às ${item.previousTime}${item.nextDate ? ` → ${formatDate(item.nextDate)} às ${item.nextTime}` : ""}`,
    })),
    ...scheduleBlocks.filter(block => eventIsVisible(block.professional)).map(block => ({
      id: `block-${block.id}`, kind: "Bloqueio", day: block.createdAt?.slice(0, 10) || block.startDate, at: block.createdAt,
      details: `${block.professional} · ${formatDate(block.startDate)} · ${block.startTime || "Dia inteiro"}`,
    })),
  ].sort((left, right) => (right.at || right.day).localeCompare(left.at || left.day)) : [];
  const notificationDays = new Map<string, typeof notificationHistory>();
  for (const item of notificationHistory) {
    const day = notificationDays.get(item.day);
    if (day) day.push(item);
    else notificationDays.set(item.day, [item]);
  }
  const notificationEntry = (item: typeof notificationHistory[number]) => <article className="agenda-notification" data-kind={item.kind} key={item.id}>
    <b>{item.kind}</b><span>{item.details}</span>
    {item.at && <time dateTime={item.at}>{new Date(item.at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</time>}
  </article>;
  const currentViewConfig = views[effectiveView] ?? views["Painel Vivaclin"];
  const currentView = effectiveView === "Painel Vivaclin"
    ? { ...currentViewConfig, title: `Bom dia, ${currentUser.split(" ")[0]}!` }
    : currentViewConfig;

  return (
    <div className="app-shell">
      <aside className={mobile ? "sidebar sidebar-open" : "sidebar"}>
        <div className="logo"><span>V</span><div><strong>Viva<em>clin</em></strong><small>SAÚDE</small></div></div>
        <nav aria-label="Menu principal">
          {visibleMenu.map(item => <div key={item.label}>{(item.section || (item.label === "Usuários" && currentRole === "Gerente")) && <p className="nav-section">{item.section || "ADMINISTRAÇÃO"}</p>}<button type="button" className={effectiveView === item.label ? "nav-active" : ""} onClick={() => {
            const destination = normalizeApplicationView(item.label);
            if (effectiveView === destination && (destination === "Configurações" || destination === "Estatísticas de Marketing")) {
              document.querySelector<HTMLButtonElement>("[data-module-back]")?.click();
            } else setView(destination);
            setMobile(false);
          }}><span>{item.icon}</span>{item.label}{item.label === "Fila de Atendimento" && queueCount > 0 && <b title="Pacientes aguardando ou em atendimento hoje">{queueCount}</b>}</button></div>)}
        </nav>
        <div className="sidebar-user"><span>{currentAccount?.initials || "--"}</span><div><strong>{currentUser}</strong><small>{currentUserActive ? currentRole === "Master" ? "Master" : accessProfileForUser({ ...currentAccount, role: currentRole }) : "Inativo"}</small><small className="app-version">Versão {APP_RELEASE}</small></div><button title="Sair do sistema" aria-label="Sair do sistema" onClick={onLogout}>↪</button></div>
      </aside>

      <main className="main-area">
        <header className="topbar"><button className="mobile-menu" onClick={() => setMobile(!mobile)}>☰</button><div className="global-search"><span>⌕</span><input disabled={!canUseGlobalSearch} value={canUseGlobalSearch ? query : ""} onFocus={() => setGlobalSearchFocused(true)} onBlur={() => window.setTimeout(() => setGlobalSearchFocused(false), 180)} onChange={e => { setQuery(e.target.value); setGlobalPatientKey(""); setGlobalSearchFocused(true); }} onKeyDown={event => { if (event.key !== "Enter") return; const patient = globalPatientResults[0]; const appointment = globalAppointmentResults[0]; if (globalPatientResults.length > 1) { setNavigation({ view: "Pacientes", selectedMedicalAppointmentKey: null, globalPatientSelection: { name: query, key: "" } }); setGlobalSearchFocused(false); } else if (patient) openGlobalPatient(patient); else if (appointment) openGlobalAppointment(appointment); }} placeholder={canUseGlobalSearch ? "Buscar paciente, consulta..." : currentClinicFunction === "Almoxarifado" ? "Acesso restrito aos módulos do Almoxarifado" : currentClinicFunction === "Farmácia" ? "Acesso restrito aos módulos da Farmácia" : currentClinicFunction ? "Acesso restrito a Procedimentos e Exames" : currentUserActive ? "Pesquise na Fila ou em Prontuários" : "Acesso inativo"} aria-label={canUseGlobalSearch ? "Buscar paciente ou consulta" : "Busca global indisponível para este perfil"} autoComplete="off" />{canUseGlobalSearch && globalSearchFocused && query.trim() && <div className="global-search-results">{globalPatientResults.length > 0 && <section><small>PACIENTES</small>{globalPatientResults.map(patient => <button type="button" key={patientDirectoryKey(patient)} onMouseDown={() => openGlobalPatient(patient)}><b>{patient.name}</b><span>{patient.phone || "Telefone não informado"} • CPF: {patient.cpf || "Não informado"} • {patientAgeLabel(patient.birthDate, currentLocalDateKey())}</span></button>)}</section>}{globalAppointmentResults.length > 0 && <section><small>CONSULTAS</small>{globalAppointmentResults.map(appointment => <button type="button" key={`appointment-${appointmentKey(appointment)}`} onMouseDown={() => openGlobalAppointment(appointment)}><b>{appointment.patient} • {formatDate(appointment.date)} às {appointment.time}</b><span>{appointment.detail} • {appointment.status}</span></button>)}</section>}{!globalPatientResults.length && !globalAppointmentResults.length && <p>Nenhum paciente ou consulta encontrado.</p>}</div>}</div><div className="top-actions"><button type="button" className={"clinic-sync-button " + syncStatus} aria-label="Atualizar dados" title={syncStatus === "offline" ? "Sem atualização. Toque para tentar novamente." : syncStatus === "pending" ? "Alterações pendentes de confirmação. Toque para conferir." : lastClinicSync ? "Última atualização: " + lastClinicSync : "Atualizar dados"} onClick={manualClinicSync}><span aria-hidden="true">↻</span><span className="clinic-sync-label">{syncStatus === "offline" ? "Reconectar" : syncStatus === "pending" ? "Pendente" : "Atualizar"}</span></button>{isHomologation && <span className="environment-badge">Ambiente de Homologação</span>}<span className="signed-profile"><b>{currentUser}</b><small>{accessProfileForUser(currentAccount)}</small></span>{roleCanAccessView("Manual do Sistema", accessContext) && <button aria-label="Abrir manual do sistema" title="Manual do Sistema" disabled={!currentUserActive} onClick={() => { setView("Manual do Sistema"); setNotificationsOpen(false); }}>?</button>}<div className="top-action-wrap"><button type="button" aria-label="Abrir notificações" aria-expanded={notificationsOpen} aria-haspopup="dialog" className="notification" disabled={!currentUserActive} onClick={() => { setNotificationsOpen(open => !open); setNotificationsRead(true); }}><span aria-hidden="true">🔔</span>{currentUserActive && (managesPortalReturns && portalReturnRequests.length > 0 || !notificationsRead && notificationItems.length > 0) && <i />}{currentUserActive && notificationItems.length > 0 && <b>{notificationItems.length}</b>}</button>{currentUserActive && notificationsOpen && <section className="notification-panel" role="dialog" aria-label="Central de notificações"><header><div><small>CENTRAL DE ALERTAS</small><h2>Notificações</h2></div><button type="button" aria-label="Fechar notificações" onClick={() => setNotificationsOpen(false)}>×</button></header><div className="notification-list">{notificationItems.map(item => <button type="button" key={`${item.destination}-${item.title}`} onClick={() => { setView(item.destination); setNotificationsOpen(false); }}><span>{item.icon}</span><div><b>{item.title}</b><small>{item.description}</small></div><em>›</em></button>)}</div><div className="notification-history-preview">{notificationHistory.slice(0, 4).map(notificationEntry)}</div><footer>{canAccessAgenda && <button type="button" onClick={() => { setNotificationsOpen(false); setView("Notificações"); }}>Ver tudo</button>}<button type="button" onClick={() => setNotificationsRead(true)}>Marcar como lidas</button></footer></section>}</div><span className="today"><b>Hoje</b><small>{new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })}</small></span></div></header>
        <section className={effectiveView === "Financeiro" ? "content content-financial" : "content"}>
          {!dataReady ? <div className="empty-state" role={clinicLoadFailed ? "alert" : "status"}>
            {clinicLoadFailed ? <>Não foi possível carregar os dados do banco. <button type="button" className="secondary" onClick={manualClinicSync}>Tentar novamente</button></> : "Carregando os dados do banco…"}
          </div> : <ModuleErrorBoundary resetKey={effectiveView} onReturn={() => setView("Painel Vivaclin")}>
          {!currentUserActive ? <div className="empty-state">Este usuário está inativo e não possui acesso às funcionalidades do sistema.</div> : <><div className="page-title"><div><h1>{currentView.title}</h1><p>{currentView.subtitle}</p></div>{effectiveView !== "Manual do Sistema" && !["Pacientes", "Pacientes atendidos", "Procedimentos e Exames", "Almoxarifado", "Estoque de Materiais", "Mapa de Carga", "Estatísticas de Marketing"].includes(effectiveView) && currentRole !== "Profissional" && currentRole !== "Marketing" && <button className="primary" onClick={() => { setView("Consultas"); flash("Formulário de nova consulta aberto."); }}>＋ Nova consulta</button>}</div>{managesPortalReturns && effectiveView === "Retornos" && <PortalReturnReview
            requests={portalReturnRequests} loading={portalReturnsLoading} error={portalReturnsError}
            refresh={() => void refreshPortalReturns(true)} onApproved={(key, audit) => {
              if (audit) setAdministrativeAudits(current => ({ ...current, "Consultas e agenda": [audit, ...(current["Consultas e agenda"] || [])] }));
              setPortalReturnRequests(current => current.filter(item => item.key !== key));
              void refreshPortalReturns(true);
            }} />}{effectiveView === "Painel Vivaclin" ? <Dashboard setView={setView} filtered={filtered} appointmentList={appointmentList} upcomingReturns={upcomingReturns} /> : effectiveView === "Notificações" ? <section className="panel module-panel"><nav className="agenda-view-tabs"><button onClick={() => setView("Agenda do Dia")}>Agenda</button><button className="active" aria-current="page">Notificações</button>{agendaNavigationMenu()}</nav>{notificationDays.size ? [...notificationDays].map(([day, items]) => <section className="agenda-notification-day" key={day}><h2>{formatDate(day)}</h2>{items.map(notificationEntry)}</section>) : <p>Nenhum evento registrado.</p>}</section> : effectiveView === "Pacientes atendidos" ? <AgendaAttendedPatients initialProfessional={attendedAgendaProfessional} onBack={() => setView("Agenda do Dia")} ageLabel={date => patientAgeLabel(date, currentLocalDateKey())} /> : <Module key={effectiveView} view={effectiveView} agendaNavigationMenu={agendaNavigationMenu} globalPatientKey={globalPatientKey} globalPatientQuery={query} setView={setView} appointmentToEdit={effectiveView === "Consultas" ? appointmentToEdit : undefined} openAppointmentEditor={openAppointmentEditor} bookingPatient={effectiveView === "Consultas" ? bookingPatient : undefined} openPatientBooking={openPatientBooking} agendaBooking={agendaBooking} agendaReturn={agendaReturn} navigateToAgendaBooking={navigateToAgendaBooking} returnToAgenda={returnToAgenda} returnBookingReference={effectiveView === "Consultas" ? returnBookingReference : undefined} openReturnEditor={openReturnEditor} selectedMedicalAppointmentKey={selectedMedicalAppointmentKey} setSelectedMedicalAppointmentKey={setSelectedMedicalAppointmentKey} filtered={filtered} globalPatientSelection={effectiveView === "Pacientes" ? globalPatientSelection : undefined} setCheckins={setCheckins} flash={flash} patients={patients} setPatients={setPatients} appointmentList={appointmentList} setAppointmentList={setAppointmentList} appointmentScheduleChanges={appointmentScheduleChanges} setAppointmentScheduleChanges={setAppointmentScheduleChanges} persistClinicState={persistClinicState} reflectInvoicePayment={reflectInvoicePayment} persistPatient={persistPatient} currentUser={currentUser} currentUserEmail={authenticatedUser.username} currentRole={currentRole} currentClinicFunction={currentClinicFunction} isPreviewSession={isPreviewSession} users={users} setUsers={setUsers} professionals={professionals} setProfessionals={setProfessionals} scheduleBlocks={scheduleBlocks} setScheduleBlocks={setScheduleBlocks} administrativeAudits={administrativeAudits} setAdministrativeAudits={setAdministrativeAudits} savedMedicalNotes={savedMedicalNotes} setSavedMedicalNotes={setSavedMedicalNotes} medicalEvolutions={medicalEvolutions} setMedicalEvolutions={setMedicalEvolutions} medicalPrescriptions={medicalPrescriptions} setMedicalPrescriptions={setMedicalPrescriptions} medicalAudits={medicalAudits} setMedicalAudits={setMedicalAudits} clinicDetails={clinicDetails} setClinicDetails={setClinicDetails} configItems={configItems} setConfigItems={setConfigItems} weeklySchedules={weeklySchedules} setWeeklySchedules={setWeeklySchedules} consultationIntervals={consultationIntervals} setConsultationIntervals={setConsultationIntervals} pricingRules={pricingRules} setPricingRules={setPricingRules} transferRules={transferRules} setTransferRules={setTransferRules} professionalPayments={professionalPayments} setProfessionalPayments={setProfessionalPayments} inventoryMaterials={inventoryMaterials} setInventoryMaterials={setInventoryMaterials} inventoryMovements={inventoryMovements} setInventoryMovements={setInventoryMovements} inventoryPriceAdjustments={inventoryPriceAdjustments} setInventoryPriceAdjustments={setInventoryPriceAdjustments} inventoryRequests={inventoryRequests} setInventoryRequests={setInventoryRequests} loadMapAssets={loadMapAssets} setLoadMapAssets={setLoadMapAssets} marketingAcquisitionStatistics={marketingAcquisitionStatistics} prescriptionSpecialties={prescriptionSpecialties} setPrescriptionSpecialties={setPrescriptionSpecialties} />}</>}
          </ModuleErrorBoundary>}
        </section>
      </main>
      {mobile && <button className="scrim" aria-label="Fechar menu" onClick={() => setMobile(false)} />}
      {notice && <div className="toast">✓ {notice}</div>}
    </div>
  );
}

function Dashboard({ setView, filtered, appointmentList, upcomingReturns }: { setView: (v: View) => void; filtered: AppointmentRecord[]; appointmentList: AppointmentRecord[]; upcomingReturns: ReturnType<typeof eligibleReturnReferences> }) {
  const todayKey = currentLocalDateKey();
  const todaysAppointments = appointmentList.filter(item => item.date === todayKey && !isAppointmentCanceled(item.status));
  const waiting = todaysAppointments.filter(item => item.status === "Aguardando Atendimento");
  const completed = todaysAppointments.filter(item => item.status === "Finalizada");
  const received = completed.filter(item => item.paid).reduce((total, item) => total + item.price, 0);
  const pending = completed.filter(item => !isExternalConsultation(item) && item.price > 0 && !item.paid);
  const scheduledValue = todaysAppointments.reduce((total, item) => total + item.price, 0);
  return <>
    <div className="metrics">
      <article className="metric-link" role="button" tabIndex={0} onClick={() => setView("Agenda do Dia")} onKeyDown={e => e.key === "Enter" && setView("Agenda do Dia")}><span className="metric-icon mint">▣</span><div><small>CONSULTAS DE HOJE</small><strong>{todaysAppointments.length}</strong><p><b>{money(scheduledValue)}</b> em valores agendados</p></div></article>
      <article className="metric-link" role="button" tabIndex={0} onClick={() => setView("Fila de Atendimento")} onKeyDown={e => e.key === "Enter" && setView("Fila de Atendimento")}><span className="metric-icon yellow">♙</span><div><small>AGUARDANDO ATENDIMENTO</small><strong>{waiting.length}</strong><p><b className="warm">{money(waiting.reduce((total, item) => total + item.price, 0))}</b> nesta etapa</p></div></article>
      <article className="metric-link" role="button" tabIndex={0} onClick={() => setView("Histórico")} onKeyDown={e => e.key === "Enter" && setView("Histórico")}><span className="metric-icon blue">✓</span><div><small>ATENDIMENTOS REALIZADOS</small><strong>{completed.length}</strong><p><b>{money(received)}</b> já recebidos</p></div></article>
      <article className="metric-link" role="button" tabIndex={0} onClick={() => setView("Financeiro")} onKeyDown={e => e.key === "Enter" && setView("Financeiro")}><span className="metric-icon rose">!</span><div><small>PENDÊNCIAS FINANCEIRAS</small><strong>{pending.length}</strong><p><b className="danger">{money(pending.reduce((total, item) => total + item.price, 0))}</b> a receber</p></div></article>
    </div>
    <div className="dashboard-grid">
      <section className="panel schedule-panel"><div className="panel-head"><div><h2>Agenda de hoje</h2><p>{new Date(`${todayKey}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })}</p></div><button onClick={() => setView("Agenda do Dia")}>Ver agenda completa →</button></div><AppointmentTable items={filtered.filter(item => item.date === todayKey)} /><button className="new-link" onClick={() => setView("Consultas")}>＋ Agendar nova consulta</button></section>
      <aside className="right-column"><section className="panel return-panel"><div className="panel-head"><div><h2>Retornos próximos</h2><p>Elegíveis com prazo nos próximos 7 dias</p></div><button>•••</button></div>{upcomingReturns.length ? upcomingReturns.slice(0, 3).map(item => { const deadline = new Date(`${item.deadline}T12:00:00`); return <div className="return-row" key={appointmentKey(item.reference)}><span><b>{item.deadline.slice(-2)}</b><small>{deadline.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "").toLocaleUpperCase("pt-BR")}</small></span><div><strong>{item.patientName}</strong><small>{specialtyFromDetail(item.reference.detail)} • {item.daysRemaining === 0 ? "vence hoje" : `${item.daysRemaining} dia(s) restante(s)`}</small></div><button onClick={() => setView("Retornos")} aria-label={`Ver retorno de ${item.patientName}`}>›</button></div>; }) : <div className="return-empty">Nenhum retorno elegível vence nos próximos 7 dias.</div>}<button className="wide-link" onClick={() => setView("Retornos")}>Ver todos os retornos elegíveis</button></section><section className="panel alerts"><div className="panel-head"><div><h2>Alertas</h2><p>Requerem sua atenção</p></div><button>•••</button></div><div><span className="alert-red">!</span><p><b>{pending.length} pagamento(s) pendente(s)</b><small>Consultas finalizadas sem baixa</small></p><button onClick={() => setView("Pendências de Pagamento")}>Ver</button></div><div><span className="alert-yellow">◷</span><p><b>{appointmentList.filter(a => { const tomorrow = new Date(`${todayKey}T12:00:00`); tomorrow.setDate(tomorrow.getDate() + 1); const date = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`; return a.date === date && normalizeAppointmentWorkflowStatus(a.status) === "Agendada"; }).length} confirmações pendentes</b><small>Consultas para amanhã</small></p><button onClick={() => setView("Confirmar Presença")}>Ver</button></div></section></aside>
    </div>
    <div className="quick"><p>ACESSO RÁPIDO</p><div><button onClick={() => setView("Pacientes")}><span>♙</span><b>Novo paciente</b><small>Cadastrar paciente</small></button><button onClick={() => setView("Check-in")}><span>✓</span><b>Realizar check-in</b><small>Registrar chegada</small></button><button onClick={() => setView("Bloquear Agenda")}><span>⊘</span><b>Bloquear agenda</b><small>Data ou período</small></button><button onClick={() => setView("Financeiro")}><span>▤</span><b>Financeiro</b><small>Ver movimentações</small></button></div></div>
  </>;
}

function AppointmentTable({ items, actions, showDate = false, extraColumn, extraColumnHeader = "", actionsHeader = "" }: { items: AppointmentRecord[]; actions?: (appointment: AppointmentRecord) => React.ReactNode; showDate?: boolean; extraColumn?: (appointment: AppointmentRecord) => React.ReactNode; extraColumnHeader?: React.ReactNode; actionsHeader?: React.ReactNode }) {
  return <div className="table-wrap"><table><thead><tr>{showDate && <th>DATA DA CONSULTA</th>}<th>HORÁRIO</th><th>PACIENTE</th><th>TIPO / MODALIDADE</th><th>ATENDIMENTO / CONVÊNIO</th><th>VALOR</th><th>STATUS</th>{extraColumn && <th>{extraColumnHeader}</th>}<th>{actionsHeader}</th></tr></thead><tbody>{items.map(a => { const attendanceType = a.attendanceType || (normalizeLookupValue(a.plan) === "particular" ? "Particular" : "Convênio"); return <tr key={`${a.date}-${a.time}-${a.patient}`}>{showDate && <td><b>{formatDate(a.date)}</b></td>}<td><b className="time">{a.time}</b></td><td><div className="patient"><span>{a.initials}</span><div><b>{a.patient}</b><small>{appointmentResponsibilityDetail(a)}</small>{a.aestheticService && <small>{a.aestheticService}</small>}</div></div></td><td><div className="appointment-classification"><b>{a.consultationType}</b><small>{a.modality}</small></div></td><td><div className="appointment-classification"><b>{attendanceType}</b><small>{attendanceType === "Convênio" ? a.plan : "Pagamento particular"}</small></div></td><td><div className="appointment-financial-value"><b className={a.price === 0 ? "free-price" : "appointment-price"}>{isAppointmentAnnulled(a.status) ? "Sem cobrança" : a.price === 0 && a.consultationType === "Retorno" ? "Retorno — R$ 0,00" : money(a.price)}</b>{typeof a.transferAmount === "number" && a.transferAmount > 0 && <small>Repasse: {money(a.transferAmount)}</small>}</div></td><td><Status tone={a.tone}>{a.status}</Status></td>{extraColumn && <td>{extraColumn(a)}</td>}<td>{actions ? actions(a) : <button className="dots">•••</button>}</td></tr>; })}</tbody></table></div>;
}

function WarehouseHub({ materials, movements, assets, clinicFunction, setView }: { materials: InventoryMaterial[]; movements: InventoryMovement[]; assets: LoadMapAsset[]; clinicFunction: unknown; setView: (view: View) => void }) {
  const referenceDate = currentLocalDateKey();
  const inventoryFunction = normalizeInventoryClinicFunction(clinicFunction);
  const accessibleMaterials = inventoryFunction === "Almoxarifado"
    ? materials.filter(material => material.sector === "Almoxarifado")
    : materials;
  const summary = inventorySummary(accessibleMaterials, referenceDate, addDays(referenceDate, 90));
  const pharmacySummary = inventorySummary(materials.filter(material => material.sector === "Farmácia"), referenceDate, addDays(referenceDate, 90));
  const warehouseSummary = inventorySummary(materials.filter(material => material.sector === "Almoxarifado"), referenceDate, addDays(referenceDate, 90));
  const activeAssets = assets.filter(asset => asset.status !== "Baixado");
  const accessibleMaterialIds = new Set(accessibleMaterials.map(material => material.id));
  const recentMovements = movements.filter(movement => accessibleMaterialIds.has(movement.materialId)).slice(0, 4);
  return <div className="warehouse-hub">
    <section className="warehouse-hero"><div><small>CENTRAL DE FARMÁCIA E ALMOXARIFADO</small><h2>Estoques separados, rastreabilidade preservada</h2><p>Cada material pertence à Farmácia ou ao Almoxarifado. Perfis operacionais visualizam somente o próprio setor; Gerência e Administração podem consultar os dois estoques.</p></div><span>▦</span></section>
    <div className="warehouse-module-cards"><button onClick={() => setView("Estoque de Materiais")}><span>▤</span><div><small>MÓDULO 01</small><h3>Estoque de Materiais</h3><p>Cadastro por setor, lotes, validade, valores, movimentações e reposição.</p><b>{money(summary.costValue)} a custo • {summary.lowStockCount} para repor</b></div><em>Abrir módulo →</em></button><button onClick={() => setView("Mapa de Carga")}><span>▣</span><div><small>MÓDULO 02</small><h3>Mapa de Carga</h3><p>Móveis e equipamentos patrimoniados por local, responsável, estado e situação.</p><b>{activeAssets.length} bens • {money(activeAssets.reduce((total, asset) => total + asset.value, 0))}</b></div><em>Abrir módulo →</em></button></div>
    {!inventoryFunction && <div className="inventory-sector-summary"><article><small>FARMÁCIA</small><b>{pharmacySummary.activeItems} itens</b><span>{money(pharmacySummary.costValue)} a custo • {pharmacySummary.lowStockCount} para repor</span></article><article><small>ALMOXARIFADO</small><b>{warehouseSummary.activeItems} itens</b><span>{money(warehouseSummary.costValue)} a custo • {warehouseSummary.lowStockCount} para repor</span></article></div>}
    <div className="warehouse-overview-grid"><section className="panel"><header><div><small>CONTROLES PRIORITÁRIOS</small><h3>Saúde do estoque</h3></div></header><div className="warehouse-health"><article className={summary.lowStockCount ? "warning" : "ok"}><b>{summary.lowStockCount}</b><span>itens abaixo do mínimo</span></article><article className={summary.expiringCount ? "warning" : "ok"}><b>{summary.expiringCount}</b><span>lotes a vencer em 90 dias</span></article><article className={summary.missingPriceCount ? "warning" : "ok"}><b>{summary.missingPriceCount}</b><span>cadastros sem preço completo</span></article><article><b>{money(summary.potentialGrossMargin)}</b><span>margem potencial do saldo</span></article></div></section><section className="panel"><header><div><small>ÚLTIMAS MOVIMENTAÇÕES</small><h3>Rastreabilidade recente</h3></div></header><div className="warehouse-recent">{recentMovements.map(item => <article key={item.id}><Status tone={item.type === "Entrada" ? "green" : item.type === "Saída" ? "amber" : "blue"}>{item.type}</Status><div><b>{materials.find(material => material.id === item.materialId)?.name || "Material removido"}</b><small>{item.quantity} unidade(s) • {money(item.totalValue)} • {item.responsible}</small></div></article>)}{!recentMovements.length && <div className="empty-state">Nenhuma movimentação registrada.</div>}</div></section></div>
  </div>;
}

type MaterialsModuleMode = "Procedures" | "Stock" | "LoadMap";

function InventoryLoadMapModule({ mode, materials: rawMaterials, setMaterials, movements: rawMovements, setMovements, priceAdjustments: rawPriceAdjustments, setPriceAdjustments, requests: rawRequests, setRequests, assets: rawAssets, setAssets, currentUser, currentUserEmail, currentRole, clinicFunction, setAdministrativeAudits, flash }: { mode: MaterialsModuleMode; materials: InventoryMaterial[]; setMaterials: React.Dispatch<React.SetStateAction<InventoryMaterial[]>>; movements: InventoryMovement[]; setMovements: React.Dispatch<React.SetStateAction<InventoryMovement[]>>; priceAdjustments: InventoryPriceAdjustment[]; setPriceAdjustments: React.Dispatch<React.SetStateAction<InventoryPriceAdjustment[]>>; requests: InventoryRequest[]; setRequests: React.Dispatch<React.SetStateAction<InventoryRequest[]>>; assets: LoadMapAsset[]; setAssets: React.Dispatch<React.SetStateAction<LoadMapAsset[]>>; currentUser: string; currentUserEmail: string; currentRole: UserRole; clinicFunction: unknown; setAdministrativeAudits: React.Dispatch<React.SetStateAction<Record<string, AdministrativeAuditRecord[]>>>; flash: (message: string) => void }) {
  const materials = useMemo(() => normalizeInventoryMaterials(rawMaterials), [rawMaterials]);
  const movements = useMemo(() => normalizeInventoryMovements(rawMovements), [rawMovements]);
  const priceAdjustments = useMemo(() => normalizeInventoryPriceAdjustments(rawPriceAdjustments), [rawPriceAdjustments]);
  const requests = useMemo(() => normalizeInventoryRequests(rawRequests), [rawRequests]);
  const assets = useMemo(() => normalizeLoadMapAssets(rawAssets), [rawAssets]);
  const inventoryFunction = normalizeInventoryClinicFunction(clinicFunction);
  const isNursingAssistant = inventoryFunction === "Auxiliar de Enfermagem";
  const isPharmacy = inventoryFunction === "Farmácia" || isAdministrativeRole(currentRole) || currentRole === "Gerente";
  const isWarehouse = inventoryFunction === "Almoxarifado" || isAdministrativeRole(currentRole) || currentRole === "Gerente";
  const operationalSector: InventorySector | null = inventoryFunction === "Farmácia" || inventoryFunction === "Almoxarifado" ? inventoryFunction : null;
  const canManageSector = (sector: InventorySector) => isAdministrativeRole(currentRole) || currentRole === "Gerente" || operationalSector === sector;
  const initialTab = mode === "Procedures" ? "Pedidos" : mode === "LoadMap" ? "Mapa-Carga" : "Estoque";
  const [tab, setTab] = useState<"Estoque" | "Pedidos" | "Movimentações" | "Mapa-Carga">(initialTab);
  const [search, setSearch] = useState("");
  const [sectorFilter, setSectorFilter] = useState<InventorySector | "Todos">(operationalSector || "Todos");
  const [inventoryStockControl, setInventoryStockControl] = useState<"Estoque padrão" | "Medicamentos gratuitos">("Estoque padrão");
  const [materialForm, setMaterialForm] = useState<Omit<InventoryMaterial, "id" | "active">>({ code: "", name: "", sector: operationalSector || "Almoxarifado", category: "Material clínico", unit: "unidade", currentStock: 0, minimumStock: 0, batch: "", expiryDate: "", location: operationalSector || "Almoxarifado", supplier: "", purchasePrice: 0, salePrice: 0, freeMedication: false, lastPurchaseDate: currentLocalDateKey() });
  const [movementForm, setMovementForm] = useState({ materialId: "", type: "Saída" as InventoryMovement["type"], quantity: 1, destination: "Consultório 1", note: "", unitCost: 0 });
  const [requestForm, setRequestForm] = useState({ destination: "Consultório 1", purpose: "Rotina do setor", materialId: "", quantity: 1 });
  const [requestItems, setRequestItems] = useState<InventoryRequestItem[]>([]);
  const [nursingRequestId, setNursingRequestId] = useState<string | null>(null);
  const [nursingMaterialId, setNursingMaterialId] = useState("");
  const [nursingQuantity, setNursingQuantity] = useState(1);
  const [nursingItems, setNursingItems] = useState<InventoryRequestItem[]>([]);
  const [assetForm, setAssetForm] = useState({ patrimony: "", description: "", category: "Equipamento clínico", brandModel: "", serialNumber: "", acquisitionDate: currentLocalDateKey(), value: 0, location: "Consultório 1", responsible: currentUser, condition: "Bom" as LoadMapAsset["condition"] });
  const [inventoryDeletion, setInventoryDeletion] = useState<{ kind: "material"; item: InventoryMaterial } | { kind: "asset"; item: LoadMapAsset } | null>(null);
  const [priceAdjustment, setPriceAdjustment] = useState<{ materialId: string; purchasePrice: number; salePrice: number; freeMedication: boolean; reason: string } | null>(null);
  const normalizedSearch = normalizeLookupValue(search);
  const accessibleMaterials = materials.filter(item => !operationalSector || item.sector === operationalSector);
  const sectorMaterials = accessibleMaterials.filter(item => sectorFilter === "Todos" || item.sector === sectorFilter);
  const controlledStockMaterials = sectorMaterials.filter(item => inventoryStockControl === "Medicamentos gratuitos" ? item.freeMedication : !item.freeMedication);
  const visibleMaterials = controlledStockMaterials.filter(item => !normalizedSearch || normalizeLookupValue(`${item.code} ${item.name} ${item.sector} ${item.category} ${item.batch} ${item.location} ${item.supplier}`).includes(normalizedSearch));
  const visibleAssets = assets.filter(item => !normalizedSearch || normalizeLookupValue(`${item.patrimony} ${item.description} ${item.category} ${item.location} ${item.responsible}`).includes(normalizedSearch));
  const referenceDate = currentLocalDateKey();
  const stockSummary = inventorySummary(controlledStockMaterials, referenceDate, addDays(referenceDate, 90));
  const lowStock = controlledStockMaterials.filter(item => item.active && item.currentStock <= item.minimumStock);
  const reorderPlan = lowStock.map(material => ({ material, quantity: suggestedReorderQuantity(material) })).filter(item => item.quantity > 0);
  const totalAssets = assets.filter(item => item.status !== "Baixado").reduce((sum, item) => sum + item.value, 0);
  const controlledMaterialIds = new Set(controlledStockMaterials.map(material => material.id));
  const visiblePriceAdjustments = priceAdjustments.filter(item => controlledMaterialIds.has(item.materialId));
  const priceAdjustmentSummary = inventoryPriceAdjustmentSummary(visiblePriceAdjustments);
  const moduleRequests = requests.filter(item => (mode === "Procedures" ? item.requestKind === "Medicação/Procedimento" : item.requestKind !== "Medicação/Procedimento") && (!operationalSector || item.sector === operationalSector));
  const visibleRequests = (isWarehouse || isPharmacy)
    ? moduleRequests.filter(item => mode !== "Procedures" || item.status !== "Aguardando Enfermagem")
    : moduleRequests.filter(item => item.requestedByEmail === currentUserEmail || item.requestedBy === currentUser || item.forwardedBy === currentUser || (isNursingAssistant && item.status === "Aguardando Enfermagem"));
  const moduleTabs: ("Estoque" | "Pedidos" | "Movimentações" | "Mapa-Carga")[] = mode === "Procedures"
    ? ["Pedidos"]
    : mode === "LoadMap"
      ? ["Mapa-Carga"]
      : ["Estoque", "Movimentações", "Pedidos"];
  const openInventoryTab = (nextTab: "Estoque" | "Pedidos" | "Movimentações" | "Mapa-Carga") => {
    if (!moduleTabs.includes(nextTab)) return flash("Este conteúdo pertence a outro módulo do sistema.");
    if (mode !== "Procedures" && !isWarehouse && !isPharmacy) return flash("Esta área é exclusiva da Farmácia, do Almoxarifado, da Gerência ou da Administração.");
    setSearch("");
    setTab(nextTab);
  };
  useEffect(() => {
    if (JSON.stringify(rawMaterials) !== JSON.stringify(materials)) setMaterials(materials);
    if (JSON.stringify(rawMovements) !== JSON.stringify(movements)) setMovements(movements);
    if (JSON.stringify(rawPriceAdjustments) !== JSON.stringify(priceAdjustments)) setPriceAdjustments(priceAdjustments);
    if (JSON.stringify(rawRequests) !== JSON.stringify(requests)) setRequests(requests);
    if (JSON.stringify(rawAssets) !== JSON.stringify(assets)) setAssets(assets);
  }, [assets, materials, movements, priceAdjustments, rawAssets, rawMaterials, rawMovements, rawPriceAdjustments, rawRequests, requests, setAssets, setMaterials, setMovements, setPriceAdjustments, setRequests]);
  const auditInventory = (title: string, detail: string) => setAdministrativeAudits(current => ({ ...current, "Estoque e almoxarifado": [{ title, detail, user: `${currentUser} (${currentUserEmail})`, when: new Date().toLocaleString("pt-BR") }, ...(current["Estoque e almoxarifado"] || [])] }));
  const openPriceAdjustment = (material: InventoryMaterial) => {
    if (!canManageSector(material.sector)) return flash(`Seu perfil não pode ajustar preços da ${material.sector}.`);
    setPriceAdjustment({ materialId: material.id, purchasePrice: material.purchasePrice, salePrice: material.salePrice, freeMedication: material.freeMedication, reason: "" });
  };
  const confirmPriceAdjustment = () => {
    if (!priceAdjustment) return;
    const material = materials.find(item => item.id === priceAdjustment.materialId);
    if (!material) return setPriceAdjustment(null);
    const newPurchasePrice = Number(priceAdjustment.purchasePrice);
    const freeMedication = material.sector === "Farmácia" && material.category === "Medicamento" && priceAdjustment.freeMedication;
    const newSalePrice = freeMedication ? 0 : Number(priceAdjustment.salePrice);
    const reason = priceAdjustment.reason.trim();
    if (!canManageSector(material.sector)) return flash(`Seu perfil não pode ajustar preços da ${material.sector}.`);
    if (!Number.isFinite(newPurchasePrice) || newPurchasePrice < 0 || !Number.isFinite(newSalePrice) || newSalePrice < 0) return flash("Informe valores de compra e venda válidos.");
    if (!freeMedication && newSalePrice < newPurchasePrice) return flash("O valor de venda não pode ser inferior ao valor de compra.");
    if (newPurchasePrice === material.purchasePrice && newSalePrice === material.salePrice && freeMedication === material.freeMedication) return flash("Altere ao menos um dos valores ou o controle de gratuidade antes de confirmar.");
    if (reason.length < 5) return flash("Informe o motivo do ajuste com pelo menos 5 caracteres.");
    const now = new Date().toISOString();
    const purchaseStockImpact = priceAdjustmentImpact(material.currentStock, material.purchasePrice, newPurchasePrice);
    const saleStockImpact = priceAdjustmentImpact(material.currentStock, material.salePrice, newSalePrice);
    const adjustment: InventoryPriceAdjustment = {
      id: `preco-${Date.now()}`,
      materialId: material.id,
      sector: material.sector,
      adjustedAt: now,
      adjustedBy: currentUser,
      adjustedByEmail: currentUserEmail,
      reason,
      stockAtAdjustment: material.currentStock,
      previousPurchasePrice: material.purchasePrice,
      newPurchasePrice,
      previousSalePrice: material.salePrice,
      newSalePrice,
      previousFreeMedication: material.freeMedication,
      newFreeMedication: freeMedication,
      purchaseStockImpact,
      saleStockImpact,
    };
    setMaterials(current => current.map(item => item.id === material.id ? { ...item, purchasePrice: newPurchasePrice, salePrice: newSalePrice, freeMedication } : item));
    setPriceAdjustments(current => [adjustment, ...current]);
    auditInventory("Preço de material ajustado", `${material.code} • ${material.name} • compra ${money(material.purchasePrice)} → ${money(newPurchasePrice)} • venda ${money(material.salePrice)} → ${money(newSalePrice)} • dispensação ${freeMedication ? "gratuita" : "cobrada"} • saldo ${material.currentStock} • impacto no custo ${money(purchaseStockImpact)} • impacto potencial na venda ${money(saleStockImpact)} • motivo: ${reason}`);
    setPriceAdjustment(null);
    flash("Preços atualizados com histórico e impacto financeiro registrados.");
  };
  const addRequestItem = () => {
    const material = materials.find(item => item.id === requestForm.materialId);
    const quantity = Number(requestForm.quantity);
    if (!material || quantity <= 0) return flash("Selecione o material e informe uma quantidade válida.");
    if (!canManageSector(material.sector)) return flash(`Seu perfil não pode movimentar materiais da ${material.sector}.`);
    const selectedSector = requestItems.length ? materials.find(item => item.id === requestItems[0].materialId)?.sector : material.sector;
    if (selectedSector && selectedSector !== material.sector) return flash("Um pedido interno não pode misturar itens da Farmácia e do Almoxarifado.");
    setRequestItems(current => current.some(item => item.materialId === material.id) ? current.map(item => item.materialId === material.id ? { ...item, quantity: item.quantity + quantity } : item) : [...current, { id: `item-${Date.now()}`, materialId: material.id, quantity }]);
    setRequestForm(current => ({ ...current, materialId: "", quantity: 1 }));
  };
  const submitRequest = () => {
    if (!requestItems.length) return flash("Inclua ao menos um material no pedido.");
    const sector = materials.find(item => item.id === requestItems[0].materialId)?.sector;
    if (!sector || !canManageSector(sector)) return flash("Não foi possível identificar o setor responsável por este pedido.");
    const id = `PED-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
    setRequests(current => [{ id, sector, requestedAt: new Date().toISOString(), requestedBy: currentUser, requestedByEmail: currentUserEmail, destination: requestForm.destination, purpose: requestForm.purpose, items: requestItems, status: inventoryRequestedStatus(sector), requestKind: "Rotina", origin: "Rotina" }, ...current]);
    auditInventory("Pedido de rotina enviado", `${id} • ${sector} • ${requestItems.length} item(ns) • ${requestForm.destination} • ${requestForm.purpose}`);
    setRequestItems([]);
    flash(`${id} enviado para separação.`);
  };
  const startNursingMaterialRequest = (request: InventoryRequest) => {
    if (!isNursingAssistant || request.status !== "Aguardando Enfermagem") return flash("Somente a Enfermagem pode preparar os materiais deste pedido.");
    setNursingRequestId(request.id);
    setNursingItems(request.items || []);
    setNursingMaterialId("");
    setNursingQuantity(1);
  };
  const addNursingMaterial = () => {
    const material = materials.find(item => item.id === nursingMaterialId);
    if (!material || nursingQuantity <= 0) return flash("Selecione um material e informe uma quantidade válida.");
    if (material.sector !== "Farmácia") return flash("Pedidos clínicos utilizam exclusivamente materiais cadastrados na Farmácia.");
    setNursingItems(current => current.some(item => item.materialId === material.id)
      ? current.map(item => item.materialId === material.id ? { ...item, quantity: item.quantity + nursingQuantity } : item)
      : [...current, { id: `item-enf-${Date.now()}`, materialId: material.id, quantity: nursingQuantity }]);
    setNursingMaterialId("");
    setNursingQuantity(1);
  };
  const forwardCareOrderToPharmacy = (request: InventoryRequest) => {
    if (!isNursingAssistant || request.status !== "Aguardando Enfermagem" || !request.authorizedByDoctor) return flash("O pedido precisa de autorização médica e preparo pela Enfermagem.");
    if (!nursingItems.length) return flash("Inclua os materiais necessários antes de solicitar à Farmácia.");
    const now = new Date().toISOString();
    setRequests(current => current.map(item => item.id === request.id ? { ...item, sector: "Farmácia", items: nursingItems, status: "Solicitado à Farmácia", forwardedAt: now, forwardedBy: currentUser, destination: "Setor de Enfermagem" } : item));
    auditInventory("Materiais solicitados à Farmácia", `${request.id} • Paciente: ${request.patient || "não informado"} • Médico: ${request.authorizedByDoctor} • Enfermagem: ${currentUser} • ${nursingItems.length} item(ns)`);
    setNursingRequestId(null);
    setNursingItems([]);
    flash(`${request.id} encaminhado à Farmácia com os materiais solicitados.`);
  };
  const releaseRequest = (request: InventoryRequest) => {
    if (!canManageSector(request.sector)) return flash(`Este pedido pertence à ${request.sector} e não pode ser liberado por este perfil.`);
    if (request.requestKind === "Medicação/Procedimento" && !isPharmacy) return flash("Pedidos clínicos são liberados exclusivamente pela Farmácia.");
    if (request.items.some(item => materials.find(material => material.id === item.materialId)?.sector !== request.sector)) return flash(`Revise o pedido: todos os itens devem pertencer à ${request.sector}.`);
    if (request.items.some(item => item.quantity > (materials.find(material => material.id === item.materialId)?.currentStock || 0))) return flash("Não há saldo suficiente para liberar todos os itens deste pedido.");
    const now = new Date().toISOString();
    setMaterials(current => current.map(material => { const requested = request.items.find(item => item.materialId === material.id); return requested ? { ...material, currentStock: material.currentStock - requested.quantity } : material; }));
    setMovements(current => [...request.items.map((item, index) => {
      const unitCost = materials.find(material => material.id === item.materialId)?.purchasePrice || 0;
      return { id: `mov-${Date.now()}-${index}`, materialId: item.materialId, sector: request.sector, type: "Saída" as const, quantity: item.quantity, date: now, responsible: currentUser, destination: request.destination, note: `Liberação do pedido ${request.id} para ${request.requestedBy}`, unitCost, totalValue: inventoryMovementValue(item.quantity, unitCost) };
    }), ...current]);
    setRequests(current => current.map(item => item.id === request.id ? { ...item, status: "Liberado", releasedAt: now, releasedBy: currentUser } : item));
    auditInventory(request.requestKind === "Medicação/Procedimento" ? "Materiais liberados pela Farmácia" : "Pedido liberado pelo estoque", `${request.id} • ${request.items.length} item(ns) • Solicitante: ${request.forwardedBy || request.requestedBy}`);
    flash(`${request.id} liberado para a Enfermagem.`);
  };
  const rejectRequest = (request: InventoryRequest) => {
    if (!canManageSector(request.sector)) return flash(`Este pedido pertence à ${request.sector} e não pode ser recusado por este perfil.`);
    setRequests(current => current.map(item => item.id === request.id ? { ...item, status: "Recusado", releasedAt: new Date().toISOString(), releasedBy: currentUser } : item));
    auditInventory(`Pedido recusado pela ${request.sector}`, `${request.id} • Solicitante: ${request.requestedBy}`);
  };
  const setItemUsedQuantity = (requestId: string, itemId: string, usedQuantity: number) => setRequests(current => current.map(request => request.id === requestId ? { ...request, items: request.items.map(item => item.id === itemId ? { ...item, usedQuantity: Math.max(0, Math.min(item.quantity, usedQuantity)) } : item) } : request));
  const completeRequest = (request: InventoryRequest) => {
    const items = request.items.map(item => { const used = item.usedQuantity ?? item.quantity; return { ...item, usedQuantity: used, outcome: used === 0 ? "Não utilizado" as const : used === item.quantity ? "Utilizado" as const : "Parcialmente utilizado" as const }; });
    const returns = items.filter(item => item.quantity - (item.usedQuantity || 0) > 0);
    const now = new Date().toISOString();
    setMaterials(current => current.map(material => { const returned = returns.find(item => item.materialId === material.id); return returned ? { ...material, currentStock: material.currentStock + returned.quantity - (returned.usedQuantity || 0) } : material; }));
    setMovements(current => [...returns.map((item, index) => {
      const quantity = item.quantity - (item.usedQuantity || 0);
      const unitCost = materials.find(material => material.id === item.materialId)?.purchasePrice || 0;
      return { id: `mov-ret-${Date.now()}-${index}`, materialId: item.materialId, sector: request.sector, type: "Entrada" as const, quantity, date: now, responsible: currentUser, destination: request.sector, note: `Devolução do material não utilizado — ${request.id}`, unitCost, totalValue: inventoryMovementValue(quantity, unitCost) };
    }), ...current]);
    setRequests(current => current.map(item => item.id === request.id ? { ...item, items, status: "Concluído", completedAt: now, completedBy: currentUser } : item));
    auditInventory("Utilização de materiais registrada", `${request.id} • ${items.map(item => `${materials.find(material => material.id === item.materialId)?.name}: ${item.usedQuantity}/${item.quantity}`).join("; ")}`);
    flash(`${request.id} concluído. Os itens não utilizados retornaram ao estoque.`);
  };
  const addMaterial = () => {
    const freeMedication = materialForm.sector === "Farmácia" && materialForm.category === "Medicamento" && materialForm.freeMedication;
    const normalizedMaterialForm = { ...materialForm, freeMedication, salePrice: freeMedication ? 0 : materialForm.salePrice };
    if (!materialForm.code.trim() || !materialForm.name.trim() || materialForm.currentStock < 0 || materialForm.minimumStock < 0) return flash("Informe código, material e quantidades válidas.");
    if (materialForm.purchasePrice <= 0 || (!freeMedication && materialForm.salePrice <= 0)) return flash("Informe o valor de compra e, para itens cobrados, o valor de venda.");
    if (!freeMedication && materialForm.salePrice < materialForm.purchasePrice) return flash("O valor de venda não pode ser inferior ao valor de compra.");
    const existingMaterial = findInventoryMaterialByCode(materials, materialForm.code);
    if (existingMaterial) {
      if (existingMaterial.sector !== materialForm.sector) return flash(`O código ${existingMaterial.code} já pertence à ${existingMaterial.sector}. Faça a reposição nesse setor.`);
      if (materialForm.currentStock <= 0) return flash("Este material já está cadastrado. Informe a quantidade comprada para repor o mesmo item.");
      if (!canManageSector(existingMaterial.sector)) return flash(`Seu perfil não pode repor materiais da ${existingMaterial.sector}.`);
      const now = new Date().toISOString();
      const replenished = replenishInventoryMaterial(existingMaterial, materialForm.currentStock, materialForm.purchasePrice, {
        name: materialForm.name.trim(), category: materialForm.category, unit: materialForm.unit,
        minimumStock: materialForm.minimumStock, batch: materialForm.batch, expiryDate: materialForm.expiryDate,
        location: materialForm.location, supplier: materialForm.supplier, salePrice: normalizedMaterialForm.salePrice, freeMedication,
        lastPurchaseDate: currentLocalDateKey(),
      });
      setMaterials(current => current.map(item => item.id === existingMaterial.id ? replenished : item));
      setMovements(current => [{ id: `mov-rep-${Date.now()}`, materialId: existingMaterial.id, sector: existingMaterial.sector, type: "Entrada", quantity: materialForm.currentStock, date: now, responsible: currentUser, destination: materialForm.location, note: `Reposição de compra • lote ${materialForm.batch || "não informado"}`, unitCost: materialForm.purchasePrice, totalValue: inventoryMovementValue(materialForm.currentStock, materialForm.purchasePrice) }, ...current]);
      auditInventory("Estoque do material reposto", `${existingMaterial.code} • ${existingMaterial.name} • entrada ${materialForm.currentStock} • saldo ${replenished.currentStock} • cadastro original preservado`);
      const nextSector = operationalSector || materialForm.sector;
      setMaterialForm({ code: "", name: "", sector: nextSector, category: "Material clínico", unit: "unidade", currentStock: 0, minimumStock: 0, batch: "", expiryDate: "", location: nextSector, supplier: "", purchasePrice: 0, salePrice: 0, freeMedication: false, lastPurchaseDate: currentLocalDateKey() });
      return flash(`Reposição registrada no item ${existingMaterial.code}. Saldo atual: ${replenished.currentStock} ${replenished.unit}(s).`);
    }
    const id = `mat-${Date.now()}`;
    setMaterials(current => [...current, { id, ...normalizedMaterialForm, active: true }]);
    if (materialForm.currentStock > 0) setMovements(current => [{ id: `mov-${Date.now()}`, materialId: id, sector: materialForm.sector, type: "Entrada", quantity: materialForm.currentStock, date: new Date().toISOString(), responsible: currentUser, destination: materialForm.location, note: "Saldo inicial", unitCost: materialForm.purchasePrice, totalValue: inventoryMovementValue(materialForm.currentStock, materialForm.purchasePrice) }, ...current]);
    const nextSector = operationalSector || materialForm.sector;
    setMaterialForm({ code: "", name: "", sector: nextSector, category: "Material clínico", unit: "unidade", currentStock: 0, minimumStock: 0, batch: "", expiryDate: "", location: nextSector, supplier: "", purchasePrice: 0, salePrice: 0, freeMedication: false, lastPurchaseDate: currentLocalDateKey() });
    flash(`Material incluído no estoque da ${materialForm.sector}.`);
  };
  const registerMovement = () => {
    const quantity = Number(movementForm.quantity);
    const material = materials.find(item => item.id === movementForm.materialId);
    if (!material || quantity <= 0) return flash("Selecione o material e informe uma quantidade válida.");
    if (!canManageSector(material.sector)) return flash(`Seu perfil não pode movimentar materiais da ${material.sector}.`);
    if (movementForm.type === "Saída" && quantity > material.currentStock) return flash("A saída não pode ser maior que o saldo disponível.");
    const unitCost = Number(movementForm.unitCost) || material.purchasePrice;
    if (unitCost <= 0) return flash("Informe o custo unitário desta movimentação.");
    const nextStock = movementForm.type === "Entrada" ? material.currentStock + quantity : movementForm.type === "Saída" ? material.currentStock - quantity : quantity;
    setMaterials(current => current.map(item => item.id !== material.id
      ? item
      : movementForm.type === "Entrada"
        ? replenishInventoryMaterial(item, quantity, unitCost, { lastPurchaseDate: currentLocalDateKey() })
        : { ...item, currentStock: nextStock }));
    setMovements(current => [{ id: `mov-${Date.now()}`, ...movementForm, sector: material.sector, unitCost, totalValue: inventoryMovementValue(quantity, unitCost), quantity, date: new Date().toISOString(), responsible: currentUser }, ...current]);
    setMovementForm(current => ({ ...current, quantity: 1, note: "" }));
    flash(`${movementForm.type} registrada. Saldo atual: ${nextStock} ${material.unit}(s).`);
  };
  const changeMaterialSector = (material: InventoryMaterial, sector: InventorySector) => {
    if (!isAdministrativeRole(currentRole) && currentRole !== "Gerente") return flash("Somente a Administração ou a Gerência pode reclassificar o setor de um material.");
    if (material.sector === sector) return;
    setMaterials(current => current.map(item => item.id === material.id ? { ...item, sector } : item));
    auditInventory("Setor do material alterado", `${material.code} • ${material.name} • ${material.sector} → ${sector}`);
    flash(`${material.name} transferido para o controle da ${sector}.`);
  };
  const addAsset = () => {
    if (!assetForm.patrimony.trim() || !assetForm.description.trim()) return flash("Informe o número patrimonial e a descrição do bem.");
    if (assets.some(item => normalizeLookupValue(item.patrimony) === normalizeLookupValue(assetForm.patrimony))) return flash("Este número patrimonial já está cadastrado.");
    setAssets(current => [...current, { id: `bem-${Date.now()}`, ...assetForm, status: "Em uso", note: "" }]);
    setAssetForm({ patrimony: "", description: "", category: "Equipamento clínico", brandModel: "", serialNumber: "", acquisitionDate: currentLocalDateKey(), value: 0, location: "Consultório 1", responsible: currentUser, condition: "Bom" });
    flash("Bem incluído no mapa-carga.");
  };
  const requestMaterialDeletion = (material: InventoryMaterial) => {
    if (!canManageSector(material.sector)) return flash(`Seu perfil não pode excluir materiais da ${material.sector}.`);
    if (material.currentStock !== 0) return flash("Para excluir o cadastro, registre primeiro a saída ou o ajuste até que o saldo fique zerado.");
    const hasOpenRequest = requests.some(request => !["Concluído", "Recusado"].includes(request.status) && request.items.some(item => item.materialId === material.id));
    if (hasOpenRequest) return flash("Este material possui pedido em aberto e não pode ser excluído.");
    setInventoryDeletion({ kind: "material", item: material });
  };
  const requestAssetDeletion = (asset: LoadMapAsset) => {
    if (!isWarehouse) return flash("Somente o Almoxarifado, a Gerência ou a Administração pode excluir bens do mapa de carga.");
    setInventoryDeletion({ kind: "asset", item: asset });
  };
  const confirmInventoryDeletion = () => {
    if (!inventoryDeletion) return;
    if (inventoryDeletion.kind === "material") {
      const material = inventoryDeletion.item;
      setMaterials(current => current.filter(item => item.id !== material.id));
      auditInventory("Cadastro de material excluído", `${material.code} • ${material.name} • ${material.sector} • saldo zero • movimentações históricas preservadas`);
      flash(`Cadastro ${material.code} excluído. O histórico de movimentações foi preservado.`);
    } else {
      const asset = inventoryDeletion.item;
      setAssets(current => current.filter(item => item.id !== asset.id));
      auditInventory("Bem excluído do mapa de carga", `${asset.patrimony} • ${asset.description} • ${asset.location} • situação anterior: ${asset.status}`);
      flash(`Bem ${asset.patrimony} excluído do mapa de carga.`);
    }
    setInventoryDeletion(null);
  };
  const filteredRequests = visibleRequests.filter(request => (sectorFilter === "Todos" || mode === "Procedures" || request.sector === sectorFilter) && (!normalizedSearch || normalizeLookupValue(`${request.id} ${request.sector} ${request.requestedBy} ${request.patient || ""} ${request.destination} ${request.purpose}`).includes(normalizedSearch)));
  const visibleMovements = movements.filter(movement => {
    const movementSector = materials.find(material => material.id === movement.materialId)?.sector || movement.sector;
    return canManageSector(movementSector) && (sectorFilter === "Todos" || movementSector === sectorFilter);
  });
  const activeAssets = assets.filter(item => item.status !== "Baixado");
  const assetLocations = new Set(activeAssets.map(item => item.location)).size;
  const proceduresAwaitingNursing = moduleRequests.filter(item => item.status === "Aguardando Enfermagem").length;
  const proceduresAwaitingPharmacy = moduleRequests.filter(item => item.status === "Solicitado à Farmácia").length;
  const proceduresCompleted = moduleRequests.filter(item => item.status === "Concluído").length;

  return <div className={`inventory-page inventory-page-${mode.toLocaleLowerCase()}`}>
    {mode === "Procedures" && <div className="inventory-metrics"><article><small>PEDIDOS CLÍNICOS</small><strong>{moduleRequests.length}</strong><span>procedimentos, exames e medicações</span></article><article className={proceduresAwaitingNursing ? "warning" : "ok"}><small>ENFERMAGEM</small><strong>{proceduresAwaitingNursing}</strong><span>aguardando preparo</span></article><article className={proceduresAwaitingPharmacy ? "warning" : "ok"}><small>FARMÁCIA</small><strong>{proceduresAwaitingPharmacy}</strong><span>aguardando liberação</span></article><article><small>CONCLUÍDOS</small><strong>{proceduresCompleted}</strong><span>com utilização registrada</span></article></div>}
    {mode === "Stock" && <div className="inventory-metrics"><article><small>{inventoryStockControl === "Medicamentos gratuitos" ? "GRATUITOS A CUSTO" : "ESTOQUE A CUSTO"}</small><strong>{money(stockSummary.costValue)}</strong><span>{stockSummary.activeItems} itens • {stockSummary.physicalUnits} unidades</span></article><article><small>{inventoryStockControl === "Medicamentos gratuitos" ? "DISPONIBILIDADE GRATUITA" : "ESTOQUE A VENDA"}</small><strong>{inventoryStockControl === "Medicamentos gratuitos" ? stockSummary.physicalUnits : money(stockSummary.saleValue)}</strong><span>{inventoryStockControl === "Medicamentos gratuitos" ? "unidades sem cobrança ao paciente" : `margem potencial ${money(stockSummary.potentialGrossMargin)}`}</span></article><article className={stockSummary.lowStockCount ? "warning" : "ok"}><small>REPOSIÇÃO</small><strong>{stockSummary.lowStockCount}</strong><span>{stockSummary.expiringCount} lote(s) vencem em 90 dias</span></article><article className={stockSummary.missingPriceCount ? "warning" : "ok"}><small>CADASTRO FINANCEIRO</small><strong>{stockSummary.missingPriceCount}</strong><span>{stockSummary.missingPriceCount ? "item(ns) sem preço completo" : inventoryStockControl === "Medicamentos gratuitos" ? "custos informados, sem venda" : "custos e vendas informados"}</span></article></div>}
    {mode === "LoadMap" && <div className="inventory-metrics"><article><small>BENS ATIVOS</small><strong>{activeAssets.length}</strong><span>móveis e equipamentos patrimoniados</span></article><article><small>VALOR PATRIMONIAL</small><strong>{money(totalAssets)}</strong><span>valor de aquisição sob carga</span></article><article className={assets.some(item => item.status === "Em manutenção") ? "warning" : "ok"}><small>MANUTENÇÃO</small><strong>{assets.filter(item => item.status === "Em manutenção").length}</strong><span>bens indisponíveis</span></article><article><small>LOCALIZAÇÕES</small><strong>{assetLocations}</strong><span>setores com bens sob responsabilidade</span></article></div>}

    <section className="panel inventory-module">
      <header className="inventory-toolbar"><nav>{moduleTabs.map(item => <button type="button" aria-pressed={tab === item} className={tab === item ? "active" : ""} key={item} onClick={() => openInventoryTab(item)}>{item === "Pedidos" && mode === "Stock" ? "Requisições internas" : item === "Pedidos" ? "Painel clínico" : item}</button>)}</nav><label>⌕<input value={search} onChange={event => setSearch(event.target.value)} placeholder={mode === "Procedures" ? "Buscar pedido, paciente ou procedimento" : mode === "LoadMap" ? "Buscar patrimônio, bem, local ou responsável" : "Buscar código, material, lote ou fornecedor"} /></label><button type="button" className="secondary" onClick={() => window.print()}>Imprimir relatório</button></header>
      {mode === "Stock" && <><div className="inventory-sector-switch"><div><b>Separação por setor responsável</b><span>Cadastros, saldos, movimentações e requisições permanecem separados.</span></div><nav>{!operationalSector && <button type="button" className={sectorFilter === "Todos" ? "active" : ""} onClick={() => { setSectorFilter("Todos"); setInventoryStockControl("Estoque padrão"); }}>Todos</button>}{inventorySectors.filter(sector => !operationalSector || sector === operationalSector).map(sector => <button type="button" className={sectorFilter === sector ? "active" : ""} key={sector} onClick={() => { setSectorFilter(sector); if (sector !== "Farmácia") setInventoryStockControl("Estoque padrão"); }}>{sector}</button>)}</nav></div><div className="inventory-stock-controls" aria-label="Controles separados do estoque da Farmácia"><button type="button" className={inventoryStockControl === "Estoque padrão" ? "active" : ""} onClick={() => { setInventoryStockControl("Estoque padrão"); setMaterialForm(current => ({ ...current, freeMedication: false })); }}><b>Estoque padrão</b><span>Itens cobrados e materiais dos setores</span></button>{isPharmacy && <button type="button" className={inventoryStockControl === "Medicamentos gratuitos" ? "active free" : "free"} onClick={() => { setSectorFilter("Farmácia"); setInventoryStockControl("Medicamentos gratuitos"); setMaterialForm(current => ({ ...current, sector: "Farmácia", category: "Medicamento", location: current.location === "Almoxarifado" ? "Farmácia" : current.location, freeMedication: true, salePrice: 0 })); }}><b>Medicamentos gratuitos</b><span>Controle separado, sem cobrança ao paciente</span></button>}</div></>}

      {tab === "Pedidos" && <>
        {mode === "Procedures" ? <div className="workflow-rule"><b>Fluxo de Procedimentos e Exames</b><span>Médico ou Recepção registra o pedido → Enfermagem prepara → Farmácia libera somente os materiais do seu estoque → Enfermagem registra a execução e o consumo → Recepção fecha a cobrança.</span></div> : <div className="workflow-rule"><b>Requisições internas por setor</b><span>Pedidos da Farmácia e do Almoxarifado são separados; um mesmo pedido não pode misturar itens dos dois estoques.</span></div>}
        {mode === "Stock" && <><div className="inventory-form movement medical-request-form"><h3>Novo pedido interno</h3><select value={requestForm.materialId} onChange={e => setRequestForm({...requestForm,materialId:e.target.value})}><option value="">Selecione um material *</option>{sectorMaterials.filter(item => item.active).map(item => <option key={item.id} value={item.id}>{item.sector} • {item.code} • {item.name} — disponível {item.currentStock}</option>)}</select><input aria-label="Quantidade" type="number" min="1" value={requestForm.quantity} onChange={e => setRequestForm({...requestForm,quantity:Number(e.target.value)})}/><input placeholder="Destino / setor" value={requestForm.destination} onChange={e => setRequestForm({...requestForm,destination:e.target.value})}/><input placeholder="Finalidade" value={requestForm.purpose} onChange={e => setRequestForm({...requestForm,purpose:e.target.value})}/><button className="secondary" onClick={addRequestItem}>＋ Adicionar item</button><button className="primary" disabled={!requestItems.length} onClick={submitRequest}>Enviar pedido ({requestItems.length})</button></div>{requestItems.length > 0 && <div className="request-basket"><b>Itens da requisição</b>{requestItems.map(item => <span key={item.id}>{materials.find(material => material.id === item.materialId)?.sector} • {materials.find(material => material.id === item.materialId)?.name} — {item.quantity}<button onClick={() => setRequestItems(current => current.filter(candidate => candidate.id !== item.id))}>Remover</button></span>)}</div>}</>}
        <div className="history-list inventory-requests">{filteredRequests.map(request => <article key={request.id}><div><b>{request.id} • {request.status}</b><small>Setor responsável: <strong>{request.sector}</strong></small><small>{request.requestKind === "Medicação/Procedimento" ? `${request.origin} • Paciente: ${request.patient || "não informado"} • Médico: ${request.authorizedByDoctor || "não informado"}` : `Solicitado por ${request.requestedBy}`} • {new Date(request.requestedAt).toLocaleString("pt-BR")}</small>{request.plan && <small>Convênio: {request.plan} • Cobrança: {request.billingStatus || "Não informada"}</small>}{request.forwardedBy && <small>Materiais solicitados à Farmácia por {request.forwardedBy}</small>}<small>{request.purpose}</small>{(request.careItems || []).map(item => <div className="request-item care-order-item" key={item.id}><span><b>{item.type}</b> • {item.description} • {item.quantity} × {money(item.unitPrice)}</span></div>)}{nursingRequestId === request.id && <div className="nursing-material-builder"><b>Materiais necessários para execução</b><div><select value={nursingMaterialId} onChange={e => setNursingMaterialId(e.target.value)}><option value="">Selecione o material da Farmácia *</option>{materials.filter(item => item.active && item.sector === "Farmácia").map(item => <option key={item.id} value={item.id}>{item.code} • {item.name} — saldo {item.currentStock}</option>)}</select><input aria-label="Quantidade solicitada" type="number" min="1" value={nursingQuantity} onChange={e => setNursingQuantity(Number(e.target.value))}/><button className="secondary" onClick={addNursingMaterial}>＋ Incluir</button></div>{nursingItems.map(item => <span key={item.id}>{materials.find(material => material.id === item.materialId)?.name} — {item.quantity}<button onClick={() => setNursingItems(current => current.filter(candidate => candidate.id !== item.id))}>Remover</button></span>)}<div className="form-actions"><button className="secondary" onClick={() => { setNursingRequestId(null); setNursingItems([]); }}>Cancelar</button><button className="primary" disabled={!nursingItems.length} onClick={() => forwardCareOrderToPharmacy(request)}>Solicitar à Farmácia</button></div></div>}{request.items.map(item => <div className="request-item" key={item.id}><span>{materials.find(material => material.id === item.materialId)?.name || "Material removido"} — solicitado: {item.quantity}</span>{request.status === "Liberado" && isNursingAssistant && <label>Utilizado: <input type="number" min="0" max={item.quantity} value={item.usedQuantity ?? item.quantity} onChange={e => setItemUsedQuantity(request.id,item.id,Number(e.target.value))}/></label>}{request.status === "Concluído" && <small>{item.outcome}: {item.usedQuantity ?? 0} de {item.quantity}</small>}</div>)}</div><div className="request-actions">{request.status === "Aguardando Enfermagem" && isNursingAssistant && nursingRequestId !== request.id && <button className="primary" onClick={() => startNursingMaterialRequest(request)}>Preparar materiais</button>}{(request.status === "Solicitado à Farmácia" || request.status === "Solicitado ao Almoxarifado") && canManageSector(request.sector) && (request.requestKind !== "Medicação/Procedimento" || isPharmacy) && <><button className="primary" onClick={() => releaseRequest(request)}>Liberar materiais</button><button className="secondary" onClick={() => rejectRequest(request)}>Recusar</button></>}{request.status === "Liberado" && isNursingAssistant && <button className="primary" onClick={() => completeRequest(request)}>Registrar utilização</button>}<Status tone={request.status === "Concluído" ? "green" : request.status === "Recusado" ? "red" : request.status === "Liberado" ? "blue" : "amber"}>{request.status}</Status></div></article>)}</div>{!filteredRequests.length && <div className="empty-state">Nenhum pedido registrado neste módulo.</div>}
      </>}

      {tab === "Estoque" && <>
        <div className="materials-governance"><div><b>Setor responsável obrigatório</b><span>Cada material pertence à Farmácia ou ao Almoxarifado, sem mistura de saldos e requisições.</span></div><div><b>Valorização automática</b><span>Saldo × custo e saldo × venda são recalculados a cada movimentação.</span></div><div><b>Reposição orientada</b><span>O sistema sugere compra para recompor duas vezes o estoque mínimo de cada setor.</span></div></div>
        <div className="inventory-form material-master-form"><h3>Cadastrar material ou repor item existente</h3><input placeholder="Código / SKU *" value={materialForm.code} onChange={e => setMaterialForm({...materialForm,code:e.target.value})}/><input placeholder="Nome do material *" value={materialForm.name} onChange={e => setMaterialForm({...materialForm,name:e.target.value})}/><select aria-label="Setor responsável pelo material" disabled={Boolean(operationalSector)} value={materialForm.sector} onChange={e => { const sector = normalizeInventorySector(e.target.value); setMaterialForm({...materialForm,sector,freeMedication:sector === "Farmácia" ? materialForm.freeMedication : false,location:materialForm.location === "Farmácia" || materialForm.location === "Almoxarifado" ? sector : materialForm.location}); }}><option>Farmácia</option><option>Almoxarifado</option></select><select value={materialForm.category} onChange={e => setMaterialForm({...materialForm,category:e.target.value,freeMedication:e.target.value === "Medicamento" ? materialForm.freeMedication : false})}><option>Material clínico</option><option>EPI</option><option>Medicamento</option><option>Higienização</option><option>Escritório</option></select><input placeholder="Unidade" value={materialForm.unit} onChange={e => setMaterialForm({...materialForm,unit:e.target.value})}/><input type="number" min="0" placeholder="Saldo inicial / quantidade comprada" value={materialForm.currentStock} onChange={e => setMaterialForm({...materialForm,currentStock:Number(e.target.value)})}/><input type="number" min="0" placeholder="Estoque mínimo" value={materialForm.minimumStock} onChange={e => setMaterialForm({...materialForm,minimumStock:Number(e.target.value)})}/><input placeholder="Lote" value={materialForm.batch} onChange={e => setMaterialForm({...materialForm,batch:e.target.value})}/><input type="date" title="Validade" value={materialForm.expiryDate} onChange={e => setMaterialForm({...materialForm,expiryDate:e.target.value})}/><input placeholder="Localização" value={materialForm.location} onChange={e => setMaterialForm({...materialForm,location:e.target.value})}/><input placeholder="Fornecedor" value={materialForm.supplier} onChange={e => setMaterialForm({...materialForm,supplier:e.target.value})}/><input aria-label="Valor de compra" type="number" min="0.01" step="0.01" placeholder="Valor de compra *" value={materialForm.purchasePrice || ""} onChange={e => setMaterialForm({...materialForm,purchasePrice:Number(e.target.value)})}/><input aria-label="Valor de venda" disabled={materialForm.freeMedication} type="number" min="0.01" step="0.01" placeholder={materialForm.freeMedication ? "Gratuito ao paciente" : "Valor de venda *"} value={materialForm.freeMedication ? "" : materialForm.salePrice || ""} onChange={e => setMaterialForm({...materialForm,salePrice:Number(e.target.value)})}/>{materialForm.sector === "Farmácia" && materialForm.category === "Medicamento" && <label className="inventory-free-medication"><input type="checkbox" checked={materialForm.freeMedication} onChange={event => setMaterialForm({...materialForm,freeMedication:event.target.checked,salePrice:event.target.checked ? 0 : materialForm.salePrice})}/><span><b>Medicamento gratuito</b><small>Não gerar valor de venda ou cobrança ao paciente.</small></span></label>}<button className="primary" onClick={addMaterial}>＋ Cadastrar / Repor estoque</button></div>
        {reorderPlan.length > 0 && <section className="reorder-plan"><header><div><small>PLANO DE REPOSIÇÃO</small><h3>Materiais abaixo do nível mínimo</h3></div><b>Capital estimado: {money(reorderPlan.reduce((total, item) => total + item.quantity * item.material.purchasePrice, 0))}</b></header><div>{reorderPlan.map(({material, quantity}) => <article key={material.id}><span>{material.code}</span><div><b>{material.name}</b><small>Saldo {material.currentStock} • mínimo {material.minimumStock} • fornecedor {material.supplier}</small></div><strong>Comprar {quantity}</strong><em>{money(quantity * material.purchasePrice)}</em><button className="secondary" onClick={() => { setMovementForm(current => ({...current,materialId:material.id,type:"Entrada",quantity,unitCost:material.purchasePrice,destination:material.location,note:"Reposição de compra"})); setTab("Movimentações"); }}>Repor agora</button></article>)}</div></section>}
        <div className="table-wrap inventory-valuation-table"><table><thead><tr><th>CÓDIGO / MATERIAL</th><th>SETOR RESPONSÁVEL</th><th>FORNECEDOR / LOTE</th><th>SALDO / COBERTURA</th><th>COMPRA</th><th>VENDA</th><th>MARGEM</th><th>VALOR EM ESTOQUE</th><th>SITUAÇÃO</th><th>AÇÃO</th></tr></thead><tbody>{visibleMaterials.map(item => { const coverage = estimatedStockCoverageDays(item, movements, referenceDate); const missingPrice = item.purchasePrice <= 0 || (!item.freeMedication && item.salePrice <= 0); return <tr className={missingPrice ? "inventory-price-missing" : item.freeMedication ? "inventory-free-row" : ""} key={item.id}><td><b>{item.code} • {item.name}</b><small>{item.category} • {item.unit} • {item.location}</small>{item.freeMedication && <span className="inventory-free-badge">GRATUITO AO PACIENTE</span>}</td><td><select aria-label={`Setor responsável por ${item.name}`} disabled={!isAdministrativeRole(currentRole) && currentRole !== "Gerente"} value={item.sector} onChange={event => changeMaterialSector(item, normalizeInventorySector(event.target.value))}><option>Farmácia</option><option>Almoxarifado</option></select></td><td>{item.supplier}<small>{item.batch || "Sem lote"} • {item.expiryDate ? formatDate(item.expiryDate) : "Sem validade"}</small></td><td><b>{item.currentStock} {item.unit}(s)</b><small>Mínimo {item.minimumStock} • {coverage === null ? "sem consumo no mês" : `${coverage} dias de cobertura`}</small></td><td><b>{money(item.purchasePrice)}</b><small>Custo unitário vigente</small></td><td><b>{item.freeMedication ? "Gratuito" : money(item.salePrice)}</b><small>{item.freeMedication ? "Sem cobrança ao paciente" : "Venda unitária vigente"}</small></td><td><b>{item.freeMedication ? "—" : `${materialGrossMarginPercent(item).toFixed(1)}%`}</b><small>{item.freeMedication ? "Distribuição gratuita" : `${money(item.salePrice - item.purchasePrice)} por ${item.unit}`}</small></td><td><b>{money(materialCostValue(item))}</b><small>Venda: {money(materialSaleValue(item))}</small></td><td><Status tone={item.currentStock <= item.minimumStock ? "amber" : missingPrice ? "red" : "green"}>{item.currentStock <= item.minimumStock ? "Repor" : missingPrice ? "Precificar" : item.freeMedication ? "Gratuito" : "Regular"}</Status></td><td><div className="inventory-row-actions"><button className="action" onClick={() => openPriceAdjustment(item)}>Ajustar preços</button><button className="action" onClick={() => { setMovementForm(current => ({...current,materialId:item.id,unitCost:item.purchasePrice})); setTab("Movimentações"); }}>Movimentar</button><button className="secondary" onClick={() => { setMovementForm(current => ({...current,materialId:item.id,type:"Entrada",quantity:Math.max(1,suggestedReorderQuantity(item)),unitCost:item.purchasePrice,destination:item.location,note:"Reposição de compra"})); setTab("Movimentações"); }}>Repor</button><button className="action inventory-delete" onClick={() => requestMaterialDeletion(item)}>Excluir</button></div></td></tr>; })}</tbody></table></div>
        <section className="inventory-price-history"><header><div><small>CONTROLE FINANCEIRO DE PREÇOS</small><h3>Histórico de ajustes</h3><p>Cada alteração preserva os valores anterior e novo, o motivo, o responsável e o impacto sobre o saldo existente.</p></div></header><div className="inventory-price-metrics"><article><small>AJUSTES REGISTRADOS</small><b>{priceAdjustmentSummary.count}</b></article><article><small>IMPACTO NO CUSTO DO SALDO</small><b>{money(priceAdjustmentSummary.purchaseStockImpact)}</b></article><article><small>IMPACTO POTENCIAL NA VENDA</small><b>{money(priceAdjustmentSummary.saleStockImpact)}</b></article></div><div className="table-wrap"><table><thead><tr><th>DATA</th><th>MATERIAL</th><th>COMPRA</th><th>VENDA</th><th>SALDO / IMPACTO</th><th>MOTIVO</th><th>RESPONSÁVEL</th></tr></thead><tbody>{visiblePriceAdjustments.map(adjustment => <tr key={adjustment.id}><td>{adjustment.adjustedAt ? new Date(adjustment.adjustedAt).toLocaleString("pt-BR") : "—"}</td><td><b>{materials.find(material => material.id === adjustment.materialId)?.name || "Material removido"}</b><small>{adjustment.sector}</small></td><td>{money(adjustment.previousPurchasePrice)} → <b>{money(adjustment.newPurchasePrice)}</b></td><td>{money(adjustment.previousSalePrice)} → <b>{money(adjustment.newSalePrice)}</b></td><td>{adjustment.stockAtAdjustment} unidade(s)<small>Custo: {money(adjustment.purchaseStockImpact)} • Venda: {money(adjustment.saleStockImpact)}</small></td><td>{adjustment.reason}</td><td>{adjustment.adjustedBy}<small>{adjustment.adjustedByEmail}</small></td></tr>)}</tbody></table></div>{!visiblePriceAdjustments.length && <div className="empty-state">Nenhum ajuste de preço registrado para o filtro atual.</div>}</section>
      </>}

      {tab === "Movimentações" && <><div className="inventory-form movement"><h3>Registrar movimentação valorizada</h3><select value={movementForm.materialId} onChange={e => { const material = materials.find(item => item.id === e.target.value); setMovementForm({...movementForm,materialId:e.target.value,unitCost:material?.purchasePrice || 0}); }}><option value="">Selecione o material *</option>{sectorMaterials.filter(item => item.active).map(item => <option value={item.id} key={item.id}>{item.sector} • {item.code} • {item.name} — saldo {item.currentStock}</option>)}</select><select value={movementForm.type} onChange={e => setMovementForm({...movementForm,type:e.target.value as InventoryMovement["type"]})}><option>Entrada</option><option>Saída</option><option>Ajuste</option></select><input aria-label="Quantidade da movimentação" type="number" min="1" value={movementForm.quantity} onChange={e => setMovementForm({...movementForm,quantity:Number(e.target.value)})}/><input aria-label="Custo unitário da movimentação" type="number" min="0.01" step="0.01" placeholder="Custo unitário" value={movementForm.unitCost || ""} onChange={e => setMovementForm({...movementForm,unitCost:Number(e.target.value)})}/><input placeholder="Destino / setor" value={movementForm.destination} onChange={e => setMovementForm({...movementForm,destination:e.target.value})}/><input placeholder="Nota fiscal / observação" value={movementForm.note} onChange={e => setMovementForm({...movementForm,note:e.target.value})}/><button className="primary" onClick={registerMovement}>Registrar</button></div><div className="table-wrap"><table><thead><tr><th>DATA</th><th>SETOR</th><th>MATERIAL</th><th>TIPO</th><th>QUANTIDADE</th><th>CUSTO UNIT.</th><th>VALOR TOTAL</th><th>DESTINO</th><th>RESPONSÁVEL</th><th>OBSERVAÇÃO</th></tr></thead><tbody>{visibleMovements.map(item => <tr key={item.id}><td>{new Date(item.date).toLocaleString("pt-BR")}</td><td><b>{materials.find(material => material.id === item.materialId)?.sector || item.sector}</b></td><td><b>{materials.find(material => material.id === item.materialId)?.name || "Material removido"}</b></td><td><Status tone={item.type === "Entrada" ? "green" : item.type === "Saída" ? "amber" : "blue"}>{item.type}</Status></td><td>{item.quantity}</td><td>{money(item.unitCost)}</td><td><b>{money(item.totalValue)}</b></td><td>{item.destination || "—"}</td><td>{item.responsible}</td><td>{item.note || "—"}</td></tr>)}</tbody></table></div></>}

      {tab === "Mapa-Carga" && <><div className="materials-governance"><div><b>Responsabilidade patrimonial</b><span>Cada bem permanece vinculado a um local e a um responsável pela carga.</span></div><div><b>Rastreabilidade</b><span>Patrimônio, série, aquisição, valor e estado acompanham todo o ciclo do bem.</span></div><div><b>Gestão de indisponibilidade</b><span>Manutenção e baixa ficam visíveis sem apagar o histórico patrimonial.</span></div></div><div className="inventory-form asset"><h3>Novo bem patrimoniado</h3><input placeholder="Nº patrimônio *" value={assetForm.patrimony} onChange={e => setAssetForm({...assetForm,patrimony:e.target.value})}/><input placeholder="Descrição *" value={assetForm.description} onChange={e => setAssetForm({...assetForm,description:e.target.value})}/><select value={assetForm.category} onChange={e => setAssetForm({...assetForm,category:e.target.value})}><option>Equipamento clínico</option><option>Mobiliário clínico</option><option>Mobiliário administrativo</option><option>Equipamento de informática</option></select><input placeholder="Marca / modelo" value={assetForm.brandModel} onChange={e => setAssetForm({...assetForm,brandModel:e.target.value})}/><input placeholder="Número de série" value={assetForm.serialNumber} onChange={e => setAssetForm({...assetForm,serialNumber:e.target.value})}/><input type="date" title="Data de aquisição" value={assetForm.acquisitionDate} onChange={e => setAssetForm({...assetForm,acquisitionDate:e.target.value})}/><input type="number" min="0" step="0.01" placeholder="Valor de aquisição" value={assetForm.value} onChange={e => setAssetForm({...assetForm,value:Number(e.target.value)})}/><input placeholder="Localização" value={assetForm.location} onChange={e => setAssetForm({...assetForm,location:e.target.value})}/><input placeholder="Responsável pela carga" value={assetForm.responsible} onChange={e => setAssetForm({...assetForm,responsible:e.target.value})}/><select value={assetForm.condition} onChange={e => setAssetForm({...assetForm,condition:e.target.value as LoadMapAsset["condition"]})}><option>Ótimo</option><option>Bom</option><option>Regular</option><option>Inservível</option></select><button className="primary" onClick={addAsset}>＋ Cadastrar bem</button></div><div className="load-map-heading"><div><small>MAPA DE CARGA VIVACLIN SAÚDE</small><h3>Móveis e equipamentos por localização e responsável</h3></div><b>Valor total: {money(totalAssets)}</b></div><div className="table-wrap"><table><thead><tr><th>PATRIMÔNIO</th><th>DESCRIÇÃO</th><th>MARCA / SÉRIE</th><th>AQUISIÇÃO / VALOR</th><th>LOCAL / RESPONSÁVEL</th><th>ESTADO</th><th>STATUS</th><th>AÇÃO</th></tr></thead><tbody>{visibleAssets.map(item => <tr key={item.id}><td><b>{item.patrimony}</b></td><td><b>{item.description}</b><small>{item.category}</small></td><td>{item.brandModel || "—"}<small>{item.serialNumber || "Sem nº de série"}</small></td><td>{item.acquisitionDate ? formatDate(item.acquisitionDate) : "Não informada"}<small>{money(item.value)}</small></td><td>{item.location}<small>{item.responsible}</small></td><td><select value={item.condition} onChange={e => setAssets(current => current.map(asset => asset.id === item.id ? {...asset,condition:e.target.value as LoadMapAsset["condition"]} : asset))}><option>Ótimo</option><option>Bom</option><option>Regular</option><option>Inservível</option></select></td><td><select value={item.status} onChange={e => setAssets(current => current.map(asset => asset.id === item.id ? {...asset,status:e.target.value as LoadMapAsset["status"]} : asset))}><option>Em uso</option><option>Em manutenção</option><option>Baixado</option></select></td><td><button className="action inventory-delete" onClick={() => requestAssetDeletion(item)}>Excluir</button></td></tr>)}</tbody></table></div></>}
      {priceAdjustment && (() => { const material = materials.find(item => item.id === priceAdjustment.materialId); if (!material) return null; const purchaseImpact = priceAdjustmentImpact(material.currentStock, material.purchasePrice, priceAdjustment.purchasePrice); const effectiveSalePrice = priceAdjustment.freeMedication ? 0 : priceAdjustment.salePrice; const saleImpact = priceAdjustmentImpact(material.currentStock, material.salePrice, effectiveSalePrice); return <div className="confirmation-backdrop" role="presentation"><div className="confirmation-dialog inventory-price-dialog" role="dialog" aria-modal="true" aria-labelledby="inventory-price-title"><div className="confirmation-icon">$</div><div><small>AJUSTE CONTROLADO DE PREÇO</small><h2 id="inventory-price-title">{material.code} • {material.name}</h2><p>Saldo atual: <b>{material.currentStock} {material.unit}(s)</b>. O impacto é calculado sobre esse saldo e ficará preservado no histórico financeiro.</p><div className="inventory-price-form"><label>Valor de compra anterior<input value={material.purchasePrice.toFixed(2)} disabled /></label><label>Novo valor de compra<input aria-label="Novo valor de compra" type="number" min="0" step="0.01" value={priceAdjustment.purchasePrice} onChange={event => setPriceAdjustment(current => current ? { ...current, purchasePrice: Number(event.target.value) } : current)} /></label><label>Valor de venda anterior<input value={material.salePrice.toFixed(2)} disabled /></label><label>Novo valor de venda<input aria-label="Novo valor de venda" disabled={priceAdjustment.freeMedication} type="number" min="0" step="0.01" value={priceAdjustment.freeMedication ? 0 : priceAdjustment.salePrice} onChange={event => setPriceAdjustment(current => current ? { ...current, salePrice: Number(event.target.value) } : current)} /></label>{material.sector === "Farmácia" && material.category === "Medicamento" && <label className="inventory-price-reason inventory-free-medication"><input type="checkbox" checked={priceAdjustment.freeMedication} onChange={event => setPriceAdjustment(current => current ? { ...current, freeMedication: event.target.checked } : current)}/><span><b>Medicamento gratuito</b><small>Zera o valor de venda e impede cobrança ao paciente.</small></span></label>}<label className="inventory-price-reason">Motivo da alteração *<textarea aria-label="Motivo do ajuste de preço" placeholder="Ex.: reajuste do fornecedor, correção de cadastro ou atualização comercial" value={priceAdjustment.reason} onChange={event => setPriceAdjustment(current => current ? { ...current, reason: event.target.value } : current)} /></label></div><div className="inventory-price-impact"><span>Impacto no custo do saldo <b>{money(purchaseImpact)}</b></span><span>Impacto potencial na venda <b>{money(saleImpact)}</b></span></div><em>Registro vinculado a {currentUser} ({currentUserEmail}).</em></div><div className="confirmation-actions"><button className="secondary" onClick={() => setPriceAdjustment(null)}>Cancelar</button><button className="primary" onClick={confirmPriceAdjustment}>Confirmar ajuste</button></div></div></div>; })()}
      {inventoryDeletion && <div className="confirmation-backdrop" role="presentation"><div className="confirmation-dialog" role="dialog" aria-modal="true" aria-labelledby="inventory-delete-title"><div className="confirmation-icon">!</div><div><small>EXCLUSÃO CONTROLADA</small><h2 id="inventory-delete-title">Excluir {inventoryDeletion.kind === "material" ? "cadastro do material" : "bem do mapa de carga"}?</h2><p>{inventoryDeletion.kind === "material" ? `${inventoryDeletion.item.code} • ${inventoryDeletion.item.name}. O cadastro será removido, mas as movimentações e auditorias anteriores continuarão preservadas.` : `${inventoryDeletion.item.patrimony} • ${inventoryDeletion.item.description}. Para descarte patrimonial normal, prefira o status Baixado; use excluir somente para cadastro incorreto ou duplicado.`}</p><em>Esta ação exige confirmação e ficará registrada na Auditoria.</em></div><div className="confirmation-actions"><button className="secondary" onClick={() => setInventoryDeletion(null)}>Voltar</button><button className="action appointment-delete-confirm" onClick={confirmInventoryDeletion}>Sim, excluir registro</button></div></div></div>}
    </section>
  </div>;
}

function Module({
  agendaNavigationMenu,
  globalPatientKey, globalPatientQuery, view, setView, appointmentToEdit, openAppointmentEditor, bookingPatient, openPatientBooking, agendaBooking, agendaReturn, navigateToAgendaBooking, returnToAgenda, returnBookingReference, openReturnEditor, selectedMedicalAppointmentKey, setSelectedMedicalAppointmentKey, filtered, globalPatientSelection, setCheckins, flash, patients, setPatients,
  appointmentList, setAppointmentList, appointmentScheduleChanges, setAppointmentScheduleChanges, persistClinicState, reflectInvoicePayment, persistPatient, currentUser, currentUserEmail, currentRole, currentClinicFunction, isPreviewSession,
  users, setUsers, professionals, setProfessionals, scheduleBlocks, setScheduleBlocks,
  administrativeAudits, setAdministrativeAudits, savedMedicalNotes, setSavedMedicalNotes,
  medicalEvolutions, setMedicalEvolutions, medicalPrescriptions, setMedicalPrescriptions, medicalAudits, setMedicalAudits,
  clinicDetails, setClinicDetails, configItems, setConfigItems, consultationIntervals, setConsultationIntervals, weeklySchedules, setWeeklySchedules,
  pricingRules, setPricingRules, transferRules, setTransferRules, professionalPayments, setProfessionalPayments,
  inventoryMaterials, setInventoryMaterials, inventoryMovements, setInventoryMovements, inventoryPriceAdjustments, setInventoryPriceAdjustments, inventoryRequests, setInventoryRequests,
  loadMapAssets, setLoadMapAssets, marketingAcquisitionStatistics, prescriptionSpecialties, setPrescriptionSpecialties,
}: {
  agendaNavigationMenu: (professionalId?: number) => React.ReactNode;
  view: View; setView: (view: View, appointmentKey?: string) => void;
  appointmentToEdit?: AppointmentRecord;
  openAppointmentEditor: (appointment: AppointmentRecord) => void;
  bookingPatient?: PatientRecord;
  openPatientBooking: (patient: PatientRecord) => void;
  agendaBooking?: AgendaSelection;
  agendaReturn?: Pick<AgendaSelection, "date" | "professionalId">;
  navigateToAgendaBooking: (slot: AgendaSelection) => void;
  returnToAgenda: (selection: Pick<AgendaSelection, "date" | "professionalId">) => void;
  returnBookingReference?: AppointmentRecord;
  openReturnEditor: (reference: AppointmentRecord) => void;
  selectedMedicalAppointmentKey: string | null;
  setSelectedMedicalAppointmentKey: (appointmentKey: string | null) => void;
  globalPatientKey: string; globalPatientQuery: string;
  filtered: AppointmentRecord[]; globalPatientSelection?: { name: string; key: string };
  setCheckins: React.Dispatch<React.SetStateAction<Record<string,string>>>; flash: (s:string) => void;
  patients: PatientRecord[]; setPatients: React.Dispatch<React.SetStateAction<PatientRecord[]>>;
  appointmentList: AppointmentRecord[]; setAppointmentList: React.Dispatch<React.SetStateAction<AppointmentRecord[]>>;
  appointmentScheduleChanges: AppointmentScheduleChange[];
  setAppointmentScheduleChanges: React.Dispatch<React.SetStateAction<AppointmentScheduleChange[]>>;
  persistClinicState: (payload: Partial<ClinicStatePayload>) => Promise<void>;
  reflectInvoicePayment: (invoice: PlanInvoice) => void;
  persistPatient: (patient: PatientRecord, previousName?: string) => Promise<PatientRecord>;
  currentUser: string; currentUserEmail: string; currentRole: UserRole; currentClinicFunction: InventoryClinicFunction | ""; isPreviewSession: boolean;
  users: UserAccount[]; setUsers: React.Dispatch<React.SetStateAction<UserAccount[]>>;
  professionals: ProfessionalRecord[]; setProfessionals: React.Dispatch<React.SetStateAction<ProfessionalRecord[]>>;
  scheduleBlocks: ScheduleBlock[]; setScheduleBlocks: React.Dispatch<React.SetStateAction<ScheduleBlock[]>>;
  administrativeAudits: Record<string, AdministrativeAuditRecord[]>;
  setAdministrativeAudits: React.Dispatch<React.SetStateAction<Record<string, AdministrativeAuditRecord[]>>>;
  savedMedicalNotes: Record<string, string>;
  setSavedMedicalNotes: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  medicalEvolutions: Record<string, MedicalEvolutionRecord[]>;
  setMedicalEvolutions: React.Dispatch<React.SetStateAction<Record<string, MedicalEvolutionRecord[]>>>;
  medicalPrescriptions: Record<string, MedicalPrescriptionRecord[]>;
  setMedicalPrescriptions: React.Dispatch<React.SetStateAction<Record<string, MedicalPrescriptionRecord[]>>>;
  medicalAudits: MedicalAuditRecord[];
  setMedicalAudits: React.Dispatch<React.SetStateAction<MedicalAuditRecord[]>>;
  clinicDetails: ClinicDetails;
  configItems: Record<string, SettingItem[]>;
  setClinicDetails: React.Dispatch<React.SetStateAction<ClinicDetails>>;
  setConfigItems: React.Dispatch<React.SetStateAction<Record<string, SettingItem[]>>>;
  weeklySchedules: WeeklySchedules; setWeeklySchedules: React.Dispatch<React.SetStateAction<WeeklySchedules>>;
  consultationIntervals: ConsultationIntervals;
  setConsultationIntervals: React.Dispatch<React.SetStateAction<ConsultationIntervals>>;
  pricingRules: PricingRule[];
  setPricingRules: React.Dispatch<React.SetStateAction<PricingRule[]>>;
  transferRules: ProfessionalTransferRule[];
  setTransferRules: React.Dispatch<React.SetStateAction<ProfessionalTransferRule[]>>;
  professionalPayments: Record<string, number>;
  setProfessionalPayments: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  inventoryMaterials: InventoryMaterial[];
  setInventoryMaterials: React.Dispatch<React.SetStateAction<InventoryMaterial[]>>;
  inventoryMovements: InventoryMovement[];
  setInventoryMovements: React.Dispatch<React.SetStateAction<InventoryMovement[]>>;
  inventoryPriceAdjustments: InventoryPriceAdjustment[];
  setInventoryPriceAdjustments: React.Dispatch<React.SetStateAction<InventoryPriceAdjustment[]>>;
  inventoryRequests: InventoryRequest[];
  setInventoryRequests: React.Dispatch<React.SetStateAction<InventoryRequest[]>>;
  loadMapAssets: LoadMapAsset[];
  setLoadMapAssets: React.Dispatch<React.SetStateAction<LoadMapAsset[]>>;
  prescriptionSpecialties: Record<string, string[]>;
  setPrescriptionSpecialties: React.Dispatch<React.SetStateAction<Record<string, string[]>>>;
  marketingAcquisitionStatistics: MarketingAcquisitionStatistics | null;
}) {
  const [showPatientForm, setShowPatientForm] = useState(false);
  const [editingPatientName, setEditingPatientName] = useState<string | null>(null);
  const [patientSaveBusy, setPatientSaveBusy] = useState(false);
  const [reopenDraft, setReopenDraft] = useState<{ appointment: AppointmentRecord; date: string; time: string; plan: string; reason: string; confirmPaidCorrection: boolean; reopen: boolean; annul?: boolean } | null>(null);
  const [reopenBusy, setReopenBusy] = useState(false);
  const [reopenError, setReopenError] = useState("");
  const canCorrectMistakenFinalization = (item: AppointmentRecord) =>
    currentRole === "Master" && normalizeAppointmentWorkflowStatus(item.status) === "Finalizada" && normalizeLookupValue(item.consultationType) === "consulta";
  const [returnCorrection, setReturnCorrection] = useState<{ appointment: AppointmentRecord; originKey: string; reason: string } | null>(null);
  const [returnCorrectionBusy, setReturnCorrectionBusy] = useState(false);
  const [returnCorrectionError, setReturnCorrectionError] = useState("");
  const [doctorCorrection, setDoctorCorrection] = useState<{ appointment: AppointmentRecord; doctorId: string; reason: string } | null>(null);
  const [doctorCorrectionBusy, setDoctorCorrectionBusy] = useState(false);
  const [doctorCorrectionError, setDoctorCorrectionError] = useState("");

  const [patientSearch, setPatientSearchState] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedPatientKey, setSelectedPatientKey] = useState("");
  const [bookingPatientSearch, setBookingPatientSearch] = useState(appointmentToEdit?.patient ?? returnBookingReference?.patient ?? bookingPatient?.name ?? "");
  const [bookingSearchFocused, setBookingSearchFocused] = useState(false);
  const [historyPatient, setHistoryPatient] = useState<PatientRecord | null>(null);
  const setPatientSearch = (value: string) => {
    setPatientSearchState(value);
    setSelectedPatientKey("");
    setHistoryPatient(null);
  };
  const emptyPatientForm: PatientRecord = { name: "", acquisitionSource: "", phone: "", cpf: "", rg: "", passport: "", nationality: "Brasileira", email: "", birthDate: "", googleAdOrigin: "Não", zipCode: "", street: "", number: "", complement: "", neighborhood: "", city: "", state: "MG", guardianName: "", guardianRelationship: "", guardianPhone: "", guardianCpf: "" };
  const [patientForm, setPatientForm] = useState(emptyPatientForm);
  const marketingToday = currentLocalDateKey();
  const [marketingPeriodMode, setMarketingPeriodMode] = useState<"all" | "day" | "month" | "year" | "custom">("all");
  const [marketingDay, setMarketingDay] = useState(marketingToday);
  const [marketingMonth, setMarketingMonth] = useState(marketingToday.slice(0, 7));
  const [marketingYear, setMarketingYear] = useState(marketingToday.slice(0, 4));
  const [marketingStartDate, setMarketingStartDate] = useState(marketingToday.slice(0, 8) + "01");
  const [marketingEndDate, setMarketingEndDate] = useState(marketingToday);
  const [marketingSourceFilter, setMarketingSourceFilter] = useState("");
  const [appliedMarketingPeriod, setAppliedMarketingPeriod] = useState<{ startDate: string | null; endDate: string | null }>({ startDate: null, endDate: null });
  const [appliedMarketingSourceFilter, setAppliedMarketingSourceFilter] = useState("");
  const [filteredMarketingStatistics, setFilteredMarketingStatistics] = useState<MarketingAcquisitionStatistics | null>(null);
  const [marketingPeriodBusy, setMarketingPeriodBusy] = useState(false);
  const [showMarketingBirthdays, setShowMarketingBirthdays] = useState(false);
  const [showMarketingExport, setShowMarketingExport] = useState(false);
  const [booking, setBooking] = useState<ReturnType<typeof bookingFromAppointment>>(() => {
    if (appointmentToEdit) return bookingFromAppointment(appointmentToEdit);
    if (!returnBookingReference) {
      const draft = newBooking();
      if (agendaBooking) {
        return {
          ...draft,
          date: agendaBooking.date,
          time: agendaBooking.time,
          professional: agendaBooking.professional,
          specialty: agendaBooking.specialties[0] ?? draft.specialty,
          consultationType: agendaBooking.consultationType,
          modality: agendaBooking.modality ?? draft.modality,
        };
      }
      return bookingPatient ? {
        ...draft,
        patient: bookingPatient.name,
        patientId: bookingPatient.id,
        plan: bookingPatient.preferredPlan || draft.plan,
      } : draft;
    }
    const draft = bookingFromAppointment(returnBookingReference);
    const activeProfessionals = professionals.filter(item => item.active && professionalServesSpecialty(item, draft.specialty));
    const matchingProfessionals = activeProfessionals.filter(item => professionalNameMatches(item.name, draft.professional));
    const professional = activeProfessionals.find(item => item.name === draft.professional)?.name ??
      (matchingProfessionals.length === 1 ? matchingProfessionals[0].name : draft.professional);
    const today = currentLocalDateKey();
    const { firstDate } = returnWindow(returnBookingReference.date);
    return { ...draft, professional, date: today < firstDate ? firstDate : today, time: "", consultationType: "Retorno", isReturn: true, externalClassification: false };
  });
  const [selectedAestheticService, setSelectedAestheticService] = useState(appointmentToEdit?.aestheticService ?? "");
  const [bookingDiscountDraft, setBookingDiscountDraft] = useState<{ patientKey: string; mode: BookingDiscount["mode"]; value: string; reason: string } | null>(null);
  const [agendaSpecialtyPending, setAgendaSpecialtyPending] = useState(() => Boolean(agendaBooking && agendaBooking.specialties.length !== 1));
  const [pendingScheduleChange, setPendingScheduleChange] = useState<AppointmentRecord | null>(null);
  const [editingAppointmentKey, setEditingAppointmentKey] = useState<string | null>(() => appointmentToEdit ? appointmentKey(appointmentToEdit) : null);
  const appointmentFormRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (appointmentToEdit || returnBookingReference) appointmentFormRef.current?.scrollIntoView({ block: "start" });
  }, [appointmentToEdit, returnBookingReference]);
  const [appointmentPendingDeletion, setAppointmentPendingDeletion] = useState<AppointmentRecord | null>(null);
  const [appointmentDeletionBusy, setAppointmentDeletionBusy] = useState(false);
  const [appointmentPendingCancellation, setAppointmentPendingCancellation] = useState<AppointmentRecord | null>(null);
  const [lateReturnConfirmation, setLateReturnConfirmation] = useState<{ deadline: string; justification: string } | null>(null);
  const [pendingRescheduleSave, setPendingRescheduleSave] = useState<{ previous: AppointmentRecord; next: AppointmentRecord } | null>(null);
  const [appointmentSaveFeedback, setAppointmentSaveFeedback] = useState<{ phase: "saving" | "saved" | "error"; message: string } | null>(null);
  const appointmentSaving = appointmentSaveFeedback?.phase === "saving";
  const [scheduleChangeBusy, setScheduleChangeBusy] = useState(false);
  const [appointmentTransitionBusyKey, setAppointmentTransitionBusyKey] = useState<string | null>(null);
  const appointmentTransitionInFlight = useRef(false);
  const dedicatedReturn = Boolean(returnBookingReference && booking.isReturn && !editingAppointmentKey);
  const [returnDetailsEditable, setReturnDetailsEditable] = useState(false);
  const returnFieldsLocked = dedicatedReturn && !returnDetailsEditable;
  const editingReturn = appointmentList.find(item => appointmentKey(item) === editingAppointmentKey && item.consultationType === "Retorno");
  const originalReturnReference = editingReturn && appointmentList
    .filter(item => isSameReturnCare(item, editingReturn) && (
      editingReturn.returnReferenceKey
        ? returnReferenceIdentity(item) === editingReturn.returnReferenceKey
        : returnIsAvailable(appointmentList, item, editingReturn.date, editingAppointmentKey)
    ))
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time))[0];
  const selectedReturnReference = dedicatedReturn ? returnBookingReference : booking.isReturn ? originalReturnReference : undefined;
  const selectedReturnWindow = selectedReturnReference ? returnWindow(selectedReturnReference.date) : undefined;
  const matchesBookingCare = (item: AppointmentRecord) =>
    (item.patientId && booking.patientId ? item.patientId === booking.patientId : normalizeLookupValue(item.patient) === normalizeLookupValue(booking.patient)) &&
    normalizeLookupValue(specialtyFromDetail(item.detail)) === normalizeLookupValue(booking.specialty) &&
    professionalNameMatches(professionalFromDetail(item.detail), booking.professional);
  const aesthetics = isAestheticSpecialty(booking.specialty);
  const pendingReturnConsultation = (aesthetics ? [] : appointmentList)
    .filter(item =>
      matchesBookingCare(item) &&
      (!selectedReturnReference || returnReferenceIdentity(item) === returnReferenceIdentity(selectedReturnReference)) &&
      returnIsAvailable(appointmentList, item, booking.date, editingAppointmentKey)
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time))[0];
  const lateReturnReference = !aesthetics && booking.isReturn && booking.date && !pendingReturnConsultation
    ? appointmentList
      .filter(item => item.status === "Finalizada" && item.consultationType !== "Retorno" &&
        matchesBookingCare(item) && (!selectedReturnReference || item === selectedReturnReference ||
          returnReferenceIdentity(item) === returnReferenceIdentity(selectedReturnReference)) &&
        booking.date > returnWindow(item.date).lastDate)
      .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time))
      .find(item => !returnBenefitTaken(appointmentList, item, isSameReturnCare, visit => appointmentKey(visit) === editingAppointmentKey))
    : undefined;
  const effectiveReturn = booking.isReturn && Boolean(pendingReturnConsultation || lateReturnReference);
  const [showUserForm, setShowUserForm] = useState(false);
  const [invoicePlan, setInvoicePlan] = useState("Sindi-Asseio");
  const [financeMonth, setFinanceMonth] = useState(() => currentLocalDateKey().slice(0, 7));
  const [partnerMonth, setPartnerMonth] = useState(financeMonth);
  const [printingMedicalProduction, setPrintingMedicalProduction] = useState(false);
  const [productionPeriodMode, setProductionPeriodMode] = useState<MedicalProductionPeriodMode>("Mês");
  const [productionDay, setProductionDay] = useState(currentLocalDateKey);
  const [productionMonth, setProductionMonth] = useState(() => currentLocalDateKey().slice(0, 7));
  const [productionYear, setProductionYear] = useState(() => currentLocalDateKey().slice(0, 4));
  const [productionStartDate, setProductionStartDate] = useState(() => `${currentLocalDateKey().slice(0, 7)}-01`);
  const [productionEndDate, setProductionEndDate] = useState(currentLocalDateKey);
  const [productionProfessional, setProductionProfessional] = useState("");
  const [productionPlan, setProductionPlan] = useState("");
  const [professionalPaymentDrafts, setProfessionalPaymentDrafts] = useState<Record<string, string>>({});
  const [savingProfessionalPayment, setSavingProfessionalPayment] = useState(false);
  const [userDraft, setUserDraft] = useState<{ name: string; email: string; accessProfile: UserAccessProfile }>({ name: "", email: "", accessProfile: "Usuário" });
  const [generatedAccess, setGeneratedAccess] = useState<{ name: string; email: string; password: string; action: "cadastro" | "reset" } | null>(null);
  const [resetCandidate, setResetCandidate] = useState<UserAccount | null>(null);
  const [userSaving, setUserSaving] = useState(false);
  const userSaveInFlight = useRef(false);
  if (view !== "Usuários" && generatedAccess !== null) setGeneratedAccess(null);
  const [editingUserEmail, setEditingUserEmail] = useState<string | null>(null);
  const [aestheticSettingsDirty, setAestheticSettingsDirty] = useState(false);
  const [selectedSetting, setSelectedSetting] = useState<string | null>(null);
  const [statisticsStartDate, setStatisticsStartDate] = useState("");
  const [statisticsEndDate, setStatisticsEndDate] = useState("");
  const [statisticsProfessional, setStatisticsProfessional] = useState("");
  const [statisticsSpecialty, setStatisticsSpecialty] = useState("");
  const [statisticsPlan, setStatisticsPlan] = useState("");
  const [statisticsStatus, setStatisticsStatus] = useState("");
  const [newSettingItem, setNewSettingItem] = useState("");
  const [newPlanBillingMode, setNewPlanBillingMode] = useState<HealthPlanBillingMode>("Pagamento na recepção");
  const [editingSettingItem, setEditingSettingItem] = useState<string | null>(null);
  const [editingSettingValue, setEditingSettingValue] = useState("");
  const [editingPlanBillingMode, setEditingPlanBillingMode] = useState<HealthPlanBillingMode>("Pagamento na recepção");
  const [backupBusy, setBackupBusy] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [backupPassword, setBackupPassword] = useState<string | null>(null);
  const [privacyRequests, setPrivacyRequests] = useState<PrivacyRequestRecord[]>([]);
  const [privacyRequestsBusy, setPrivacyRequestsBusy] = useState(false);
  const [pricingFilters, setPricingFilters] = useState(emptyPricingRuleFilters);
  const [pricingFeedback, setPricingFeedback] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [recentPricingRuleId, setRecentPricingRuleId] = useState<string | null>(null);
  const [pricingDraft, setPricingDraft] = useState<Omit<PricingRule, "id" | "active">>({ plan: "Particular", specialty: "Clínico Geral", mode: "fixed", value: 0, startsOn: currentLocalDateKey() });
  const pricingSaveInFlight = useRef(false);
  const [pricingSaveBusy, setPricingSaveBusy] = useState(false);
  const [editingPricingRuleId, setEditingPricingRuleId] = useState<string | null>(null);
  const [transferDraft, setTransferDraft] = useState<Omit<ProfessionalTransferRule, "id" | "active">>({ professional: "Todos os profissionais", specialty: "Psicologia", mode: "percentage", value: 20 });
  const [editingTransferRuleId, setEditingTransferRuleId] = useState<string | null>(null);
  const [professionalForm, setProfessionalForm] = useState(emptyProfessional);
  const [editingProfessionalId, setEditingProfessionalId] = useState<number | null>(null);
  const [showProfessionalForm, setShowProfessionalForm] = useState(false);
  const [medicalRecordSearch, setMedicalRecordSearch] = useState("");
  const [recordToolPanel, setRecordToolPanel] = useState<"Informações clínicas" | "Financeiro" | "Convênios" | "Filtrar" | "Medicações" | "Prescrição médica" | "Resumo" | "Anexos" | null>(null);
  const [recordTimelineFilter, setRecordTimelineFilter] = useState<"Todos" | "Evoluções" | "Consultas">("Todos");
  const [recordToolbarPinned, setRecordToolbarPinned] = useState(false);
  const [recordExpanded, setRecordExpanded] = useState(false);
  const [medicalCareDraft, setMedicalCareDraft] = useState<{ type: CareOrderItem["type"]; description: string; quantity: number; unitPrice: number }>({ type: "Procedimento", description: "", quantity: 1, unitPrice: 0 });
  const [medicalCareItems, setMedicalCareItems] = useState<CareOrderItem[]>([]);
  const [externalCareDraft, setExternalCareDraft] = useState<{ patient: string; plan: string; type: CareOrderItem["type"]; description: string; quantity: number; unitPrice: number; paymentMethod: string }>({ patient: "", plan: "Particular", type: "Procedimento", description: "", quantity: 1, unitPrice: 0, paymentMethod: "Pix" });
  const [externalCareItems, setExternalCareItems] = useState<CareOrderItem[]>([]);
  const [excludedMedicalPrintItems, setExcludedMedicalPrintItems] = useState<string[]>([]);
  const [medicalNotes, setMedicalNotes] = useState<Record<string, string>>({});
  const [newMedicalEvolutionDrafts, setNewMedicalEvolutionDrafts] = useState<Record<string, string>>({});
  const [existingMedicalEvolutionDrafts, setExistingMedicalEvolutionDrafts] = useState<Record<string, string>>({});
  const [prescriptionToPrint, setPrescriptionToPrint] = useState<{ record: MedicalPrescriptionRecord; hideDate: boolean } | null>(null);
  const [selectedAuditFolder, setSelectedAuditFolder] = useState("Prontuários");
  const [queueStartDate, setQueueStartDate] = useState(currentLocalDateKey);
  const [queueEndDate, setQueueEndDate] = useState(currentLocalDateKey);
  const [agendaStartDate, setAgendaStartDate] = useState(() => agendaReturn?.date ?? currentLocalDateKey());
  const [agendaEndDate, setAgendaEndDate] = useState(() => agendaReturn?.date ?? currentLocalDateKey());
  const [agendaSearch, setAgendaSearch] = useState("");
  const [agendaStatusFilter, setAgendaStatusFilter] = useState("");
  const [agendaPlanFilter, setAgendaPlanFilter] = useState("");
  const [agendaMode, setAgendaMode] = useState<"Semana" | "Dia" | "Período">("Semana");
  const [agendaWeekdaysOnly, setAgendaWeekdaysOnly] = useState(false);
  const [agendaWeekFilters, setAgendaWeekFilters] = useState<string[]>([]);
  const agendaWeekVisible = (status: string) => agendaWeekStatusVisible(status, agendaWeekFilters);
  const toggleAgendaWeekFilter = (status: string) => setAgendaWeekFilters(current => current.includes(status) ? current.filter(value => value !== status) : [...current, status]);
  const [weeklyDraft, setWeeklyDraft] = useState<{ professionalId: number; value: WeeklyAvailability; original: string } | null>(null);
  const [weeklySaving, setWeeklySaving] = useState(false);
  const [agendaModality, setAgendaModality] = useState("");
  const [agendaDetailsKey, setAgendaDetailsKey] = useState<string | null>(null);
  const [agendaTimelineFilter, setAgendaTimelineFilter] = useState<"Todos" | "Consultas" | "Livres" | "Intervalos bloqueados" | "Bloqueios ativos">("Todos");
  const [agendaProfessional, setAgendaProfessional] = useState(() => professionals.find(item => item.id === agendaReturn?.professionalId)?.name ?? "");
  const [agendaCalendarMonth, setAgendaCalendarMonth] = useState(() => (agendaReturn?.date ?? currentLocalDateKey()).slice(0, 7));
  const [agendaSelectedTimes, setAgendaSelectedTimes] = useState<string[]>([]);
  const [agendaBulkBusy, setAgendaBulkBusy] = useState(false);
  const [scheduledConsultationSearch, setScheduledConsultationSearch] = useState("");
  const [workflowSearch, setWorkflowSearch] = useState("");
  const [checkInReceiptKey, setCheckInReceiptKey] = useState("");
  const [workflowStartDate, setWorkflowStartDate] = useState("");
  const [workflowEndDate, setWorkflowEndDate] = useState("");
  const [workflowProfessional, setWorkflowProfessional] = useState("");
  const [showPatientRecall, setShowPatientRecall] = useState(false);
  const [recallSearch, setRecallSearch] = useState("");
  const [returnSearch, setReturnSearch] = useState("");
  const [returnSpecialty, setReturnSpecialty] = useState("");
  const [returnProfessional, setReturnProfessional] = useState("");
  const [queueSearch, setQueueSearch] = useState("");
  const [queueProfessionalFilter, setQueueProfessionalFilter] = useState("");
  const [queueSpecialtyFilter, setQueueSpecialtyFilter] = useState("");
  const [queueSort, setQueueSort] = useState("Horário crescente");
  const [queueTab, setQueueTab] = useState<"Marcações" | "Livres" | "Cancelados">("Marcações");
  const [queueStatusFilter, setQueueStatusFilter] = useState<"Todos" | "Atendido" | "Faltou" | "Aguardando Chegar" | "Aguardando Atendimento" | "Em atendimento">("Todos");
  const [blockDraft, setBlockDraft] = useState<Omit<ScheduleBlock, "id" | "createdBy" | "createdAt" | "status" | "unblockedBy" | "unblockedAt" | "unblockReason">>({ professional: "", type: "Dia inteiro", startDate: currentLocalDateKey(), endDate: currentLocalDateKey(), startTime: "", endTime: "", reason: "", timeZone: "America/Sao_Paulo", recurrence: "none", recurrenceInterval: 1, recurrenceUnit: "week", recurrenceWeekdays: [], recurrenceEndDate: "" });
  const [unblockDraftId, setUnblockDraftId] = useState<number | null>(null);
  const [unblockScope, setUnblockScope] = useState<ScheduleUnblockScope>("Bloqueio completo");
  const [unblockStartDate, setUnblockStartDate] = useState(currentLocalDateKey);
  const [unblockEndDate, setUnblockEndDate] = useState(currentLocalDateKey);
  const [unblockStartTime, setUnblockStartTime] = useState("08:00");
  const [unblockEndTime, setUnblockEndTime] = useState("08:30");
  const [unblockReason, setUnblockReason] = useState("");
  const [blockHistoryFilter, setBlockHistoryFilter] = useState<"Ativos" | "Todos">("Ativos");
  const [historySearch, setHistorySearch] = useState("");
  const [historyStartDate, setHistoryStartDate] = useState("");
  const [historyEndDate, setHistoryEndDate] = useState("");
  const [historyProfessional, setHistoryProfessional] = useState("");
  const [historySpecialty, setHistorySpecialty] = useState("");
  const [historyTab, setHistoryTab] = useState<"Todos os registros" | "Consultas realizadas">("Consultas realizadas");
  const [historySelectedPatientName, setHistorySelectedPatientName] = useState("");
  useEffect(() => {
    if (!prescriptionToPrint) return;
    document.body.classList.add("printing-prescription");
    let finished = false;
    let frameOne = 0;
    let frameTwo = 0;
    const finishPrinting = () => {
      if (finished) return;
      finished = true;
      document.body.classList.remove("printing-prescription");
      setPrescriptionToPrint(null);
    };
    const printTimer = window.setTimeout(() => {
      frameOne = window.requestAnimationFrame(() => {
        frameTwo = window.requestAnimationFrame(() => window.print());
      });
    }, 0);
    const safetyTimer = window.setTimeout(finishPrinting, 60_000);
    window.addEventListener("afterprint", finishPrinting, { once: true });
    return () => {
      window.clearTimeout(printTimer);
      window.clearTimeout(safetyTimer);
      window.cancelAnimationFrame(frameOne);
      window.cancelAnimationFrame(frameTwo);
      window.removeEventListener("afterprint", finishPrinting);
      document.body.classList.remove("printing-prescription");
    };
  }, [prescriptionToPrint]);
  const [previousMedicalRecordUser, setPreviousMedicalRecordUser] = useState(currentUser);
  if (previousMedicalRecordUser !== currentUser) {
    setPreviousMedicalRecordUser(currentUser);
    setMedicalRecordSearch("");
    setQueueProfessionalFilter("");
    setQueueSpecialtyFilter("");
  }
  const [previousGlobalPatientSelection, setPreviousGlobalPatientSelection] = useState<typeof globalPatientSelection>();
  if (previousGlobalPatientSelection !== globalPatientSelection) {
    setPreviousGlobalPatientSelection(globalPatientSelection);
    if (globalPatientSelection) {
      setPatientSearchState(globalPatientSelection.name);
      setSelectedPatientKey(globalPatientSelection.key);
      setSearchFocused(false);
      setHistoryPatient(null);
    }
  }
  const loadPrivacyRequests = useCallback(async () => {
    setPrivacyRequestsBusy(true);
    try {
      const response = await fetch("/api/privacy-requests", { credentials: "same-origin", cache: "no-store" });
      const result = await response.json() as { records?: PrivacyRequestRecord[]; error?: string };
      if (!response.ok || !result.records) throw new Error(result.error || "Não foi possível carregar as solicitações.");
      setPrivacyRequests(result.records);
    } catch (error) {
      flash(error instanceof Error ? error.message : "Não foi possível carregar as solicitações.");
    } finally {
      setPrivacyRequestsBusy(false);
    }
  }, [flash]);
  useEffect(() => {
    if (selectedSetting !== "Canal de privacidade") return;
    const timer = window.setTimeout(() => void loadPrivacyRequests(), 0);
    return () => window.clearTimeout(timer);
  }, [selectedSetting, loadPrivacyRequests]);
  const activeConsultationTypes = configItems["Tipos de consulta"].filter(item => item.active).map(item => item.name);
  const activeModalities = configItems["Modalidades de atendimento"].filter(item => item.active).map(item => item.name);
  const activeAcquisitionSources = (configItems["Como conheceu a clínica?"] || []).filter(item => item.active).map(item => item.name);
  const availableAcquisitionSources = uniqueNormalizedValues([
    ...activeAcquisitionSources,
    ...(patientForm.acquisitionSource ? [patientForm.acquisitionSource] : []),
  ]);
  const configuredPlans = configItems["Convênios"] || [];
  const activePaymentMethods = configItems["Formas de pagamento"].filter(item => item.active).map(item => item.name);
  const activePlans = configuredPlans.filter(item => item.active && !isExternalConsultationPlan(item.name)).map(item => item.name);
  const externalPlan = configuredPlans.find(item => item.active && isExternalConsultationPlan(item.name))?.name;
  const fiscalDoctor = externalConsultationDoctor(professionals, { name: currentUser, email: currentUserEmail });

  const facilPlan = configuredPlans.find(item => item.active && isFacilConsultaPlan(item.name))?.name;
  const monthlyBillingPlans = configuredPlans.filter(item => item.active && !isExternalConsultationPlan(item.name) && planUsesMonthlyBilling(configuredPlans, item.name)).map(item => item.name);
  const paymentOptions = uniqueNormalizedValues([
    ...activePaymentMethods,
    ...monthlyBillingPlans.map(plan => `Fatura ${plan}`),
  ]);
  const isMonthlyBillingPlan = (plan: string) => planUsesMonthlyBilling(configuredPlans, plan);
  if (monthlyBillingPlans.length && !monthlyBillingPlans.includes(invoicePlan)) setInvoicePlan(monthlyBillingPlans[0]);
  const activeSpecialties = (configItems["Especialidades"] || [])
    .filter(item => item.active)
    .map(item => isAestheticSpecialty(item.name) ? "Esteticista" : item.name.split("—")[0].trim())
    .filter((item): item is Specialty => item in consultationRules);
  if (!returnBookingReference && !editingAppointmentKey && pendingReturnConsultation && activeConsultationTypes.includes("Retorno") && booking.consultationType !== "Retorno") {
    setBooking(current => ({ ...current, consultationType: "Retorno", isReturn: true }));
  }
  const changePaymentMethod = async (appointment: AppointmentRecord, paymentMethod: string) => {
    try {
      await persistAppointmentTransition(appointment, { paymentMethod });
      flash(`Forma de pagamento de ${appointment.patient} alterada para ${paymentMethod}.`);
    } catch (error) {
      flash(error instanceof Error ? error.message : "Não foi possível alterar a forma de pagamento.");
    }
  };
  const paymentMethodEditor = (appointment: AppointmentRecord, showLabel = true) => {
    const selectedPaymentMethod = appointment.paymentMethod || (isMonthlyBillingPlan(appointment.plan) ? `Fatura ${appointment.plan}` : "Não informada");
    return <label className="payment-method-field">{showLabel && <span>Forma de pagamento</span>}<select className="payment-method-select" aria-label={`Forma de pagamento de ${appointment.patient}`} value={selectedPaymentMethod} disabled={Boolean(appointmentTransitionBusyKey)} onChange={e => void changePaymentMethod(appointment, e.target.value)}><option>Não informada</option>{paymentOptions.map(method => <option key={method}>{method}</option>)}</select></label>;
  };
  const consultationPricing = (specialty: Specialty, plan: string, isReturn: boolean, consultationType: string, date: string, professional: string, patientCreatedAt?: string) => {
    if (isReturn) return { amount: 0, label: "Retorno gratuito dentro do prazo de 30 dias" };
    const quote = consultationPriceQuote(pricingRules, specialty, plan, consultationType, date, professional, patientCreatedAt);
    const label = quote.kind === "discount"
      ? `${quote.rule?.value ?? 0}% de desconto sobre ${money(quote.base)} (tabela particular vigente na data da consulta)`
      : quote.kind === "fixed" ? `Valor fixo de ${plan} para ${quote.rule?.specialty || specialty}`
      : `Tabela particular de ${specialty}`;
    return { amount: quote.amount, label };
  };
  const transferRuleFor = (professional: string, specialty: Specialty) => transferRules
    .filter(rule => rule.active && (rule.professional === professional || rule.professional === "Todos os profissionais") && (rule.specialty === specialty || rule.specialty === "Todas as especialidades"))
    .sort((left, right) => Number(right.professional === professional) - Number(left.professional === professional) || Number(right.specialty === specialty) - Number(left.specialty === specialty))[0];
  const professionalTransfer = (professional: string, specialty: Specialty, price: number) => {
    const rule = transferRuleFor(professional, specialty);
    if (!rule || price === 0) return { amount: 0, label: "Nenhuma regra de repasse aplicável" };
    const amount = rule.mode === "percentage" ? price * rule.value / 100 : rule.value;
    return { amount, label: rule.mode === "percentage" ? `${rule.value}% sobre o valor da consulta` : `${money(rule.value)} por consulta` };
  };
  const canBookExternal = Boolean(fiscalDoctor && (externalPlan || facilPlan));
  const enabledFiscalPlans = fiscalDoctor && (!agendaBooking || externalDoctorMatches(fiscalDoctor, booking.professional, professionals)) ? [externalPlan, facilPlan].filter((item): item is string => Boolean(item)) : [];
  const canScheduleBooking = roleCanScheduleAppointments({ role: currentRole, active: true, clinicFunction: currentClinicFunction });
  const selectedBookingProfessional = professionals.find(item => item.id === agendaBooking?.professionalId && item.name === booking.professional)
    ?? professionals.find(item => item.name === booking.professional);
  const classificationAccess = !dedicatedReturn &&
    (canScheduleBooking || Boolean(fiscalDoctor && externalDoctorMatches(fiscalDoctor, booking.professional, professionals)));
  const showBookingClassification = classificationAccess &&
    showExternalBookingClassification(professionals, booking.professional, selectedBookingProfessional?.id);
  const canClassifyBooking = classificationAccess &&
    isExternalBookingProfessional(professionals, booking.professional, selectedBookingProfessional?.id);
  const bookingPlans = currentRole === "Profissional" ? enabledFiscalPlans : activePlans;
  const selectedBookingPlan = currentRole === "Profissional" && !dedicatedReturn && !editingAppointmentKey ? (enabledFiscalPlans.includes(booking.plan) ? booking.plan : enabledFiscalPlans[0] || "") : dedicatedReturn || editingAppointmentKey || bookingPlans.includes(booking.plan) ||
    (canClassifyBooking && (activePlans.includes(booking.plan) || booking.plan === externalPlan)) ? booking.plan
      : (canClassifyBooking ? activePlans[0] || "" : bookingPlans[0] || booking.plan);
  const facilBooking = isFacilConsultaPlan(selectedBookingPlan);
  const canSelectExternal = canClassifyBooking && (facilBooking ? Boolean(facilPlan) && !booking.isReturn : Boolean(externalPlan));
  const externalBooking = isExternalConsultationPlan(selectedBookingPlan) ||
    (facilBooking && (editingAppointmentKey ? booking.externalClassification : canSelectExternal && (booking.externalClassification || (currentRole === "Profissional" && !canScheduleBooking))));
  const aestheticProfessional = professionals.find(item => item.active && item.name === booking.professional && professionalServesSpecialty(item, "Esteticista"));
  const availableAestheticServices = aestheticProfessional ? aestheticServices(configItems["Especialidades"] || [], aestheticProfessional.id, true) : [];
  const historicAesthetic = editingAppointmentKey ? appointmentList.find(item => appointmentKey(item) === editingAppointmentKey) : undefined;
  const aestheticService = aesthetics && (historicAesthetic?.aestheticService && historicAesthetic.aestheticDuration
    ? { name: historicAesthetic.aestheticService, id: historicAesthetic.aestheticServiceId, minutes: historicAesthetic.aestheticDuration, price: historicAesthetic.price }
    : availableAestheticServices.find(item => aestheticServiceKey(item) === selectedAestheticService));
  const matchedBookingPatients = patients.filter(patient => booking.patientId
    ? patient.id === booking.patientId : normalizeLookupValue(patient.name) === normalizeLookupValue(booking.patient));
  const selectedDiscountPatient = matchedBookingPatients.length === 1 ? matchedBookingPatients[0] : undefined;
  const bookingPricing = aestheticService ? {
    amount: historicAesthetic?.aestheticService ? historicAesthetic.price : aestheticServicePrice(aestheticService, pricingRules, selectedBookingPlan, booking.date, booking.professional),
    label: aestheticService.name,
  } : consultationPricing(booking.specialty, selectedBookingPlan, effectiveReturn, booking.consultationType, booking.date, booking.professional, selectedDiscountPatient?.createdAt);
  const discountPatientKey = selectedDiscountPatient ? patientDirectoryKey(selectedDiscountPatient) : "";
  const isPrivateBooking = !aesthetics && normalizeLookupValue(selectedBookingPlan) === "particular" &&
    normalizeLookupValue(booking.consultationType) === "consulta" && !effectiveReturn;
  const canOfferDiscount = isPrivateBooking && !editingAppointmentKey && !agendaSpecialtyPending &&
    roleCanScheduleAppointments({ role: currentRole, active: true, clinicFunction: currentClinicFunction }) &&
    patientEligibleForBookingDiscount(selectedDiscountPatient?.createdAt) && bookingPricing.amount > 0;
  const activeDiscountDraft = canOfferDiscount && bookingDiscountDraft?.patientKey === discountPatientKey ? bookingDiscountDraft : null;
  const quotedDiscount = activeDiscountDraft && calculateBookingDiscount(bookingPricing.amount, {
    ...activeDiscountDraft, value: Number(activeDiscountDraft.value),
  });
  const editingPriceRecord = editingAppointmentKey ? appointmentList.find(item => appointmentKey(item) === editingAppointmentKey) : undefined;
  const keepsPrivatePrice = editingPriceRecord && isPrivateBooking &&
    normalizeLookupValue(editingPriceRecord.plan) === "particular" && normalizeLookupValue(editingPriceRecord.consultationType) === "consulta";
  const keepsInsurancePrice = editingPriceRecord && !aesthetics && !effectiveReturn && !externalBooking &&
    normalizeLookupValue(selectedBookingPlan) !== "particular" && sameAppointmentPriceBasis(editingPriceRecord, {
      date: booking.date, plan: selectedBookingPlan, detail: `${booking.specialty} • ${booking.professional}`,
      consultationType: booking.consultationType, patient: booking.patient, patientId: booking.patientId,
    });
  const bookingPrice = externalBooking ? 0 : keepsPrivatePrice || keepsInsurancePrice ? editingPriceRecord.price
    : quotedDiscount ? quotedDiscount.finalCents / 100 : bookingPricing.amount;
  const bookingTransfer = keepsInsurancePrice && editingPriceRecord.transferAmount !== undefined
    ? { amount: editingPriceRecord.transferAmount, label: editingPriceRecord.transferRuleLabel || "Repasse registrado" }
    : professionalTransfer(booking.professional, booking.specialty, bookingPrice);
  const bookingLinkedProfessional = professionals.find(item =>
    item.active && professionalMatchesIdentity(item, { name: currentUser, email: currentUserEmail })
  );
  const bookingAccessScope = medicalRecordAccessScopeForRole(bookingLinkedProfessional, currentRole);
  const availableBookingProfessionals = professionals.filter(professional =>
    professional.active &&
    professionalServesSpecialty(professional, booking.specialty) &&
    (currentRole !== "Profissional" || !externalBooking || (fiscalDoctor && externalDoctorMatches(fiscalDoctor, professional.name, professionals))) &&
    (bookingAccessScope !== "assigned" || professionalNameMatches(professional.name, bookingLinkedProfessional?.name || ""))
  );
  const savePatient = async () => {
    if (patientSaveBusy) return;
    if (!patientForm.name.trim()) return flash("Informe o nome do paciente.");
    const normalizedEmail = patientForm.email?.trim().toLocaleLowerCase("pt-BR") || "";
    if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(normalizedEmail)) return flash("Informe um e-mail válido para o paciente.");
    const linkedProfessional = professionals.find(item =>
      item.active && professionalMatchesIdentity(item, { name: currentUser, email: currentUserEmail })
    );
    const existingPatient = editingPatientName
      ? patients.find(patient => patientForm.id ? patient.id === patientForm.id : patient.name === editingPatientName)
      : undefined;
    const estheticianOwner = medicalRecordAccessScopeForRole(linkedProfessional, currentRole) === "assigned"
      ? linkedProfessional?.name
      : undefined;
    const savedPatient: PatientRecord = {
      ...patientForm,
      id: existingPatient?.id || patientForm.id || (editingPatientName ? undefined : crypto.randomUUID()),
      name: patientForm.name.trim(),
      phone: formatPatientPhone(patientForm.phone),
      email: normalizedEmail,
      birthDate: patientForm.birthDate || "",
      createdAt: existingPatient?.createdAt || patientForm.createdAt || new Date().toISOString(),
      cpf: formatPatientCpf(patientForm.cpf) || "Não informado",
      guardianPhone: formatPatientPhone(patientForm.guardianPhone || ""),
      guardianCpf: formatPatientCpf(patientForm.guardianCpf || ""),
      guardianName: patientForm.guardianName.trim() || "Não informado",
      registeredByProfessional: existingPatient?.registeredByProfessional || estheticianOwner,
      registeredByUserEmail: existingPatient?.registeredByUserEmail || (estheticianOwner ? currentUserEmail : undefined),
    };
    const duplicatePatient = patients.some(patient =>
      normalizeLookupValue(patient.name) === normalizeLookupValue(savedPatient.name) &&
      normalizeLookupValue(patient.name) !== normalizeLookupValue(editingPatientName || "")
    );
    if (duplicatePatient) return flash("Já existe um paciente cadastrado com este nome. Pesquise o cadastro antes de criar outro.");
    const nextPatients = editingPatientName
      ? patients.map(patient => patient === existingPatient ? savedPatient : patient)
      : [...patients, savedPatient];
    const nextAppointments = editingPatientName
      ? appointmentList.map(appointment => (appointment.patientId ? appointment.patientId === savedPatient.id : appointment.patient === editingPatientName) ? { ...appointment, patientId: savedPatient.id, patient: savedPatient.name, initials: savedPatient.name.split(" ").slice(0, 2).map(part => part[0]).join("").toUpperCase() } : appointment)
      : appointmentList;
    if (!editingPatientName && !patientForm.id) setPatientForm(current => ({ ...current, id: savedPatient.id }));
    setPatientSaveBusy(true);
    try {
      const confirmedPatient = await persistPatient(savedPatient, editingPatientName || undefined);
      const confirmedPatients = nextPatients.map(patient => patient === savedPatient ? confirmedPatient : patient);
      setPatients(confirmedPatients);
      setAppointmentList(nextAppointments.map(appointment => appointment.patient === confirmedPatient.name && !appointment.patientId ? { ...appointment, patientId: confirmedPatient.id } : appointment));
      setBooking(current => ({ ...current, patient: confirmedPatient.name, patientId: confirmedPatient.id, plan: !editingAppointmentKey && !current.externalClassification && !isExternalConsultationPlan(current.plan) && confirmedPatient.preferredPlan && activePlans.includes(confirmedPatient.preferredPlan) ? confirmedPatient.preferredPlan : current.plan }));
      setBookingPatientSearch(confirmedPatient.name);
      setPatientSearch(confirmedPatient.name);
      setSelectedPatientKey(patientDirectoryKey(confirmedPatient));
      setPatientForm(emptyPatientForm);
      setEditingPatientName(null);
      setShowPatientForm(false);
      flash(editingPatientName ? "Dados do paciente atualizados e confirmados no banco." : "Paciente cadastrado e confirmado no banco.");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Não foi possível gravar o paciente no banco. Os dados continuam no formulário.");
    } finally {
      setPatientSaveBusy(false);
    }
  };
  const editPatient = (patient: PatientRecord) => {
    setPatientForm({ ...emptyPatientForm, ...patient, cpf: patient.cpf === "Não informado" ? "" : patient.cpf, rg: patient.rg || "", passport: patient.passport || "", nationality: patient.nationality || "Brasileira", guardianName: patient.guardianName === "Não informado" ? "" : patient.guardianName });
    setEditingPatientName(patient.name);
    setShowPatientForm(true);
  };
  const closePatientForm = () => { setPatientForm(emptyPatientForm); setEditingPatientName(null); setShowPatientForm(false); };
  const normalizedPatientSearch = normalizeLookupValue(patientSearch);
  const isProfessionalProfile = currentRole === "Profissional";
  const canFilterAllQueueSchedules = queueRoleCanFilterAllSchedules(currentRole);
  const isPreviewMedicalAdministrator = isPreviewSession && currentRole === "Administrador" &&
    (currentUserEmail.trim().toLocaleLowerCase("pt-BR") === "medico.administrador.preview@vivaclinsaude.com.br" || professionalNameMatches(currentUser, "Dra. Danielle Costa"));
  const matchedActiveProfessional = professionals.find(item =>
    (item.active || isPreviewMedicalAdministrator) && professionalMatchesIdentity(item, { name: currentUser, email: currentUserEmail })
  );
  const activeProfessional = isHomologation && (currentRole === "Profissional" || isPreviewMedicalAdministrator) && matchedActiveProfessional
    ? {
        ...matchedActiveProfessional,
        active: true,
        isDoctor: matchedActiveProfessional.isDoctor || /\bCRM(?:\b|\/)/i.test(matchedActiveProfessional.council || ""),
        council: matchedActiveProfessional.council || "CRM/MG",
        registration: matchedActiveProfessional.registration || "000000 - HOMOLOGAÇÃO",
      }
    : matchedActiveProfessional;
  const activeMedicalRecordScope = medicalRecordAccessScopeForRole(activeProfessional, currentRole);
  const mayAccessMedicalRecords = activeMedicalRecordScope !== "none";
  const patientAppointmentsVisibleToCurrentUser = activeMedicalRecordScope === "assigned"
    ? appointmentList.filter(item => professionalCanAccessMedicalRecord(activeProfessional, professionalFromDetail(item.detail), currentRole))
    : appointmentList;
  const professionalPatientNames = new Set(patientAppointmentsVisibleToCurrentUser.map(item => item.patient));
  const accessiblePatients = patients.filter(patient => {
    const registeredByActiveProfessional = Boolean(
      activeMedicalRecordScope === "assigned" &&
      activeProfessional &&
      patient.registeredByProfessional &&
      professionalNameMatches(patient.registeredByProfessional, activeProfessional.name)
    );
    const belongsToProfessional = !isProfessionalProfile || professionalPatientNames.has(patient.name) || registeredByActiveProfessional;
    return belongsToProfessional;
  });
  const matchingPatients = searchPatientDirectory(accessiblePatients, patientSearch);
  const displayedPatients = selectedPatientKey
    ? matchingPatients.filter(patient => patientDirectoryKey(patient) === selectedPatientKey)
    : matchingPatients;
  const patientKeysById = new Map<string, string>();
  const patientKeysByName = new Map<string, string | null>();
  const appointmentsByPatient = new Map<string, AppointmentRecord[]>();
  if (view === "Pacientes") {
    for (const patient of accessiblePatients) {
      const key = patientDirectoryKey(patient);
      const name = normalizeLookupValue(patient.name);
      if (patient.id) patientKeysById.set(patient.id, key);
      if (!patientKeysByName.has(name)) patientKeysByName.set(name, key);
      else if (patientKeysByName.get(name) !== key) patientKeysByName.set(name, null);
    }
    for (const appointment of patientAppointmentsVisibleToCurrentUser) {
      const key = appointment.patientId
        ? patientKeysById.get(appointment.patientId)
        : patientKeysByName.get(normalizeLookupValue(appointment.patient));
      if (!key) continue;
      const linkedAppointments = appointmentsByPatient.get(key);
      if (linkedAppointments) linkedAppointments.push(appointment);
      else appointmentsByPatient.set(key, [appointment]);
    }
  }
  const appointmentsForPatient = (patient: PatientRecord) => appointmentsByPatient.get(patientDirectoryKey(patient)) || [];
  const recordAppointmentForPatient = (patient: PatientRecord) => appointmentsForPatient(patient)
    .sort((left, right) => right.date.localeCompare(left.date) || right.time.localeCompare(left.time))[0];
  const openPatientMedicalRecord = (patient: PatientRecord) => {
    const appointment = recordAppointmentForPatient(patient);
    if (!appointment) return flash("Nenhuma consulta vinculada a este paciente.");
    setView("Prontuários", appointmentKey(appointment));
  };
  const openMedicalRecords = (appointment: AppointmentRecord) => {
    const mayOpenAppointmentRecord = professionalCanAccessMedicalRecord(activeProfessional, professionalFromDetail(appointment.detail), currentRole);
    if (!mayOpenAppointmentRecord) {
      return flash("Acesso negado. Esteticistas podem abrir somente os prontuários de seus próprios pacientes.");
    }
    setView("Prontuários", appointmentKey(appointment));
  };
  const appointmentMatchesPatientSearch = (appointment: AppointmentRecord, search: string) => {
    const normalizedSearch = normalizeLookupValue(search);
    if (!normalizedSearch) return true;
    const patient = patients.find(record => record.name === appointment.patient);
    return patient
      ? patientMatchesSearch(patient, search)
      : normalizeLookupValue(appointment.patient).includes(normalizedSearch);
  };
  const appointmentProfessionals = uniqueNormalizedValues(appointmentList.map(item => professionalFromDetail(item.detail)));
  const queueSpecialtyOptions = uniqueNormalizedValues(activeSpecialties);
  const effectiveQueueSpecialtyFilter = queueSpecialtyOptions.includes(queueSpecialtyFilter) ? queueSpecialtyFilter : "";
  const selectPatientResult = (patient: PatientRecord, useFullName = true) => {
    if (useFullName) setPatientSearch(patient.name);
    setSelectedPatientKey(patientDirectoryKey(patient));
    setSearchFocused(false);
    setHistoryPatient(null);
  };
  const submitPatientSearch = () => {
    setSearchFocused(false);
    if (normalizedPatientSearch && matchingPatients.length === 1) {
      selectPatientResult(matchingPatients[0], false);
    } else {
      setSelectedPatientKey("");
      setHistoryPatient(null);
    }
    flash(matchingPatients.length + " paciente(s) localizado(s).");
  };
  const openSelectedPatientBooking = () => {
    const selectedPatient = displayedPatients.find(patient => patientDirectoryKey(patient) === selectedPatientKey);
    if (!selectedPatient) return flash("Selecione um paciente para iniciar a marcação.");
    openPatientBooking(selectedPatient);
    flash(`Marcação de consulta aberta para ${selectedPatient.name}.`);
  };
  const normalizedBookingPatientSearch = normalizeLookupValue(bookingPatientSearch);
  const matchingBookingPatients = normalizedBookingPatientSearch ? searchPatientDirectory(patients, bookingPatientSearch) : [];
  const selectBookingPatient = (patient: PatientRecord) => {
    setBookingPatientSearch(patient.name);
    setBookingSearchFocused(false);
    setBooking(current => ({
      ...current,
      patient: patient.name,
      patientId: patient.id,
      plan: !editingAppointmentKey && !current.externalClassification && !isExternalConsultationPlan(current.plan) && patient.preferredPlan && activePlans.includes(patient.preferredPlan) ? patient.preferredPlan : current.plan,
      isReturn: false,
      consultationType: current.consultationType === "Retorno" ? (activeConsultationTypes.find(item => item !== "Retorno") || "") : current.consultationType,
    }));
  };
  const openPatientRegistration = (typedName: string) => {
    setEditingPatientName(null);
    setPatientForm({ ...emptyPatientForm, name: typedName.trim() });
    setShowPatientForm(true);
    setBookingSearchFocused(false);
  };
  const timeSlotsFor = (specialty: Specialty) => {
    return consultationStartTimes(consultationIntervals[specialty]);
  };
  const openAgendaBooking = (date: string, time: string, professional: ProfessionalRecord, specialties: Specialty[], modality?: string) => {
    navigateToAgendaBooking({
      date, time, professionalId: professional.id, professional: professional.name, specialties, modality,
      consultationType: activeConsultationTypes.find(item => item !== "Retorno") || "",
    });
  };
  const openScheduleUnblock = (block: ScheduleBlock, slot?: { date: string; startTime: string; duration?: number }) => {
    const selectedDate = slot?.date || block.startDate;
    const selectedStartTime = slot?.startTime || block.startTime || "08:00";
    const selectedEndTime = slot
      ? timeFromMinutes(minutesFromTime(selectedStartTime) + (slot.duration || 30))
      : block.endTime || "08:30";
    setUnblockDraftId(block.id);
    setUnblockScope(slot ? "Horário específico" : "Bloqueio completo");
    setUnblockStartDate(selectedDate);
    setUnblockEndDate(slot ? selectedDate : block.endDate || selectedDate);
    setUnblockStartTime(selectedStartTime);
    setUnblockEndTime(selectedEndTime);
    setUnblockReason("");
    setView("Bloquear Agenda");
    flash(slot ? `Desbloqueio de ${slot.startTime} pré-preenchido.` : "Selecione como deseja desbloquear a agenda.");
  };
  const openReturnBooking = (reference: AppointmentRecord) => {
    if (!specialtyOptions.some(option => normalizeLookupValue(option) === normalizeLookupValue(specialtyFromDetail(reference.detail)))) {
      return flash("A especialidade desta consulta precisa ser revisada antes do agendamento.");
    }
    const today = currentLocalDateKey();
    const { firstDate } = returnWindow(reference.date);
    if (!returnIsAvailable(appointmentList, reference, today < firstDate ? firstDate : today)) {
      return flash("O retorno desta consulta não está mais disponível.");
    }
    openReturnEditor(reference);
  };
  const switchToNewConsultation = () => {
    setBooking(current => ({
      ...current, time: "", isReturn: false,
      consultationType: activeConsultationTypes.find(item => item !== "Retorno") || "",
    }));
  };
  const openNewConsultationBooking = (patientName: string, reference?: AppointmentRecord) => {
    const specialtyName = reference ? specialtyFromDetail(reference.detail) : booking.specialty;
    const specialty = specialtyName in consultationRules ? specialtyName as Specialty : "Clínico Geral";
    const firstAvailableProfessional = professionals.find(professional =>
      professional.active && professionalServesSpecialty(professional, specialty)
    );
    setBookingPatientSearch(patientName);
    setBooking({
      patient: patientName,
      patientId: reference?.patientId,
      date: currentLocalDateKey(),
      time: timeSlotsFor(specialty)[0],
      specialty,
      professional: reference ? professionalFromDetail(reference.detail) : firstAvailableProfessional?.name || "",
      plan: reference?.plan || "Particular",
      consultationType: activeConsultationTypes.find(item => item !== "Retorno") || "Consulta",
      modality: reference?.modality || "Presencial",
      isReturn: false,
      externalClassification: false,
    });
    setView("Consultas");
    flash(`Nova consulta de ${patientName} aberta para agendamento.`);
  };
  const isEditingAppointment = (item: AppointmentRecord) => appointmentKey(item) === editingAppointmentKey;
  const matchingScheduleBlock = (professional: string, date: string, time: string, duration: number) =>
    scheduleBlocks.find(block => scheduleBlockCovers(block, professional, date, time, duration));
  const appointmentDuration = (item: AppointmentRecord) => {
    if (item.aestheticDuration) return item.aestheticDuration;
    const specialty = specialtyFromDetail(item.detail) as Specialty;
    const schedule = consultationIntervals[specialty];
    return item.consultationType === "Retorno"
      ? schedule?.returnIntervalMinutes || 20
      : schedule?.intervalMinutes || 30;
  };
  const professionalAppointmentAtTime = (time: string) => {
    const selectedStart = minutesFromTime(time);
    const selectedEnd = selectedStart + bookingSchedule.intervalMinutes;
    return appointmentList.find(item => {
      if (isEditingAppointment(item) || item.date !== booking.date || !professionalNameMatches(professionalFromDetail(item.detail), booking.professional) || !appointmentBlocksSchedule(item.status)) return false;
      const existingStart = minutesFromTime(item.time);
      const existingEnd = existingStart + appointmentDuration(item);
      return selectedStart < existingEnd && existingStart < selectedEnd;
    });
  };
  const bookingSchedule = { ...consultationIntervals[booking.specialty], intervalMinutes: (aestheticService ? aestheticService.minutes : undefined) ?? (booking.isReturn ? consultationIntervals[booking.specialty].returnIntervalMinutes : consultationIntervals[booking.specialty].intervalMinutes) };
  const sequentialStartTimes = new Set(appointmentList
    .filter(item => !isEditingAppointment(item) && item.date === booking.date && professionalNameMatches(professionalFromDetail(item.detail), booking.professional) && appointmentBlocksSchedule(item.status))
    .map(item => timeFromMinutes(minutesFromTime(item.time) + appointmentDuration(item))));
  const originalAppointment = appointmentList.find(isEditingAppointment);
  const originalBooking = originalAppointment && bookingFromAppointment(originalAppointment);
  const retainsOriginalSlot = Boolean(originalAppointment &&
    originalAppointment.date === booking.date &&
    professionalNameMatches(professionalFromDetail(originalAppointment.detail), booking.professional) &&
    originalBooking?.specialty === booking.specialty && originalBooking.isReturn === booking.isReturn);
  const originalTime = retainsOriginalSlot ? originalAppointment?.time : undefined;
  const bookingProfessionalId = professionals.find(item => item.active && professionalNameMatches(item.name, booking.professional))?.id;
  const bookingWeekly = sharedWeeklyAvailability(weeklySchedules, bookingProfessionalId);
  const bookingCandidateTimes = Array.from(new Set([
    ...(bookingWeekly ? (weeklyDay(bookingWeekly, booking.date) ?? []).map(timeFromMinutes) :
      [...consultationStartTimes(aestheticService ? consultationIntervals[booking.specialty] : bookingSchedule), ...sequentialStartTimes]),
    ...(originalTime ? [originalTime] : []),
  ])).sort();
  const displayedBookingTimes = agendaBooking && booking.time && !bookingCandidateTimes.includes(booking.time)
    ? [...bookingCandidateTimes, booking.time].sort()
    : bookingCandidateTimes;
  const consultationTimeOptions = displayedBookingTimes.map(time => {
    if (agendaSpecialtyPending || !bookingCandidateTimes.includes(time)) return { time, available: false, label: `${time} — Indisponível` };
    if (time === originalTime) return { time, available: true, label: time };
    if (!weeklyWindowAllows(bookingWeekly, booking.date, minutesFromTime(time), bookingSchedule.intervalMinutes)) return { time, available: false, label: `${time} ? Indisponivel` };
    if (consultationSlotKind(bookingSchedule, time) === "not-working") return { time, available: false, label: `${time} — Não atende` };
    if (minutesFromTime(time) + bookingSchedule.intervalMinutes > minutesFromTime(bookingSchedule.endTime)) return { time, available: false, label: `${time} — Não comporta a duração do atendimento` };
    const block = matchingScheduleBlock(booking.professional, booking.date, time, bookingSchedule.intervalMinutes);
    if (block) {
      const status = block.type === "Intervalo de horário" ? "Intervalo" : "Não atende";
      return { time, available: false, label: `${time} — ${status}: ${block.reason}` };
    }
    if (professionalAppointmentAtTime(time)) return { time, available: false, label: `${time} — Indisponível: consulta agendada` };
    return { time, available: true, label: time };
  });
  const availableConsultationTimeOptions = consultationTimeOptions
    .filter(option => option.available)
    .map(option => option.time);
  const resolvedBookingTime = availableConsultationTimeOptions.includes(booking.time)
    ? booking.time
    : dedicatedReturn ? "" : availableConsultationTimeOptions[0] || "";
  if (view === "Consultas" && (!agendaBooking || !booking.time) && !agendaSpecialtyPending && booking.time !== resolvedBookingTime) {
    setBooking(current => ({ ...current, time: resolvedBookingTime }));
  }
  const selectedAgendaTimeUnavailable = Boolean(agendaBooking && !agendaSpecialtyPending && booking.time && !availableConsultationTimeOptions.includes(booking.time));
  const unavailableBookingNotice = view === "Consultas" && !availableConsultationTimeOptions.length && booking.date && booking.professional
    ? `Não há horários disponíveis para ${booking.professional} em ${formatDate(booking.date)}.`
    : "";
  useEffect(() => {
    if (!unavailableBookingNotice) return;
    const timer = window.setTimeout(() => flash(unavailableBookingNotice), 0);
    return () => window.clearTimeout(timer);
  }, [flash, unavailableBookingNotice]);
  const beginAppointmentEdit = (appointment: AppointmentRecord) => {
    if (appointmentTransitionInFlight.current || scheduleChangeBusy) return;
    setAppointmentSaveFeedback(null);
    if (canCorrectMistakenFinalization(appointment)) {
      setReopenError("");
      setReopenDraft({ appointment, date: appointment.date, time: appointment.time, plan: appointment.plan, reason: "", confirmPaidCorrection: false, reopen: false });
      return;
    }
    if (isAppointmentCareLocked(appointment.status)) {
      return flash("Esta consulta não pode ser alterada porque está em atendimento ou já foi finalizada pelo médico.");
    }
    if (view !== "Consultas") {
      openAppointmentEditor(appointment);
      return;
    }
    setBooking(bookingFromAppointment(appointment));
    appointmentFormRef.current?.scrollIntoView({ block: "start" });
    setBookingPatientSearch(appointment.patient);
    setEditingAppointmentKey(appointmentKey(appointment));
    setPendingScheduleChange(null);
    flash(`Consulta de ${appointment.patient} aberta para alteração.`);
  };
  const beginAppointmentReschedule = (appointment: AppointmentRecord) => {
    if (isAppointmentCareLocked(appointment.status)) {
      return flash("Esta consulta não pode ser remarcada porque está em atendimento ou já foi finalizada pelo médico.");
    }
    beginAppointmentEdit(appointment);
    flash(`Consulta de ${appointment.patient} aberta para remarcação. Altere a data ou o horário e salve; depois informe quem solicitou.`);
  };
  const persistSavedAppointment = async (
    savedAppointment: AppointmentRecord,
    editingAppointment?: AppointmentRecord,
    requestedBy?: ScheduleChangeOrigin,
  ) => {
    const recordedAt = new Date();
    const scheduleChange = editingAppointment && requestedBy
      ? createAppointmentScheduleChange("Remarcação", requestedBy, editingAppointment, savedAppointment, currentUser, recordedAt)
      : undefined;
    const appointmentToSave: AppointmentRecord = scheduleChange
      ? { ...savedAppointment, scheduleChanges: [...(editingAppointment?.scheduleChanges || []), scheduleChange] }
      : savedAppointment;
    const nextScheduleChanges = scheduleChange
      ? [...appointmentScheduleChanges, scheduleChange]
      : appointmentScheduleChanges;
    const nextAppointments = [...appointmentList.filter(item => !isEditingAppointment(item)), appointmentToSave]
      .sort((left, right) => left.date.localeCompare(right.date) || left.time.localeCompare(right.time));
    const nextAudits = scheduleChange && editingAppointment
      ? {
          ...administrativeAudits,
          "Consultas e agenda": [{
            title: "Consulta remarcada",
            detail: `${savedAppointment.patient} • Solicitada pela ${requestedBy} • De ${formatDate(editingAppointment.date)} às ${editingAppointment.time} para ${formatDate(savedAppointment.date)} às ${savedAppointment.time} • ${professionalFromDetail(editingAppointment.detail)} → ${professionalFromDetail(savedAppointment.detail)}`,
            user: currentUser,
            when: recordedAt.toLocaleString("pt-BR"),
          }, ...(administrativeAudits["Consultas e agenda"] || [])],
        }
      : administrativeAudits;
    setAppointmentSaveFeedback({ phase: "saving", message: editingAppointment ? "Salvando alterações da consulta…" : "Confirmando agendamento…" });
    try {
      await persistClinicState({
        appointments: nextAppointments,
        ...(agendaBooking && !editingAppointment ? { agendaBooking: { key: medicalRecordStorageKey(appointmentToSave), professionalId: agendaBooking.professionalId } } : {}),
        ...(editingAppointment && medicalRecordStorageKey(editingAppointment) !== medicalRecordStorageKey(appointmentToSave)
          ? { appointmentReplacement: { previousKey: medicalRecordStorageKey(editingAppointment), nextKey: medicalRecordStorageKey(appointmentToSave) } }
          : {}),
        ...(scheduleChange ? { appointmentScheduleChanges: nextScheduleChanges, administrativeAudits: nextAudits } : {}),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível gravar a consulta no banco.";
      setAppointmentSaveFeedback({ phase: "error", message });
      flash(message);
      return false;
    }
    setAppointmentSaveFeedback({ phase: "saved", message: editingAppointment ? "Alterações salvas." : "Agendamento confirmado." });
    delete appointmentToSave.requestedDiscount;
    setAppointmentList(nextAppointments);
    setBookingDiscountDraft(null);
    if (scheduleChange) {
      setAppointmentScheduleChanges(nextScheduleChanges);
      setAdministrativeAudits(current => ({
        ...current,
        "Consultas e agenda": [nextAudits["Consultas e agenda"][0], ...(current["Consultas e agenda"] || [])],
      }));
    }
    flash(scheduleChange
      ? `Consulta de ${savedAppointment.patient} remarcada por solicitação da ${requestedBy} e registrada para estatísticas.`
      : editingAppointment
        ? `Consulta de ${savedAppointment.patient} alterada e gravada no banco.`
        : `Consulta de ${savedAppointment.patient} agendada e gravada no banco no valor de ${money(savedAppointment.price)}.`);
    setEditingAppointmentKey(null);
    setPendingScheduleChange(null);
    return true;
  };
  const saveAppointment = async (confirmedJustification?: string) => {
    if (appointmentTransitionInFlight.current || scheduleChangeBusy) return;
    setAppointmentSaveFeedback(null);
    if (originalBooking?.externalClassification && (booking.professional !== originalBooking.professional || selectedBookingPlan !== originalBooking.plan)) return flash("O convênio e a médica de uma consulta externa não podem ser alterados.");
    if (externalBooking && !((canScheduleBooking && isExternalBookingProfessional(professionals, booking.professional)) ||
        (canBookExternal && fiscalDoctor && externalDoctorMatches(fiscalDoctor, booking.professional, professionals)))) {
      return flash("A profissional selecionada deve estar habilitada para consultas externas.");
    }
    if (!externalBooking && !roleCanScheduleAppointments({ role: currentRole, active: true, clinicFunction: currentClinicFunction })) {
      return flash("Seu perfil não possui permissão para criar ou remarcar consultas.");
    }
    if (booking.isReturn && !effectiveReturn) {
      return flash("Selecione uma consulta de origem com direito a retorno.");
    }
    if (agendaSpecialtyPending) return flash("Selecione a especialidade do horário.");
    if (!booking.patient || !booking.date || !booking.time || !booking.professional) return flash("Selecione paciente, profissional, data e horário.");
    if (!availableConsultationTimeOptions.includes(booking.time)) return flash("Selecione um horário disponível.");
    if (!availableBookingProfessionals.some(professional => professional.name === booking.professional && (!agendaBooking || professional.id === agendaBooking.professionalId)) && !(booking.time === originalTime && booking.professional === originalBooking?.professional)) return flash("Selecione um profissional ativo vinculado a esta especialidade.");
    if (!activeConsultationTypes.includes(booking.consultationType) && booking.consultationType !== originalBooking?.consultationType) return flash("Selecione um tipo de consulta ativo.");
    if (!activeModalities.includes(booking.modality) && !dedicatedReturn && booking.modality !== originalBooking?.modality) return flash("Selecione uma modalidade ativa.");
    if (aesthetics && (booking.isReturn || booking.consultationType === "Retorno")) return flash("Atendimentos de estética não possuem retorno gratuito.");
    if (aesthetics && !historicAesthetic && (!aestheticService || !Number.isFinite(bookingPricing.amount))) return flash("Selecione um serviço de estética com valor configurado.");
    if (!externalBooking && !bookingPlans.includes(selectedBookingPlan) && !dedicatedReturn && selectedBookingPlan !== originalBooking?.plan) return flash("Selecione um convênio ativo.");
    const selectedMinutes = minutesFromTime(booking.time);
    const selectedDuration = bookingSchedule.intervalMinutes;
    const selectedEnd = selectedMinutes + selectedDuration;
    const blockedSchedule = matchingScheduleBlock(booking.professional, booking.date, booking.time, selectedDuration);
    if (blockedSchedule && booking.time !== originalTime) return flash(`Agenda bloqueada para ${booking.professional}: ${blockedSchedule.reason}. Não é possível marcar consulta neste período.`);
    // O perfil de segurança define quem pode agendar. O status de outro atendimento
    // do paciente não bloqueia uma nova marcação; conflitos reais de data e horário
    // continuam impedidos abaixo, e atendimentos clínicos já iniciados permanecem travados.
    if (pendingReturnConsultation && (!returnBookingReference || matchesBookingCare(returnBookingReference)) && booking.consultationType !== "Retorno" && !(retainsOriginalSlot && originalTime === booking.time && originalBooking?.patientId === booking.patientId && normalizeLookupValue(originalBooking?.patient) === normalizeLookupValue(booking.patient) && booking.consultationType === originalBooking?.consultationType)) {
      return flash(`Nova consulta bloqueada: ${booking.patient} possui retorno disponível até ${formatDate(returnWindow(pendingReturnConsultation.date).lastDate)}. Agende como Retorno.`);
    }
    const overlapsSelectedTime = (item: AppointmentRecord) => {
      const existingStart = minutesFromTime(item.time);
      const existingDuration = appointmentDuration(item);
      return selectedMinutes < existingStart + existingDuration && existingStart < selectedEnd;
    };
    const patientConflict = bookingPatientConflict({ consultationIntervals, patients }, { date: booking.date, time: booking.time, patient: booking.patient, patientId: booking.patientId, detail: `${booking.specialty} • ${booking.professional}`, status: "Agendada", consultationType: booking.consultationType }, appointmentList.filter(item => !isEditingAppointment(item)));
    if (patientConflict) return flash(bookingPatientConflictMessage);
    const professionalConflict = appointmentList.find(item =>
      !isEditingAppointment(item) &&
      appointmentBlocksSchedule(item.status) &&
      item.date === booking.date &&
      item.detail.includes(booking.professional) &&
      overlapsSelectedTime(item)
    );
    if (professionalConflict) return flash(`${booking.professional} já possui consulta às ${professionalConflict.time}. Não é permitida sobreposição com o intervalo de ${selectedDuration} minutos.`);
    const initials = booking.patient.split(" ").slice(0, 2).map(part => part[0]).join("").toUpperCase();
    const editingAppointment = originalAppointment;
    if (editingAppointmentKey && (!editingAppointment || isAppointmentCareLocked(editingAppointment.status))) {
      return flash("Esta consulta não está mais disponível para alteração.");
    }
    const previousJustification = editingAppointment?.lateReturnJustification;
    const keepsLateReturn = lateReturnReference && previousJustification &&
      editingAppointment.date === booking.date && editingAppointment.time === booking.time &&
      editingAppointment.returnReferenceKey === returnReferenceIdentity(lateReturnReference);
    const justification = confirmedJustification?.trim() || (keepsLateReturn ? previousJustification : undefined);
    if (lateReturnReference && !justification && canApprovePortalReturn(currentRole)) {
      setLateReturnConfirmation({ deadline: returnWindow(lateReturnReference.date).lastDate, justification: "" });
      return;
    }
    const returnReference = effectiveReturn ? pendingReturnConsultation || lateReturnReference : undefined;
    const keepsAssignedProfessional = originalBooking?.specialty === booking.specialty &&
      originalBooking.professional === booking.professional;
    const detail = editingAppointment && keepsAssignedProfessional
      ? editingAppointment.detail
      : `${booking.specialty} • ${booking.professional}`;
    if (activeDiscountDraft && !quotedDiscount) return flash("Confira o desconto e informe o motivo da concessão.");
    const savedAppointment: AppointmentRecord = { ...editingAppointment,
      ...(selectedBookingProfessional ? { professionalId: selectedBookingProfessional.id } : {}),
      ...(quotedDiscount ? { requestedDiscount: { mode: quotedDiscount.mode, value: quotedDiscount.value, reason: quotedDiscount.reason } } : {}),
      ...(aestheticService ? { aestheticService: aestheticService.name, aestheticServiceId: aestheticService.id, aestheticDuration: aestheticService.minutes } : {}),
      id: editingAppointment?.id, externalFiscalId: externalBooking ? editingAppointment?.externalFiscalId ?? crypto.randomUUID() : undefined, patientId: (dedicatedReturn ? returnBookingReference?.patientId : undefined) ?? booking.patientId ?? patients.find(patient => patient.name === booking.patient)?.id, date: booking.date, time: booking.time, initials, patient: booking.patient, detail, plan: selectedBookingPlan, consultationType: booking.consultationType, modality: booking.modality, price: bookingPrice, paymentMethod: externalBooking || effectiveReturn ? undefined : isMonthlyBillingPlan(selectedBookingPlan) ? `Fatura ${selectedBookingPlan}` : "Não informada", transferAmount: bookingTransfer.amount, transferRuleLabel: bookingTransfer.label, paid: effectiveReturn, status: "Agendada", returnReferenceKey: returnReference ? returnReferenceIdentity(returnReference) : undefined, lateReturnJustification: lateReturnReference ? justification : undefined, tone: "gray", scheduleChanges: editingAppointment?.scheduleChanges };
    const isReschedule = Boolean(editingAppointment && (
      isAppointmentCanceled(editingAppointment.status) ||
      appointmentWasRescheduled(editingAppointment, savedAppointment)
    ));
    if (editingAppointment && isReschedule) {
      setPendingRescheduleSave({ previous: editingAppointment, next: savedAppointment });
      return;
    }
    if (editingAppointment) {
      savedAppointment.status = editingAppointment.status;
      savedAppointment.tone = editingAppointment.tone;
      if (editingAppointment.consultationType !== "Retorno" && !effectiveReturn) {
        savedAppointment.paid = editingAppointment.paid;
        savedAppointment.paymentMethod = editingAppointment.paymentMethod;
      }
    }
    if (appointmentTransitionInFlight.current) return;
    appointmentTransitionInFlight.current = true;
    try {
      const saved = await persistSavedAppointment(savedAppointment, editingAppointment);
      if (saved && dedicatedReturn) setView("Retornos");
      else if (saved && agendaBooking) returnToAgenda({ date: booking.date, professionalId: agendaBooking.professionalId });
    } finally {
      appointmentTransitionInFlight.current = false;
    }
  };
  const persistAppointmentTransition = async (
    appointment: AppointmentRecord,
    changes: Partial<Pick<AppointmentRecord, "paid" | "paidOn" | "paymentMethod" | "status" | "tone">>,
  ) => {
    if (appointmentTransitionInFlight.current) {
      throw new Error("Aguarde a gravação da consulta em andamento.");
    }
    appointmentTransitionInFlight.current = true;
    const targetKey = appointmentKey(appointment);
    const targetIdentity = medicalRecordStorageKey(appointment);
    const nextAppointments = appointmentList.map(item => medicalRecordStorageKey(item) === targetIdentity
      ? { ...item, ...changes }
      : item);
    setAppointmentTransitionBusyKey(targetKey);
    try {
      // A gravação parcial altera somente as consultas. O cadastro já salvo do paciente
      // permanece intacto no servidor e a interface só avança depois da confirmação.
      await persistClinicState({ appointments: nextAppointments });
      setAppointmentList(nextAppointments);
    } finally {
      appointmentTransitionInFlight.current = false;
      setAppointmentTransitionBusyKey(current => current === targetKey ? null : current);
    }
  };
  const checkInAppointment = async (appointment: AppointmentRecord) => {
    const freeReturn = appointment.consultationType === "Retorno" && appointment.price === 0;
    const alreadyPaid = appointment.paid || freeReturn;
    try {
      await persistAppointmentTransition(appointment, {
        paid: alreadyPaid,
        paidOn: alreadyPaid ? appointment.paidOn : undefined,
        status: "Aguardando Atendimento",
        tone: "amber",
      });
      setCheckins(current => ({ ...current, [appointment.patient]: alreadyPaid ? "paid" : "pending" }));
      flash(`Check-in de ${appointment.patient} realizado. Paciente enviado para a Fila de Atendimento.`);
    } catch (error) {
      flash(error instanceof Error ? error.message : "Não foi possível concluir o check-in no banco.");
    }
  };
  const confirmPresenceAppointment = async (appointment: AppointmentRecord) => {
    try {
      await persistAppointmentTransition(appointment, {
        status: "Aguardando Chegar",
        tone: "amber",
      });
      flash(`Presença de ${appointment.patient} confirmada. Paciente aguardando chegar para o check-in.`);
    } catch (error) {
      flash(error instanceof Error ? error.message : "Não foi possível confirmar a presença no banco.");
    }
  };
  const markAppointmentNoShow = async (appointment: AppointmentRecord) => {
    const normalizedStatus = normalizeAppointmentWorkflowStatus(appointment.status);
    if (normalizedStatus === "Faltou") return flash(`A falta de ${appointment.patient} já está registrada.`);
    if (isAppointmentCanceled(appointment.status) || ["Em atendimento", "Finalizada"].includes(normalizedStatus)) {
      return flash("Esta consulta não pode ser marcada como falta porque foi cancelada, está em atendimento ou já foi finalizada.");
    }
    try {
      await persistAppointmentTransition(appointment, {
        status: "Faltou",
        tone: "gray",
      });
      flash(`Falta de ${appointment.patient} registrada. A consulta foi mantida no histórico e incluída nas estatísticas.`);
    } catch (error) {
      flash(error instanceof Error ? error.message : "Não foi possível registrar a falta no banco.");
    }
  };
  const cancelAppointment = (appointment: AppointmentRecord) => {
    if (!canCancelAppointment(appointment.status, currentRole)) {
      return flash("Seu perfil não pode desmarcar esta consulta no status atual.");
    }
    setAppointmentPendingCancellation(appointment);
  };
  const confirmAppointmentCancellation = async (requestedBy: ScheduleChangeOrigin) => {
    const appointment = appointmentPendingCancellation;
    if (!appointment || scheduleChangeBusy || appointmentTransitionInFlight.current) return;
    const currentAppointment = appointmentList.find(item => appointmentKey(item) === appointmentKey(appointment));
    if (!currentAppointment || !canCancelAppointment(currentAppointment.status, currentRole)) {
      setAppointmentPendingCancellation(null);
      return flash("A consulta não está mais disponível para desmarcação.");
    }
    appointmentTransitionInFlight.current = true;
    setScheduleChangeBusy(true);
    const recordedAt = new Date();
    const scheduleChange = createAppointmentScheduleChange("Cancelamento", requestedBy, appointment, undefined, currentUser, recordedAt);
    const nextScheduleChanges = [...appointmentScheduleChanges, scheduleChange];
    const status = requestedBy === "Paciente" ? "Desmarcada pelo Paciente" : "Desmarcada pela Clínica";
    const nextAppointments = appointmentList.map(item => appointmentKey(item) === appointmentKey(appointment)
      ? { ...item, status, tone: "gray", scheduleChanges: [...(item.scheduleChanges || []), scheduleChange] }
      : item);
    const nextAudits = {
      ...administrativeAudits,
      "Consultas e agenda": [{
        title: "Consulta desmarcada",
        detail: `${appointment.patient} • ${formatDate(appointment.date)} às ${appointment.time} • Cancelamento solicitado pela ${requestedBy}`,
        user: currentUser,
        when: recordedAt.toLocaleString("pt-BR"),
      }, ...(administrativeAudits["Consultas e agenda"] || [])],
    };
    try {
      await persistClinicState({ appointments: nextAppointments, appointmentScheduleChanges: nextScheduleChanges, administrativeAudits: nextAudits });
      setAppointmentList(nextAppointments);
      setAppointmentScheduleChanges(nextScheduleChanges);
      setAdministrativeAudits(nextAudits);
      setAppointmentPendingCancellation(null);
      flash(`Consulta de ${appointment.patient} ${status.toLocaleLowerCase("pt-BR")} e registrada para estatísticas.`);
    } catch (error) {
      flash(error instanceof Error ? error.message : "Não foi possível desmarcar a consulta no banco.");
    } finally {
      appointmentTransitionInFlight.current = false;
      setScheduleChangeBusy(false);
    }
  };
  const confirmAppointmentReschedule = async (requestedBy: ScheduleChangeOrigin) => {
    const pending = pendingRescheduleSave;
    if (!pending || scheduleChangeBusy || appointmentTransitionInFlight.current) return;
    appointmentTransitionInFlight.current = true;
    setScheduleChangeBusy(true);
    try {
      const saved = await persistSavedAppointment(pending.next, pending.previous, requestedBy);
      if (saved) setPendingRescheduleSave(null);
    } finally {
      appointmentTransitionInFlight.current = false;
      setScheduleChangeBusy(false);
    }
  };
  const deleteAppointment = (appointment: AppointmentRecord) => {
    if (isAppointmentCareLocked(appointment.status)) {
      return flash("Esta consulta não pode ser excluída porque está em atendimento ou já foi finalizada pelo médico.");
    }
    setAppointmentPendingDeletion(appointment);
  };
  const confirmAppointmentDeletion = async () => {
    const appointment = appointmentPendingDeletion;
    if (!appointment || appointmentDeletionBusy) return;
    setAppointmentDeletionBusy(true);
    try {
      const response = await fetch("/api/appointments/manage", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: appointment.id,
          date: appointment.date,
          time: appointment.time,
          patient: appointment.patient,
          detail: appointment.detail,
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        flash(result.error || "Não foi possível excluir a consulta.");
        return;
      }
      setAppointmentList(current => current.filter(item => appointment.id
        ? item.id !== appointment.id
        : appointmentKey(item) !== appointmentKey(appointment)));
      if (editingAppointmentKey === appointmentKey(appointment)) setEditingAppointmentKey(null);
      setAppointmentPendingDeletion(null);
      flash(`Consulta de ${appointment.patient} excluída com sucesso.`);
    } catch {
      flash("Não foi possível conectar ao servidor para excluir a consulta.");
    } finally {
      setAppointmentDeletionBusy(false);
    }
  };
  const correctDoctorAction = (appointment: AppointmentRecord) =>
    currentRole === "Master" && normalizeAppointmentWorkflowStatus(appointment.status) === "Finalizada" &&
      <button className="secondary" onClick={() => {
        setDoctorCorrectionError("");
        setDoctorCorrection({ appointment, doctorId: "", reason: "" });
      }}>Corrigir médico responsável</button>;
  const saveDoctorCorrection = async () => {
    if (!doctorCorrection || doctorCorrectionBusy) return;
    const { appointment, doctorId, reason } = doctorCorrection;
    const key = medicalRecordStorageKey(appointment);
    setDoctorCorrectionBusy(true);
    setDoctorCorrectionError("");
    try {
      const response = await fetch("/api/appointments/manage", {
        method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, expectedDoctor: responsibleDoctor(appointment), doctorId: Number(doctorId), reason }),
      });
      const result = await response.json() as { doctor?: string; audit?: AdministrativeAuditRecord; error?: string };
      if (!response.ok || !result.doctor || !result.audit) {
        setDoctorCorrectionError(result.error || "O servidor não confirmou a correção.");
        return;
      }
      const { doctor, audit } = result;
      setAppointmentList(current => current.map(item => medicalRecordStorageKey(item) === key ? { ...item, responsibleDoctor: doctor } : item));
      setAdministrativeAudits(current => ({ ...current, "Consultas e agenda": [audit, ...(current["Consultas e agenda"] || [])] }));
      setDoctorCorrection(null);
      flash("Médico responsável corrigido. Consulta finalizada e auditoria registrada.");
    } catch {
      setDoctorCorrectionError("O servidor não confirmou a correção. Atualize a página antes de tentar novamente.");
    } finally {
      setDoctorCorrectionBusy(false);
    }
  };
  const doctorCorrectionDialog = doctorCorrection && <div className="confirmation-backdrop">
    <form className="confirmation-dialog appointment-correction-dialog" role="dialog" aria-modal="true" aria-labelledby="doctor-correction-title"
      onSubmit={event => { event.preventDefault(); void saveDoctorCorrection(); }}>
      <h2 id="doctor-correction-title">Corrigir médico responsável</h2>
      <p><b>{doctorCorrection.appointment.patient}</b> • {formatDate(doctorCorrection.appointment.date)} às {doctorCorrection.appointment.time}</p>
      <p>Médico informado atualmente: <b>{responsibleDoctor(doctorCorrection.appointment)}</b></p>
      <label>Médico correto<select autoFocus required disabled={doctorCorrectionBusy} value={doctorCorrection.doctorId}
        onChange={event => setDoctorCorrection({ ...doctorCorrection, doctorId: event.target.value })}>
        <option value="">Selecione um médico</option>
        {professionals.filter(item => item.active && item.isDoctor && normalizeLookupValue(item.name) !== normalizeLookupValue(responsibleDoctor(doctorCorrection.appointment))).map(item =>
          <option key={item.id} value={item.id}>{item.name}{item.registration ? ` • ${item.registration}` : ""}</option>)}
      </select></label>
      <label>Motivo da correção<textarea required maxLength={500} disabled={doctorCorrectionBusy} value={doctorCorrection.reason}
        onChange={event => setDoctorCorrection({ ...doctorCorrection, reason: event.target.value })} /></label>
      <p>A correção será registrada na auditoria. A consulta continua finalizada e o prontuário mantém sua autoria original.</p>
      {doctorCorrectionError && <p role="alert">{doctorCorrectionError}</p>}
      <div className="confirmation-actions">
        <button type="button" className="secondary" disabled={doctorCorrectionBusy} onClick={() => setDoctorCorrection(null)}>Voltar</button>
        <button type="submit" className="primary" disabled={doctorCorrectionBusy || !doctorCorrection.reason.trim() || !doctorCorrection.doctorId}>{doctorCorrectionBusy ? "Gravando…" : "Confirmar correção"}</button>
      </div>
    </form>
  </div>;
  const mayRequestLateReturn = (appointment: AppointmentRecord) => {
    if (!canRequestPortalReturn(currentRole) || currentClinicFunction) return false;
    const status = normalizeAppointmentWorkflowStatus(appointment.status);
    return normalizeLookupValue(appointment.consultationType) === "retorno"
      ? ["Agendada", "Aguardando Chegar", "Aguardando Atendimento"].includes(status)
      : status === "Finalizada";
  };
  const requestPortalReturnAction = (appointment: AppointmentRecord) => {
    const key = returnConsultationKey(appointment);
    return <PortalReturnRequestButton key={key} consultationKey={key} patient={appointment.patient} />;
  };
  const appointmentOptions = (appointment: AppointmentRecord, actions?: React.ReactNode) => {
    const patientBooking = appointment.publicBooking === true;
    const authorizedReturn = appointment.doctorAuthorizedReturn === true;
    const requestReturn = !authorizedReturn && mayRequestLateReturn(appointment);
    if (!patientBooking && !authorizedReturn && !requestReturn && !actions) return null;
    return <AppointmentActionsMenu label={`Mais opções para ${appointment.patient} às ${appointment.time}`}>
      {authorizedReturn && <div className="appointment-actions-status"><Status tone="green">Retorno autorizado pela clínica</Status></div>}
      {patientBooking && <div className="appointment-actions-status"><Status tone="blue">Agendado pelo Paciente</Status></div>}
      {requestReturn && requestPortalReturnAction(appointment)}
      {actions}
    </AppointmentActionsMenu>;
  };
  const correctReturnAction = (appointment: AppointmentRecord) =>
    currentRole === "Master" && normalizeAppointmentWorkflowStatus(appointment.status) === "Finalizada" && normalizeLookupValue(appointment.consultationType) === "consulta" &&
      <button className="secondary" onClick={() => {
        setReturnCorrectionError("");
        const origins = eligibleFinalizedReturnOrigins(appointmentList, appointment, patients);
        setReturnCorrection({ appointment, originKey: origins.length === 1 ? medicalRecordStorageKey(origins[0]) : "", reason: "" });
      }}>Corrigir para retorno</button>;
  const saveReturnCorrection = async () => {
    if (!returnCorrection || returnCorrectionBusy) return;
    setReturnCorrectionBusy(true);
    setReturnCorrectionError("");
    try {
      const response = await fetch("/api/appointments/manage", {
        method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "correct-return", key: medicalRecordStorageKey(returnCorrection.appointment), originKey: returnCorrection.originKey, reason: returnCorrection.reason, confirmPaidAdjustment: true }),
      });
      const result = await response.json() as { correction?: FinalizedReturnCorrection; error?: string };
      if (!response.ok || !result.correction) {
        setReturnCorrectionError(result.error || "O servidor não confirmou a correção.");
        return;
      }
      const correction = result.correction;
      setAppointmentList(current => applyFinalizedReturnCorrections(current, [correction]));
      setAdministrativeAudits(current => ({ ...current, "Consultas e agenda": [correction.audit, ...(current["Consultas e agenda"] || [])] }));
      setReturnCorrection(null);
      flash("Consulta corrigida para retorno sem cobrança.");
    } catch {
      setReturnCorrectionError("O servidor não confirmou a correção. Atualize a página.");
    } finally {
      setReturnCorrectionBusy(false);
    }
  };
  const returnCorrectionOrigins = returnCorrection ? eligibleFinalizedReturnOrigins(appointmentList, returnCorrection.appointment, patients) : [];
  const returnRestriction = returnCorrection ? finalizedReturnRestriction(returnCorrection.appointment) : "";
  const returnCorrectionDialog = returnCorrection && <div className="confirmation-backdrop">
    <form className="confirmation-dialog appointment-correction-dialog" role="dialog" aria-modal="true" aria-labelledby="return-correction-title"
      onSubmit={event => { event.preventDefault(); void saveReturnCorrection(); }}>
      <h2 id="return-correction-title">Corrigir para retorno</h2>
      <p>Consulta a corrigir: <b>{returnCorrection.appointment.patient}</b> • {formatDate(returnCorrection.appointment.date)} às {returnCorrection.appointment.time}</p>
      <label>Consulta de origem<select autoFocus required disabled={returnCorrectionBusy} value={returnCorrection.originKey}
        onChange={event => setReturnCorrection({ ...returnCorrection, originKey: event.target.value })}>
        <option value="">Selecione a consulta de origem</option>
        {returnCorrectionOrigins.map(item => <option key={medicalRecordStorageKey(item)} value={medicalRecordStorageKey(item)}>
          {formatDate(item.date)} às {item.time} • {appointmentResponsibilityDetail(item)}
        </option>)}
      </select></label>
      {!returnCorrectionOrigins.length && <p role="status">{returnRestriction || "Nenhuma origem elegível. Confira se a consulta anterior foi finalizada dentro do prazo, está vinculada ao mesmo cadastro ou CPF, tem o mesmo médico e especialidade e ainda não gerou um retorno."}</p>}
      <label>Motivo da correção<textarea required maxLength={500} disabled={returnCorrectionBusy} value={returnCorrection.reason}
        onChange={event => setReturnCorrection({ ...returnCorrection, reason: event.target.value })} /></label>
      <p>A consulta continuará finalizada e ficará sem cobrança, com valor de R$ 0,00. Uma eventual baixa será retirada do Financeiro do Vivaclin.</p>
      {returnCorrection.appointment.paid && <p><b>Situação atual: Pago.</b> A confirmação registrará essa situação na auditoria. Se houve recebimento real, a confirmação não devolve o dinheiro.</p>}
      {returnCorrectionError && <p role="alert">{returnCorrectionError}</p>}
      <div className="confirmation-actions">
        <button type="button" className="secondary" disabled={returnCorrectionBusy} onClick={() => setReturnCorrection(null)}>Voltar</button>
        <button type="submit" className="primary" disabled={returnCorrectionBusy || !returnCorrection.reason.trim() || !returnCorrection.originKey}>{returnCorrectionBusy ? "Gravando…" : "Confirmar retorno"}</button>
      </div>
    </form>
  </div>;
  const saveMistakenFinalization = async () => {
    if (!reopenDraft || reopenBusy) return;
    setReopenBusy(true);
    setReopenError("");
    const { appointment, reopen, annul, ...changes } = reopenDraft;
    const key = medicalRecordStorageKey(appointment);
    try {
      const response = await fetch("/api/appointments/manage", {
        method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: annul ? "annul-finalized-appointment" : reopen ? "reopen-mistaken-appointment" : "correct-finalized-appointment", key, ...changes }),
      });
      const result = await response.json() as { appointment?: AppointmentRecord; audit?: AdministrativeAuditRecord; error?: string };
      if (!response.ok || !result.appointment || !result.audit) {
        setReopenError(result.error || "O servidor não confirmou a correção.");
        return;
      }
      const { appointment: updated, audit } = result;
      if (!reopen && (appointment.date !== updated.date || appointment.time !== updated.time)) {
        window.sessionStorage.setItem("vivaclin-finalized-appointment-corrected", "1");
        window.location.reload();
        return;
      }
      setAppointmentList(items => items.map(item => medicalRecordStorageKey(item) === key ? updated : item));
      setAdministrativeAudits(current => ({ ...current, "Consultas e agenda": [audit, ...(current["Consultas e agenda"] || [])] }));
      setReopenDraft(null);
      flash(annul ? "Consulta anulada. Prontuário preservado e ação registrada na auditoria." : reopen ? "Finalização corrigida. Consulta agendada." : "Correção salva. Consulta mantida como finalizada.");
    } catch {
      setReopenError("O servidor não confirmou a correção. Atualize a agenda e confira a consulta.");
    } finally {
      setReopenBusy(false);
    }
  };
  const reopenDialog = reopenDraft && <div className="confirmation-backdrop">
    <form className="confirmation-dialog appointment-correction-dialog" role="dialog" aria-modal="true" aria-labelledby="reopen-appointment-title"
      onSubmit={event => { event.preventDefault(); void saveMistakenFinalization(); }}>
      <h2 id="reopen-appointment-title">{reopenDraft.annul ? "Anular consulta finalizada" : "Corrigir consulta finalizada"}</h2>
      <p><b>{reopenDraft.appointment.patient}</b> • {formatDate(reopenDraft.appointment.date)} às {reopenDraft.appointment.time}</p>
      {!reopenDraft.annul && <button type="button" className="secondary" disabled={reopenBusy} onClick={() => {
        const { appointment } = reopenDraft;
        setReopenError("");
        setReopenDraft({ ...reopenDraft, date: appointment.date, time: appointment.time, plan: appointment.plan,
          annul: true, reopen: false, confirmPaidCorrection: false });
      }}>Anular consulta finalizada</button>}
      {!reopenDraft.annul && <><label>Data correta<input autoFocus required type="date" disabled={reopenBusy} value={reopenDraft.date} onChange={event => setReopenDraft({ ...reopenDraft, date: event.target.value })} /></label>
      <label>Horário<input required type="time" disabled={reopenBusy} value={reopenDraft.time} onChange={event => setReopenDraft({ ...reopenDraft, time: event.target.value })} /></label>
      <label>Convênio<select required disabled={reopenBusy} value={reopenDraft.plan} onChange={event => setReopenDraft({ ...reopenDraft, plan: event.target.value })}>
        <option value="">Selecione um convênio</option>
        {[...new Set(["Particular", reopenDraft.appointment.plan, ...activePlans].filter(Boolean))].map(plan => <option key={plan}>{plan}</option>)}
      </select></label></>}
      <label>{reopenDraft.annul ? "Justificativa da anulação" : "Motivo da correção"}<textarea autoFocus={reopenDraft.annul} required maxLength={500} disabled={reopenBusy} value={reopenDraft.reason} onChange={event => setReopenDraft({ ...reopenDraft, reason: event.target.value })} /></label>
      {!reopenDraft.annul && <label><span><input type="checkbox" checked={reopenDraft.reopen} disabled={reopenBusy}
        onChange={event => { setReopenDraft({ ...reopenDraft, reopen: event.target.checked, confirmPaidCorrection: false }); setReopenError(""); }} /> O atendimento não aconteceu. Voltar a consulta para Agendada.</span></label>}
      <p>{reopenDraft.annul ? "A consulta ficará como Anulada, sem cobrança no sistema. O prontuário será preservado e a justificativa ficará na auditoria." : reopenDraft.reopen ? "A consulta voltará para Agendada e o ajuste será registrado na auditoria." : "A consulta continuará finalizada e o prontuário será preservado. Se trocar o convênio, o valor será recalculado pela tabela vigente na data informada. A correção será registrada na auditoria."}</p>
      {(reopenDraft.annul ? reopenDraft.appointment.paid || reopenError.includes("marcada como paga") : reopenDraft.reopen || reopenDraft.plan !== reopenDraft.appointment.plan) && <label><span><input type="checkbox" checked={reopenDraft.confirmPaidCorrection} disabled={reopenBusy}
        onChange={event => setReopenDraft({ ...reopenDraft, confirmPaidCorrection: event.target.checked })} /> {reopenDraft.annul ? "Confirmo a retirada da baixa no sistema. A anulação não estorna valores recebidos." : reopenDraft.reopen ? "Confirmo que qualquer baixa registrada nesta consulta foi lançada por engano." : "Confirmo a retirada da baixa anterior, se houver, para ajustar a cobrança ao novo convênio."}</span></label>}
      {reopenError && <p role="alert">{reopenError}</p>}
      <div className="confirmation-actions">
        <button type="button" className="secondary" disabled={reopenBusy} onClick={() => setReopenDraft(null)}>Voltar</button>
        <button type="submit" className="primary" disabled={reopenBusy || !reopenDraft.date || !reopenDraft.time || !reopenDraft.plan || !reopenDraft.reason.trim() || ((reopenDraft.annul || reopenDraft.reopen || reopenDraft.plan !== reopenDraft.appointment.plan) && reopenDraft.appointment.paid && !reopenDraft.confirmPaidCorrection)}>{reopenBusy ? "Gravando…" : reopenDraft.annul ? "Confirmar anulação" : "Confirmar correção"}</button>
      </div>
    </form>
  </div>;
  const appointmentManagementActions = (appointment: AppointmentRecord) => {
    const locked = isAppointmentCareLocked(appointment.status);
    const lockedTitle = "Bloqueado: consulta em atendimento ou finalizada pelo médico";
    return appointmentOptions(appointment, <>
      {currentRole === "Master" && <button className="secondary" onClick={() => openMedicalRecords(appointment)}>Abrir prontuário</button>}
      {correctDoctorAction(appointment)}
      {correctReturnAction(appointment)}
      <button className="secondary" disabled={(locked && !canCorrectMistakenFinalization(appointment)) || scheduleChangeBusy} title={locked && !canCorrectMistakenFinalization(appointment) ? lockedTitle : "Editar consulta"} onClick={() => beginAppointmentEdit(appointment)}>Editar</button>
      <button className="secondary" disabled={!canCancelAppointment(appointment.status, currentRole) || scheduleChangeBusy || Boolean(appointmentTransitionBusyKey)} title="Desmarcar e manter no histórico" onClick={() => cancelAppointment(appointment)}>Cancelar</button>
      <button className="action appointment-delete" disabled={locked || scheduleChangeBusy} title={locked ? lockedTitle : "Excluir consulta"} onClick={() => void deleteAppointment(appointment)}>Excluir</button>
    </>);
  };
  const paymentStatus = (appointment: AppointmentRecord) => {
    const received = appointment.managedReceiptReceivedCents ?? 0;
    if (appointment.managedReceipt) return received > 0 && appointment.managedReceiptBalanceCents === 0 ? "Sim" : received > 0 ? "Parcial" : "Não";
    return appointment.externalReceipt || (appointment.paid && appointment.price > 0 && !isMonthlyBillingPlan(appointment.plan)) ? "Sim" : "Não";
  };
  const sharedReceiptKey = (appointment: AppointmentRecord) => {
    const status = normalizeAppointmentWorkflowStatus(appointment.status);
    const receivable = ["Aguardando Chegar", "Aguardando Atendimento", "Em atendimento", "Finalizada"].includes(status);
    if (isExternalConsultation(appointment)) {
      const own = fiscalDoctor && externalDoctorMatches(fiscalDoctor, responsibleDoctor(appointment), professionals);
      const fiscalHistoryAccess = appointment.managedReceipt && (isAdministrativeRole(currentRole) || currentRole === "Gerente");
      if (appointment.externalFiscalId && !appointment.externalReceipt && (own || fiscalHistoryAccess) && (receivable || appointment.managedReceipt)) return `external:${appointment.externalFiscalId}`;
      return "";
    }
    return appointment.price > 0 && !isMonthlyBillingPlan(appointment.plan) && (receivable || status === "Agendada" || appointment.managedReceipt) &&
      roleCanScheduleAppointments({ role: currentRole, active: true, clinicFunction: currentClinicFunction })
      ? `clinic:${medicalRecordStorageKey(appointment)}` : "";
  };
  const sharedReceiptLabel = (appointment: AppointmentRecord) => {
    const status = paymentStatus(appointment);
    return status === "Sim" ? "Consultar pagamentos" : status === "Parcial" ? "Complementar saldo" : "Registrar pagamento";
  };
  const agendaAppointmentActions = (appointment: AppointmentRecord) => {
    const normalizedStatus = normalizeAppointmentWorkflowStatus(appointment.status);
    const locked = isAppointmentCareLocked(appointment.status);
    const canMarkAbsent = ["Agendada", "Aguardando Chegar", "Aguardando Atendimento"].includes(normalizedStatus);
    const transitionBusy = Boolean(appointmentTransitionBusyKey);
    const currentTransitionBusy = appointmentTransitionBusyKey === appointmentKey(appointment);
    const mayManage = roleCanScheduleAppointments({ role: currentRole, active: true, clinicFunction: currentClinicFunction });
    const mayEdit = mayManage || Boolean(isExternalConsultation(appointment) && fiscalDoctor &&
      externalDoctorMatches(fiscalDoctor, responsibleDoctor(appointment), professionals));
    const receiptKey = sharedReceiptKey(appointment);
    return appointmentOptions(appointment, <>
      {currentRole === "Master" && <button className="secondary" onClick={() => openMedicalRecords(appointment)}>Abrir prontuário</button>}
      {correctDoctorAction(appointment)}
      {correctReturnAction(appointment)}
      {mayEdit && !locked && <button className="secondary" disabled={transitionBusy || scheduleChangeBusy} onClick={() => beginAppointmentReschedule(appointment)}>Remarcar consulta</button>}
      {receiptKey && <button className="secondary" onClick={() => {
        setAgendaDetailsKey(null);
        setCheckInReceiptKey(receiptKey);
      }}>{sharedReceiptLabel(appointment)}</button>}
      {mayEdit && (!locked || canCorrectMistakenFinalization(appointment)) && <button className="secondary" disabled={scheduleChangeBusy || transitionBusy} onClick={() => beginAppointmentEdit(appointment)}>Editar consulta</button>}
      {mayManage && canCancelAppointment(appointment.status, currentRole) && <button className="secondary" disabled={scheduleChangeBusy || transitionBusy} onClick={() => cancelAppointment(appointment)}>Cancelar</button>}
      {mayManage && canMarkAbsent && <button className="action appointment-absence" disabled={scheduleChangeBusy || transitionBusy} onClick={() => void markAppointmentNoShow(appointment)}>{currentTransitionBusy ? "Gravando…" : "Marcar falta"}</button>}
    </>);
  };
  const appointmentDeletionDialog = appointmentPendingDeletion && <div className="confirmation-backdrop" role="presentation" onMouseDown={() => !appointmentDeletionBusy && setAppointmentPendingDeletion(null)}>
    <section className="confirmation-dialog appointment-deletion-dialog" role="dialog" aria-modal="true" aria-labelledby="appointment-deletion-title" onMouseDown={event => event.stopPropagation()}>
      <span className="confirmation-icon" aria-hidden="true">!</span>
      <div><small>EXCLUSÃO DE CONSULTA</small><h2 id="appointment-deletion-title">Confirmar exclusão?</h2><p>A consulta de <b>{appointmentPendingDeletion.patient}</b>, marcada para <b>{formatDate(appointmentPendingDeletion.date)} às {appointmentPendingDeletion.time}</b>, será removida da agenda.</p><em>Consultas em atendimento ou finalizadas permanecem protegidas.</em></div>
      <div className="confirmation-actions"><button className="secondary" disabled={appointmentDeletionBusy} onClick={() => setAppointmentPendingDeletion(null)}>Voltar</button><button className="action appointment-delete-confirm" disabled={appointmentDeletionBusy} onClick={() => void confirmAppointmentDeletion()}>{appointmentDeletionBusy ? "Excluindo…" : "Sim, excluir consulta"}</button></div>
    </section>
  </div>;
  const appointmentCancellationDialog = appointmentPendingCancellation && <div className="confirmation-backdrop" role="presentation" onMouseDown={() => !scheduleChangeBusy && setAppointmentPendingCancellation(null)}>
    <section className="confirmation-dialog schedule-origin-dialog" role="dialog" aria-modal="true" aria-labelledby="appointment-cancellation-title" onMouseDown={event => event.stopPropagation()}>
      <span className="confirmation-icon" aria-hidden="true">×</span>
      <div><small>DESMARCAÇÃO DE CONSULTA</small><h2 id="appointment-cancellation-title">Quem solicitou a desmarcação?</h2><p>Paciente: <b>{appointmentPendingCancellation.patient}</b><br />Data: <b>{formatDate(appointmentPendingCancellation.date)} às {appointmentPendingCancellation.time}</b></p><em>A origem ficará gravada no histórico e nas estatísticas.</em></div>
      <div className="schedule-origin-options"><button className="secondary" disabled={scheduleChangeBusy} onClick={() => void confirmAppointmentCancellation("Paciente")}>A pedido do paciente</button><button className="secondary" disabled={scheduleChangeBusy} onClick={() => void confirmAppointmentCancellation("Clínica")}>A pedido da clínica</button></div>
      <div className="confirmation-actions"><button className="secondary" disabled={scheduleChangeBusy} onClick={() => setAppointmentPendingCancellation(null)}>Voltar</button></div>
    </section>
  </div>;
  const appointmentRescheduleDialog = pendingRescheduleSave && <div className="confirmation-backdrop" role="presentation" onMouseDown={() => !scheduleChangeBusy && setPendingRescheduleSave(null)}>
    <section className="confirmation-dialog schedule-origin-dialog" role="dialog" aria-modal="true" aria-labelledby="appointment-reschedule-title" onMouseDown={event => event.stopPropagation()}>
      <span className="confirmation-icon" aria-hidden="true">↻</span>
      <div><small>REMARCAÇÃO DE CONSULTA</small><h2 id="appointment-reschedule-title">Quem solicitou a remarcação?</h2><p>Paciente: <b>{pendingRescheduleSave.next.patient}</b><br />De <b>{formatDate(pendingRescheduleSave.previous.date)} às {pendingRescheduleSave.previous.time}</b> para <b>{formatDate(pendingRescheduleSave.next.date)} às {pendingRescheduleSave.next.time}</b>.</p><em>A alteração ficará gravada para fins estatísticos.</em></div>
      <div className="schedule-origin-options"><button className="secondary" disabled={scheduleChangeBusy} onClick={() => void confirmAppointmentReschedule("Paciente")}>Paciente</button><button className="secondary" disabled={scheduleChangeBusy} onClick={() => void confirmAppointmentReschedule("Clínica")}>Clínica</button></div>
      <div className="confirmation-actions"><button className="secondary" disabled={scheduleChangeBusy} onClick={() => setPendingRescheduleSave(null)}>Voltar</button></div>
      {appointmentSaveFeedback && <p className="appointment-save-feedback" role={appointmentSaveFeedback.phase === "error" ? "alert" : "status"}>{appointmentSaveFeedback.message}</p>}
    </section>
  </div>;
  const lateReturnDialog = lateReturnConfirmation && <div className="confirmation-backdrop" role="presentation">
    <form className="confirmation-dialog schedule-origin-dialog" role="dialog" aria-modal="true" aria-labelledby="late-return-title"
      onSubmit={event => {
        event.preventDefault();
        const justification = lateReturnConfirmation.justification.trim();
        if (!justification) return;
        setLateReturnConfirmation(null);
        void saveAppointment(justification);
      }}>
      <span className="confirmation-icon" aria-hidden="true">!</span>
      <div><h2 id="late-return-title">Confirma o retorno fora do prazo?</h2><p>O prazo terminou em {formatDate(lateReturnConfirmation.deadline)}. A justificativa ficará registrada na consulta e na auditoria.</p></div>
      <label className="late-return-justification">Justificativa obrigatória<textarea autoFocus required maxLength={1000} rows={3} value={lateReturnConfirmation.justification}
        onChange={event => setLateReturnConfirmation({ ...lateReturnConfirmation, justification: event.target.value })} /></label>
      <div className="confirmation-actions"><button type="button" className="secondary" onClick={() => setLateReturnConfirmation(null)}>Voltar</button><button type="submit" className="primary" disabled={!lateReturnConfirmation.justification.trim()}>Sim, confirmar retorno</button></div>
    </form>
  </div>;
  const appointmentWorkflowDialogs = <>{reopenDialog}{doctorCorrectionDialog}{returnCorrectionDialog}{appointmentDeletionDialog}{appointmentCancellationDialog}{appointmentRescheduleDialog}{lateReturnDialog}</>;
  const patientFields = <div className="patient-form-sections">
    <fieldset><legend>Dados pessoais</legend><p className="field-help required-fields-note"><span className="required-field-mark" aria-hidden="true">*</span> Campo obrigatório</p><div className="form-grid"><label>Nome completo <span className="required-field-mark" aria-hidden="true">*</span><input required aria-required="true" value={patientForm.name} onChange={e => setPatientForm({...patientForm,name:e.target.value})} placeholder="Nome do paciente" /></label><label>Data de nascimento<input type="date" value={patientForm.birthDate || ""} onChange={e => setPatientForm({...patientForm,birthDate:e.target.value})} /></label><label>Idade atual<input value={patientAgeLabel(patientForm.birthDate, currentLocalDateKey())} readOnly aria-readonly="true" /></label><label>Telefone/WhatsApp<input value={patientForm.phone} onBlur={() => setPatientForm(current => ({ ...current, phone: formatPatientPhone(current.phone || "") }))} onChange={e => setPatientForm({...patientForm,phone:e.target.value})} placeholder="(31) 99999-9999" /></label><label>E-mail<input type="email" value={patientForm.email || ""} onChange={e => setPatientForm({...patientForm,email:e.target.value})} placeholder="paciente@exemplo.com" /></label><label><input type="checkbox" checked={patientForm.marketingBirthdayContact === true} onChange={event => setPatientForm(current => ({ ...current, marketingBirthdayContact: event.target.checked }))} /> Paciente autorizou contato para felicitação de aniversário</label><label className="patient-campaign-consent"><input type="checkbox" checked={patientForm.marketingCampaignContact === true} onChange={event => setPatientForm(current => ({ ...current, marketingCampaignContact: event.target.checked }))} /> Paciente autorizou contato para campanhas de Marketing</label><label>CPF (opcional)<input value={patientForm.cpf} onBlur={() => setPatientForm(current => ({ ...current, cpf: formatPatientCpf(current.cpf || "") }))} onChange={e => setPatientForm({...patientForm,cpf:e.target.value})} placeholder="000.000.000-00" /></label><label>RG (opcional)<input value={patientForm.rg} onChange={e => setPatientForm({...patientForm,rg:e.target.value})} placeholder="MG-00.000.000" /></label><label>Passaporte (opcional)<input value={patientForm.passport} onChange={e => setPatientForm({...patientForm,passport:e.target.value.toUpperCase()})} placeholder="Número do passaporte" /></label><label>Nacionalidade<input value={patientForm.nationality} onChange={e => setPatientForm({...patientForm,nationality:e.target.value})} placeholder="Ex.: Brasileira" /></label><label>Como conheceu a clínica?<select value={patientForm.acquisitionSource || ""} onChange={e => setPatientForm({...patientForm,acquisitionSource:e.target.value})}><option value="">Não informado</option>{availableAcquisitionSources.length ? availableAcquisitionSources.map(source => <option key={source}>{source}</option>) : <option value="" disabled>Nenhuma origem ativa</option>}</select><small className="field-context">Lista administrada em Configurações › Como conheceu a clínica?</small></label><label>Conheceu a clínica por anúncio do Google?<select value={patientForm.googleAdOrigin} onChange={e => setPatientForm({...patientForm,googleAdOrigin:e.target.value as "Sim" | "Não"})}><option value="Não">Não</option><option value="Sim">Sim</option></select></label></div></fieldset>
    <fieldset><legend>Informações complementares</legend><div className="form-grid">
      <label>Sexo<select value={patientForm.sex || ""} onChange={event => setPatientForm(current => ({ ...current, sex: event.target.value }))}>
        <option value="">Não informado</option>
        {["Feminino", "Masculino", "Intersexo", "Prefere não informar"].map(value => <option key={value}>{value}</option>)}
      </select></label>
      <label>Estado civil<select value={patientForm.maritalStatus || ""} onChange={event => setPatientForm(current => ({ ...current, maritalStatus: event.target.value }))}>
        <option value="">Não informado</option>
        {["Solteiro(a)", "Casado(a)", "União estável", "Separado(a)", "Divorciado(a)", "Viúvo(a)"].map(value => <option key={value}>{value}</option>)}
      </select></label>
      <label>Convênio<select value={patientForm.preferredPlan || ""} onChange={event => setPatientForm(current => ({ ...current, preferredPlan: event.target.value }))}>
        <option value="">Não informado</option>
        {patientForm.preferredPlan && !activePlans.includes(patientForm.preferredPlan) && <option value={patientForm.preferredPlan}>{patientForm.preferredPlan} (inativo)</option>}
        {activePlans.map(value => <option key={value}>{value}</option>)}
      </select></label>
    </div></fieldset>
    <fieldset><legend>Endereço completo</legend><div className="form-grid"><label>CEP<input value={patientForm.zipCode} onChange={e => setPatientForm({...patientForm,zipCode:e.target.value})} placeholder="00000-000" /></label><label>Logradouro<input value={patientForm.street} onChange={e => setPatientForm({...patientForm,street:e.target.value})} placeholder="Rua, avenida, alameda..." /></label><label>Número<input value={patientForm.number} onChange={e => setPatientForm({...patientForm,number:e.target.value})} placeholder="Nº" /></label><label>Complemento<input value={patientForm.complement} onChange={e => setPatientForm({...patientForm,complement:e.target.value})} placeholder="Apto., bloco, casa..." /></label><label>Bairro<input value={patientForm.neighborhood} onChange={e => setPatientForm({...patientForm,neighborhood:e.target.value})} placeholder="Bairro" /></label><label>Cidade<input value={patientForm.city} onChange={e => setPatientForm({...patientForm,city:e.target.value})} placeholder="Cidade" /></label><label>UF<input maxLength={2} value={patientForm.state} onChange={e => setPatientForm({...patientForm,state:e.target.value.toUpperCase()})} placeholder="MG" /></label></div></fieldset>
    <fieldset><legend>Responsável pelo paciente</legend><p className="field-help">Preencha quando o paciente for menor de idade, incapaz ou estiver sob os cuidados de um responsável.</p><div className="form-grid"><label>Nome do responsável<input value={patientForm.guardianName} onChange={e => setPatientForm({...patientForm,guardianName:e.target.value})} placeholder="Nome completo" /></label><label>Parentesco ou vínculo<input value={patientForm.guardianRelationship} onChange={e => setPatientForm({...patientForm,guardianRelationship:e.target.value})} placeholder="Ex.: mãe, pai, tutor" /></label><label>Telefone/WhatsApp<input value={patientForm.guardianPhone} onBlur={() => setPatientForm(current => ({ ...current, guardianPhone: formatPatientPhone(current.guardianPhone || "") }))} onChange={e => setPatientForm({...patientForm,guardianPhone:e.target.value})} placeholder="(31) 99999-9999" /></label><label>CPF do responsável<input value={patientForm.guardianCpf} onBlur={() => setPatientForm(current => ({ ...current, guardianCpf: formatPatientCpf(current.guardianCpf || "") }))} onChange={e => setPatientForm({...patientForm,guardianCpf:e.target.value})} placeholder="000.000.000-00" /></label></div></fieldset>
  </div>;
  const patientEditor = showPatientForm && <div className="inline-patient"><h3>{editingPatientName ? "Editar paciente" : "Novo paciente"}</h3>{patientFields}<div className="form-actions"><button className="secondary" disabled={patientSaveBusy} onClick={closePatientForm}>Cancelar</button><button className="primary" disabled={patientSaveBusy} onClick={savePatient}>{patientSaveBusy ? "Salvando…" : editingPatientName ? "Salvar alterações" : "Salvar paciente"}</button></div></div>;
  const bookingPatientField = <label className="booking-patient-field">Paciente<div className="patient-search-box"><input value={bookingPatientSearch} onFocus={() => setBookingSearchFocused(true)} onBlur={() => window.setTimeout(() => setBookingSearchFocused(false), 150)} onChange={e => { setBookingPatientSearch(e.target.value); setBookingSearchFocused(true); if (e.target.value !== booking.patient) setBooking(current => ({...current,patient:"",patientId:undefined,isReturn:false})); }} placeholder="Busque por nome, CPF, RG, passaporte ou telefone" autoComplete="off" />{bookingSearchFocused && normalizedBookingPatientSearch && <div className="patient-suggestions">{matchingBookingPatients.length ? matchingBookingPatients.slice(0,6).map(patient => <button type="button" key={patientDirectoryKey(patient)} onMouseDown={() => selectBookingPatient(patient)}><b>{patient.name}</b><small>{patient.phone} • CPF: {patient.cpf}</small></button>) : <p>Nenhum paciente encontrado. Cadastre um novo paciente.</p>}</div>}</div>{booking.patient && <small className="selected-patient">✓ Paciente selecionado: {booking.patient}</small>}</label>;
  if (view === "Manual do Sistema") return <SystemManual
    onNavigate={destination => setView(destination)}
    canNavigate={destination => roleCanAccessView(destination, {
      role: currentRole,
      active: true,
      medicalRecordScope: activeMedicalRecordScope,
    })}
  />;
  if (view === "Consultas") {
    const scheduledConsultations = filtered.filter(appointment =>
      (currentRole !== "Profissional" || (isExternalConsultation(appointment) && fiscalDoctor &&
        externalDoctorMatches(fiscalDoctor, responsibleDoctor(appointment), professionals))) &&
      appointmentMatchesPatientSearch(appointment, scheduledConsultationSearch)
    );
    const schedulingStatistics = scheduleChangeStatistics([{ scheduleChanges: appointmentScheduleChanges }]);
    return <div className="consultation-page">
    {appointmentWorkflowDialogs}
    <section ref={appointmentFormRef} className="panel form-card test-flow">
      {originalAppointment && <h2>Editar consulta</h2>}
      {currentRole === "Profissional" && !externalPlan && <p className="workflow-rule">Ative Consultas Externas no cadastro de convênios para agendar.</p>}
      {originalAppointment?.lateReturnJustification && <p className="workflow-rule">Justificativa do retorno fora do prazo<strong>{originalAppointment.lateReturnJustification}</strong></p>}
      {dedicatedReturn && <div className="return-verification eligible"><div><h2>Agendar retorno gratuito</h2><p>O prazo normal vai de {selectedReturnWindow && formatDate(selectedReturnWindow.firstDate)} a {selectedReturnWindow && formatDate(selectedReturnWindow.lastDate)}. Após essa data, informe uma justificativa e confirme a exceção.</p></div><div className="form-actions">{returnFieldsLocked && <button type="button" className="secondary" onClick={() => setReturnDetailsEditable(true)}>Editar dados</button>}<button type="button" className="secondary" onClick={switchToNewConsultation}>Marcar nova consulta</button></div></div>}
      {isHomologation && <div className="test-banner"><b>Modo de homologação</b><span>Os dados deste ambiente são salvos no banco configurado para homologação.</span></div>}
      {selectedAgendaTimeUnavailable && <p role="alert" className="workflow-rule">O horário {booking.time} está indisponível. Selecione outro horário para confirmar.</p>}
      {pendingScheduleChange && <div className="schedule-duplicate-alert"><div><b>Consulta existente — realizar remarcação</b><span>{pendingScheduleChange.patient} já possui consulta de {specialtyFromDetail(pendingScheduleChange.detail)} em {formatDate(pendingScheduleChange.date)} às {pendingScheduleChange.time}. Abra essa consulta e altere a data e o horário, sem criar um novo agendamento.</span></div><div><button className="secondary" onClick={() => setPendingScheduleChange(null)}>Manter consulta</button><button className="primary" onClick={() => beginAppointmentEdit(pendingScheduleChange)}>Remarcar consulta</button></div></div>}
      <div className="workflow-rule"><b>Permissão do Atendente preservada</b><span>Administrador, Gerente e Usuário/Recepção podem criar consultas, avaliações, acompanhamentos e retornos. O status de outro atendimento do paciente não bloqueia uma nova marcação; conflitos de horário, bloqueios de agenda e a proteção de consultas já iniciadas ou finalizadas continuam ativos.</span></div>
      {booking.patient && !dedicatedReturn && <div className={pendingReturnConsultation ? "return-verification eligible" : "return-verification"}><b>{pendingReturnConsultation ? "Retorno disponível dentro do prazo" : "Nova consulta liberada"}</b><span>{pendingReturnConsultation ? `Consulta realizada em ${formatDate(pendingReturnConsultation.date)} com ${booking.professional}. O retorno pode ser agendado até ${formatDate(returnWindow(pendingReturnConsultation.date).lastDate)}. Nesse período, inclusive após falta ao retorno, somente será permitido remarcar como Retorno.` : "Não há retorno válido pendente. O prazo de 30 dias expirou ou o retorno já foi realizado; a nova consulta está liberada."}</span></div>}
      <div className="form-grid">
        {returnFieldsLocked ? <label>Paciente<input value={booking.patient} readOnly /></label> : bookingPatientField}
        <label>Convênio<select disabled={returnFieldsLocked || Boolean(originalBooking?.externalClassification) || (canClassifyBooking && externalBooking && !facilBooking && currentRole !== "Profissional")}
          value={selectedBookingPlan} onChange={event => {
            const plan = event.target.value;
            const assigned = (isExternalConsultationPlan(plan) || (isFacilConsultaPlan(plan) && currentRole === "Profissional")) && fiscalDoctor
              ? professionals.find(item => item.active && externalDoctorMatches(fiscalDoctor, item.name, professionals) &&
                  professionalServesSpecialty(item, booking.specialty))?.name || ""
              : booking.professional;
            setBooking({ ...booking, plan, externalClassification: false, professional: assigned, time: agendaBooking && assigned === booking.professional ? booking.time : "" });
          }}>
          {(dedicatedReturn || originalBooking || externalBooking) && !bookingPlans.includes(selectedBookingPlan) && <option>{selectedBookingPlan}</option>}
          {!bookingPlans.length && !originalBooking && !dedicatedReturn && <option value="">Nenhum convênio ativo</option>}
          {bookingPlans.map(plan => <option key={plan}>{plan}</option>)}
        </select><small className="field-context">Lista vinculada ao cadastro de convênios.</small></label>
        <label>Tipo de consulta<select disabled={returnFieldsLocked} value={booking.consultationType} onChange={e => { const consultationType=e.target.value; setBooking({...booking, consultationType, isReturn:consultationType === "Retorno", externalClassification: editingAppointmentKey || consultationType !== "Retorno" ? booking.externalClassification : false}); }}>{originalBooking && !activeConsultationTypes.includes(originalBooking.consultationType) && <option>{originalBooking.consultationType}</option>}{activeConsultationTypes.length ? activeConsultationTypes.filter(item => !aesthetics || item !== "Retorno").map(item => <option key={item} disabled={Boolean(returnBookingReference) && item === "Retorno"}>{item}</option>) : <option value="">Nenhum tipo ativo</option>}</select></label>
        <label>Modalidade<select disabled={returnFieldsLocked} value={booking.modality} onChange={e => setBooking({...booking, modality:e.target.value})}>{dedicatedReturn && !activeModalities.includes(booking.modality) && <option>{booking.modality}</option>}{originalBooking && !activeModalities.includes(originalBooking.modality) && <option>{originalBooking.modality}</option>}{activeModalities.length ? activeModalities.map(item => <option key={item}>{item}</option>) : <option value="">Nenhuma modalidade ativa</option>}</select></label>
        <label>Especialidade<select disabled={returnFieldsLocked} value={agendaSpecialtyPending ? "" : booking.specialty} onChange={e => { setSelectedAestheticService(""); const specialty = e.target.value as Specialty; if (agendaBooking) { setAgendaSpecialtyPending(false); setBooking(current => ({ ...current, specialty })); return; } const matchingProfessional = professionals.find(professional => professional.active && (currentRole !== "Profissional" || !externalBooking || (fiscalDoctor && externalDoctorMatches(fiscalDoctor, professional.name, professionals))) && professionalServesSpecialty(professional, specialty)); setBooking({...booking, specialty, professional: matchingProfessional?.name || "", externalClassification: editingAppointmentKey || matchingProfessional?.name === booking.professional ? booking.externalClassification : false, time:"", isReturn:false, consultationType:booking.consultationType === "Retorno" ? (activeConsultationTypes[0] || "") : booking.consultationType}); }} >{agendaSpecialtyPending && <option value="" disabled>Selecione a especialidade</option>}{dedicatedReturn && !activeSpecialties.includes(booking.specialty) && <option>{booking.specialty}</option>}{originalBooking && !activeSpecialties.includes(originalBooking.specialty) && <option>{originalBooking.specialty}</option>}{activeSpecialties.length ? (agendaBooking ? agendaBooking.specialties.filter(specialty => activeSpecialties.includes(specialty)) : activeSpecialties).map(specialty => <option key={specialty}>{specialty}</option>) : <option value="">Nenhuma especialidade ativa</option>}</select></label>
        {agendaBooking ? <label>Profissional<input value={booking.professional} readOnly /></label> : <label>Profissional<select value={booking.professional} disabled={returnFieldsLocked || (!availableBookingProfessionals.length && !originalBooking)} onChange={e => { setSelectedAestheticService(""); setBooking({...booking, professional:e.target.value, plan: externalBooking && !facilBooking && currentRole !== "Profissional" ? activePlans[0] || "" : booking.plan, externalClassification: editingAppointmentKey ? booking.externalClassification : false, time:"", isReturn:false, consultationType:booking.consultationType === "Retorno" ? (activeConsultationTypes[0] || "") : booking.consultationType}); }}>{dedicatedReturn && !availableBookingProfessionals.some(item => item.name === booking.professional) && <option>{booking.professional}</option>}{originalBooking && !availableBookingProfessionals.some(item => item.name === originalBooking.professional) && <option>{originalBooking.professional}</option>}{availableBookingProfessionals.length ? availableBookingProfessionals.map(professional => <option key={professional.id} value={professional.name}>{professional.name}</option>) : <option value="">Nenhum profissional ativo nesta especialidade</option>}</select><small className="field-context">Todos os profissionais ativos vinculados a esta especialidade.</small></label>}
        {showBookingClassification && <label className="booking-classification">Classificação da consulta<select value={externalBooking ? "external" : "clinic"} disabled={Boolean(editingAppointmentKey)} onChange={event => {
          if (facilBooking) {
            setBooking(current => ({ ...current, plan: selectedBookingPlan, externalClassification: event.target.value === "external" }));
            return;
          }
          const plan = event.target.value === "external" ? externalPlan : activePlans.find(item => normalizeLookupValue(item) === "particular") ?? activePlans[0];
          if (plan) setBooking(current => ({ ...current, plan, externalClassification: false }));
        }}><option value="clinic" disabled={!canScheduleBooking}>Clínica</option><option value="external" disabled={!canSelectExternal && !externalBooking}>Externa</option></select>
          {!canClassifyBooking ? <small role="status">Confira o conselho e o número do CRM no cadastro da médica para habilitar a classificação Externa.</small> : facilBooking ? <small>Convênio Fácil Consulta mantido. Externa: recebimento fiscal individual da médica, separado do caixa da clínica.</small> : !externalPlan && <small>Ative Consultas Externas em Configurações → Convênios.</small>}
        </label>}
        {aesthetics && <label>Serviço de Estética<select value={aestheticService ? aestheticServiceKey(aestheticService) : ""} disabled={Boolean(historicAesthetic?.aestheticService)} onChange={event => setSelectedAestheticService(event.target.value)}>
          <option value="">Selecione o serviço</option>
          {historicAesthetic?.aestheticService ? <option value={historicAesthetic.aestheticServiceId || historicAesthetic.aestheticService}>{historicAesthetic.aestheticService}</option> : availableAestheticServices.map(service => <option key={aestheticServiceKey(service)} value={aestheticServiceKey(service)}>{service.name} · {service.minutes} min</option>)}
        </select>{(!availableAestheticServices.length || (aestheticService && !Number.isFinite(bookingPricing.amount))) && !historicAesthetic?.aestheticService && <small>Confira vínculo, duração e valor em Configurações → Especialidades.</small>}</label>}
        <label>Data<input type="date" value={booking.date} min={selectedReturnWindow?.firstDate} onChange={e => setBooking({...booking, date:e.target.value, time:agendaBooking ? booking.time : ""})} /></label>
        <label>Horário da consulta<select value={booking.time} disabled={!booking.professional || !booking.date} onChange={e => setBooking({...booking, time:e.target.value})}>{dedicatedReturn && <option value="">Selecione o horário</option>}{consultationTimeOptions.map(option => <option key={option.time} value={option.time} disabled={!option.available}>{option.label}</option>)}</select><small className={availableConsultationTimeOptions.length ? "slot-rule" : "slot-rule slot-rule-unavailable"}>{availableConsultationTimeOptions.length ? `${availableConsultationTimeOptions.length} horário(s) disponível(is). Intervalos e períodos em que o profissional não atende permanecem visíveis e bloqueados.` : `A agenda de ${booking.professional} não possui horários livres nesta data.`}</small></label>
        <div className="booking-duration"><small>HORÁRIO CONFIGURADO</small><strong>{consultationIntervals[booking.specialty].startTime}–{consultationIntervals[booking.specialty].endTime}</strong><span>Intervalo de {bookingSchedule.intervalMinutes} minutos entre os inícios disponíveis.</span></div>
        {!aesthetics && !returnBookingReference && <label className="return-check"><input type="checkbox" disabled={!pendingReturnConsultation || !activeConsultationTypes.includes("Retorno")} checked={effectiveReturn} onChange={e => setBooking({...booking, isReturn:e.target.checked, externalClassification: editingAppointmentKey || !e.target.checked ? booking.externalClassification : false, consultationType:e.target.checked ? "Retorno" : (activeConsultationTypes.find(item => item !== "Retorno") || "")})} /><span>Retorno gratuito dentro de 30 dias<small>{!activeConsultationTypes.includes("Retorno") ? "O tipo Retorno está inativo nas configurações" : pendingReturnConsultation ? `Prazo contado da consulta realizada em ${formatDate(pendingReturnConsultation.date)}; a falta não encerra o prazo` : "Para solicitar uma exceção de prazo, selecione Retorno no tipo de consulta."}</small></span></label>}
        <div className="booking-quote-pair">
        {externalBooking ? <div className="booking-price"><small>CONSULTA EXTERNA</small><strong>Lançamento fiscal no Financeiro</strong><span>Confirme a forma de pagamento no check-in para lançar o recebimento fiscal.</span></div>
        : <div className="booking-price"><small>VALOR CALCULADO DA CONSULTA</small><strong>{booking.isReturn && !effectiveReturn ? "Data fora do prazo" : money(bookingPrice)}</strong><span>{booking.isReturn && !effectiveReturn ? "Selecione uma data em que o retorno esteja disponível." : lateReturnReference ? "Retorno fora do prazo. Exige autorização da gestão." : keepsInsurancePrice ? "Valor registrado nesta consulta, preservado sem reajuste automático." : bookingPricing.label}</span><em>{selectedBookingPlan} • {booking.consultationType} • {booking.modality}</em></div>}
        {!externalBooking && (!dedicatedReturn || effectiveReturn) && <div className="booking-transfer"><small>REPASSE PROFISSIONAL PREVISTO</small><strong>{money(bookingTransfer.amount)}</strong><span>{bookingTransfer.label}</span><em>Receita líquida estimada: {money(Math.max(0, bookingPrice - bookingTransfer.amount))}</em></div>}
        </div>
        {editingPriceRecord?.consultationDiscount && <div className="booking-price">
          <small>DESCONTO CONCEDIDO</small>
          <span>Valor vigente na marcação {money(editingPriceRecord.consultationDiscount.baseCents / 100)} · Desconto {money(editingPriceRecord.consultationDiscount.discountCents / 100)} · Valor final {money(editingPriceRecord.consultationDiscount.finalCents / 100)}</span>
          <span>{editingPriceRecord.consultationDiscount.reason} · {editingPriceRecord.consultationDiscount.grantedBy} · {new Date(editingPriceRecord.consultationDiscount.grantedAt).toLocaleString("pt-BR")}</span>
        </div>}
        {canOfferDiscount && <fieldset className="booking-discount">
          <legend>Desconto facultativo</legend>
          <label className="form-check"><input type="checkbox" checked={Boolean(activeDiscountDraft)} onChange={event => setBookingDiscountDraft(event.target.checked
            ? { patientKey: discountPatientKey, mode: "amount", value: "", reason: "" } : null)} /> Conceder desconto</label>
          {activeDiscountDraft && <div className="booking-discount-fields">
            <label>Forma do desconto<select value={activeDiscountDraft.mode} onChange={event => setBookingDiscountDraft({ ...activeDiscountDraft, mode: event.target.value as BookingDiscount["mode"], value: "" })}><option value="amount">Reais (R$)</option><option value="percent">Percentual (%)</option></select></label>
            <label>Desconto<input type="number" min="0.01" step="0.01" max={activeDiscountDraft.mode === "percent" ? 100 : bookingPricing.amount} value={activeDiscountDraft.value} onChange={event => setBookingDiscountDraft({ ...activeDiscountDraft, value: event.target.value })} /></label>
            <label>Motivo da concessão<input maxLength={500} value={activeDiscountDraft.reason} onChange={event => setBookingDiscountDraft({ ...activeDiscountDraft, reason: event.target.value })} /></label>
            <strong className="booking-discount-total">Valor final {money(bookingPrice)}</strong>
          </div>}
        </fieldset>}
      </div>
      <div className="form-actions">{editingAppointmentKey && <button className="secondary" disabled={appointmentSaving} onClick={() => { setAppointmentSaveFeedback(null); setEditingAppointmentKey(null); setPendingScheduleChange(null); setBooking(newBooking()); setBookingPatientSearch(""); }}>Cancelar alteração</button>}{!dedicatedReturn && <button className="secondary" disabled={appointmentSaving} onClick={() => openPatientRegistration(bookingPatientSearch)}>＋ Cadastrar novo paciente</button>}<button className="primary" disabled={appointmentSaving || scheduleChangeBusy || agendaSpecialtyPending || (aesthetics && !historicAesthetic && (!aestheticService || !Number.isFinite(bookingPricing.amount))) || !booking.professional || !booking.time || !availableConsultationTimeOptions.includes(booking.time) || (!bookingPlans.length && !originalBooking?.plan && !dedicatedReturn) || (booking.isReturn && !effectiveReturn)} onClick={() => void saveAppointment()}>{appointmentSaving ? "Gravando…" : editingAppointmentKey ? "Salvar alteração" : dedicatedReturn ? "Confirmar retorno" : "Confirmar agendamento"}</button></div>
      {appointmentSaveFeedback && !pendingRescheduleSave && <p className={`appointment-save-feedback appointment-save-${appointmentSaveFeedback.phase}`} role={appointmentSaveFeedback.phase === "error" ? "alert" : "status"}>{appointmentSaveFeedback.message}</p>}
      {patientEditor}
    </section>
    <section className="panel scheduled-consultations">
      <div className="panel-head"><div><h2>Consultas agendadas</h2><p>É possível editar, cancelar ou excluir enquanto a consulta não estiver em atendimento nem finalizada.</p></div></div>
      <div className="schedule-change-statistics" aria-label="Estatísticas de cancelamentos e remarcações">
        <article><small>CANCELAMENTOS</small><b>{schedulingStatistics.cancellationsByPatient}</b><span>Solicitados pelo Paciente</span></article>
        <article><small>CANCELAMENTOS</small><b>{schedulingStatistics.cancellationsByClinic}</b><span>Solicitados pela Clínica</span></article>
        <article><small>REMARCAÇÕES</small><b>{schedulingStatistics.reschedulesByPatient}</b><span>Solicitadas pelo Paciente</span></article>
        <article><small>REMARCAÇÕES</small><b>{schedulingStatistics.reschedulesByClinic}</b><span>Solicitadas pela Clínica</span></article>
      </div>
      <div className="scheduled-consultation-search">
        <label><span>⌕</span><input aria-label="Buscar paciente nas consultas agendadas" value={scheduledConsultationSearch} onChange={event => setScheduledConsultationSearch(event.target.value)} placeholder="Buscar paciente por nome, CPF ou telefone" /></label>
        {scheduledConsultationSearch && <button className="secondary" onClick={() => setScheduledConsultationSearch("")}>Limpar busca</button>}
      </div>
      <div className="history-filter-summary"><b>{scheduledConsultations.length}</b><span>consulta(s) encontrada(s)</span></div>
      {scheduledConsultations.length ? <AppointmentTable items={scheduledConsultations} actions={appointmentManagementActions} showDate /> : <div className="empty-state">Nenhuma consulta corresponde à busca informada.</div>}
    </section>
  </div>;
  }
  if (view === "Retornos") {
    const todayDate = currentLocalDateKey();
    const registeredNames = registeredProfessionalNames(professionals);
    const recallRecords = showPatientRecall ? patientsDueForRecall(patients, appointmentList, todayDate) : [];
    const eligibleRecords = !showPatientRecall && activeConsultationTypes.includes("Retorno")
      ? eligibleReturnReferences(appointmentList, todayDate) : [];
    const visits = showPatientRecall ? recallRecords.map(item => item.visit) : eligibleRecords.map(item => item.reference);
    const reportProfessional = (visit: AppointmentRecord) =>
      registeredProfessionalName(responsibleDoctor(visit), registeredNames) || responsibleDoctor(visit);
    const professionalOptions = uniqueNormalizedValues(visits.map(reportProfessional)).sort((a, b) => a.localeCompare(b, "pt-BR"));
    const specialtyOptions = uniqueNormalizedValues(visits.map(item => specialtyFromDetail(item.detail))).sort((a, b) => a.localeCompare(b, "pt-BR"));
    const selectedProfessional = professionalOptions.includes(returnProfessional) ? returnProfessional : "";
    const selectedSpecialty = specialtyOptions.includes(returnSpecialty) ? returnSpecialty : "";
    const search = showPatientRecall ? recallSearch : returnSearch;
    const setSearch = showPatientRecall ? setRecallSearch : setReturnSearch;
    const hasFilters = Boolean(search.trim() || selectedProfessional || selectedSpecialty);
    const matchesCare = (visit: AppointmentRecord) =>
      (!selectedProfessional || normalizeLookupValue(reportProfessional(visit)) === normalizeLookupValue(selectedProfessional)) &&
      (!selectedSpecialty || normalizeLookupValue(specialtyFromDetail(visit.detail)) === normalizeLookupValue(selectedSpecialty));
    const reportName = showPatientRecall ? "Chamamento após 60 dias" : "Retornos elegíveis";
    const downloadReport = async (headers: string[], rows: (string | number)[][], filtered: boolean) => {
      try {
        const { buildClinicWorkbook } = await import("./database-backup-xlsx");
        const bytes = buildClinicWorkbook([{ name: reportName, title: reportName, headers, rows }], {
          title: reportName, creator: currentUser, createdAt: new Date().toISOString(), description: "Relatório da clínica",
        });
        const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = `${showPatientRecall ? "chamamentos-60-dias" : "retornos-elegiveis"}-${filtered ? "filtrados" : "todos"}-${todayDate}.xlsx`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        flash("Não foi possível gerar a planilha do Excel.");
      }
    };
    const returnMode = <div className="history-tabs" aria-label="Listas de retorno">
      <button type="button" className={!showPatientRecall ? "active" : undefined} aria-pressed={!showPatientRecall} onClick={() => setShowPatientRecall(false)}>Retornos elegíveis</button>
      <button type="button" className={showPatientRecall ? "active" : undefined} aria-pressed={showPatientRecall} onClick={() => setShowPatientRecall(true)}>Chamamento após 60 dias</button>
    </div>;
    const filters = <div className="return-filter-grid">
      <label>Buscar paciente<input value={search} onChange={event => setSearch(event.target.value)} placeholder={showPatientRecall ? "Nome, CPF, telefone ou e-mail" : "Nome, CPF ou telefone"} /></label>
      <label>Profissional<select value={selectedProfessional} onChange={event => setReturnProfessional(event.target.value)}><option value="">Todos os profissionais</option>{professionalOptions.map(name => <option key={name}>{name}</option>)}</select></label>
      <label>Especialidade<select value={selectedSpecialty} onChange={event => setReturnSpecialty(event.target.value)}><option value="">Todas as especialidades</option>{specialtyOptions.map(name => <option key={name}>{name}</option>)}</select></label>
      {hasFilters && <button type="button" className="secondary" onClick={() => { setSearch(""); setReturnProfessional(""); setReturnSpecialty(""); }}>Limpar filtros</button>}
    </div>;
    const reportActions = (count: number, label: string, exportData: (filtered: boolean) => void, total: number) =>
      <div className="history-filter-summary return-report-summary">
        <b>{count}</b><span>{label}</span>
        <div className="return-report-actions">
          {hasFilters && <button type="button" className="secondary" disabled={!count} onClick={() => exportData(true)}>Baixar filtrados em Excel</button>}
          <button type="button" className="secondary" disabled={!total} onClick={() => exportData(false)}>Baixar todos em Excel</button>
        </div>
      </div>;
    if (showPatientRecall) {
      const matchingPatients = new Set(searchPatientDirectory(patients, recallSearch).map(patientDirectoryKey));
      const recall = recallRecords.filter(item => matchingPatients.has(item.key) && matchesCare(item.visit));
      const exportRecall = (filtered: boolean) => void downloadReport(
        ["Paciente", "Telefone", "E-mail", "Última consulta", "Horário", "Profissional", "Especialidade", "Dias sem consulta"],
        (filtered ? recall : recallRecords).map(({ patient, visit, days }) =>
          [patient.name, patient.phone || "", patient.email || "", formatDate(visit.date), visit.time, reportProfessional(visit), specialtyFromDetail(visit.detail), days]),
        filtered,
      );
      return <section className="panel module-panel returns-module">
        {returnMode}
        <div className="workflow-rule"><b>Chamamento para nova consulta</b><span>Pacientes cuja última consulta finalizada foi há mais de 60 dias e que estão sem consulta marcada para hoje ou para uma data futura.</span></div>
        {filters}
        {reportActions(recall.length, "paciente(s) para chamamento", exportRecall, recallRecords.length)}
        {recall.length ? <div className="table-wrap"><table>
          <thead><tr><th>Paciente</th><th>Telefone</th><th>E-mail</th><th>Última consulta</th><th>Dias sem consulta</th><th>Ações</th></tr></thead>
          <tbody>{recall.map(({ key, patient, visit, days }) => <tr key={key}>
            <td><b>{patient.name}</b></td>
            <td>{patient.phone || "Não informado"}</td>
            <td>{patient.email || "Não informado"}</td>
            <td>{formatDate(visit.date)}<br /><small>{visit.detail}</small></td>
            <td>{days}</td>
            <td><button type="button" className="action" onClick={() => openPatientBooking(patient)}>Agendar nova consulta</button></td>
          </tr>)}</tbody>
        </table></div> : <div className="empty-state">Nenhum paciente para chamamento corresponde à busca.</div>}
      </section>;
    }
    const normalizedReturnSearch = normalizeLookupValue(returnSearch);
    const returnRecords = eligibleRecords.map(candidate => ({
      ...candidate,
      patient: patients.find(record => candidate.reference.patientId ? record.id === candidate.reference.patientId : record.name === candidate.patientName),
    }));
    const returnCandidates = returnRecords.filter(candidate =>
      matchesCare(candidate.reference) && (!normalizedReturnSearch || [candidate.patientName, candidate.patient?.cpf || "", candidate.patient?.phone || ""]
        .some(value => normalizeLookupValue(value).includes(normalizedReturnSearch))));
    const exportReturns = (filtered: boolean) => void downloadReport(
      ["Paciente", "Telefone", "Consulta de origem", "Horário", "Profissional", "Especialidade", "Prazo do retorno"],
      (filtered ? returnCandidates : returnRecords).map(({ patientName, patient, reference, deadline }) =>
        [patientName, patient?.phone || "", formatDate(reference.date), reference.time, reportProfessional(reference), specialtyFromDetail(reference.detail), formatDate(deadline)]),
      filtered,
    );
    return <section className="panel module-panel returns-module">
      {returnMode}
      <div className="workflow-rule"><b>Somente retornos elegíveis</b><span>A lista mostra exclusivamente consultas finalizadas há até 30 dias, ainda sem retorno realizado, com o mesmo profissional e especialidade. Consultas vencidas e pacientes sem direito a retorno não aparecem aqui.</span></div>
      {filters}
      {reportActions(returnCandidates.length, "retorno(s) elegível(is)", exportReturns, returnRecords.length)}
      {returnCandidates.length ? <div className="return-eligibility-list">{returnCandidates.map(({ patientName, patient, reference, deadline }) => {
        return <article className="return-action-row" key={`${patientName}-${appointmentKey(reference)}`}>
          <div className="return-patient"><span>{patientName.split(" ").slice(0, 2).map(part => part[0]).join("").toUpperCase()}</span><div><b>{patientName}</b><small>{patient ? `${patient.phone} • CPF: ${patient.cpf}` : reference.detail}</small></div></div>
          <div><small>CONSULTA QUE GEROU O RETORNO</small><b>{formatDate(reference.date)} às {reference.time}</b><small>{reference.detail}</small></div>
          <div><small>PRAZO DO RETORNO</small><b>Elegível até {formatDate(deadline)}</b></div>
          <div className="return-row-actions"><Status tone="green">Retorno elegível</Status><button className="action" onClick={() => openReturnBooking(reference)}>Agendar retorno</button></div>
        </article>;
      })}</div> : <div className="empty-state">Nenhum retorno elegível corresponde aos filtros informados.</div>}
    </section>;
  }
  const refreshReceiptStatus = async () => {
    try {
      const response = await fetch("/api/clinic-state", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const result = await response.json() as { payload?: { appointments?: AppointmentRecord[] } };
      const managed = new Map((result.payload?.appointments || []).filter(item => item.managedReceipt)
        .map(item => [medicalRecordStorageKey(item), item]));
      setAppointmentList(current => current.map(item => {
        const receipt = managed.get(medicalRecordStorageKey(item));
        return receipt ? { ...item, managedReceipt: true, managedReceiptBalanceCents: receipt.managedReceiptBalanceCents,
          managedReceiptReceivedCents: receipt.managedReceiptReceivedCents, externalReceipt: receipt.externalReceipt,
          paid: receipt.paid, paidOn: receipt.paidOn, paymentMethod: receipt.paymentMethod } : item;
      }));
    } catch {
      flash("Atualize a consulta para conferir a situacao do recebimento.");
    }
  };
  const receiptsPanel = <ReceiptsPanel onChanged={() => void refreshReceiptStatus()} />;
  const activeRole = currentRole;
  if (view === "Financeiro" && (activeRole === "Usuário" || (activeRole === "Profissional" && !fiscalDoctor))) return <div className="empty-state">Seu perfil não possui acesso ao Financeiro.</div>;
  if (view === "Pendências de Pagamento" && activeRole === "Profissional") return <div className="empty-state">Seu perfil não possui acesso às pendências de pagamento.</div>;
  if (view === "Pendências de Pagamento") {
    const pendingPayments = appointmentList.filter(item => item.status === "Finalizada" && !isExternalConsultation(item) && item.price > 0 && !item.paid && !isMonthlyBillingPlan(item.plan));
    const pendingCareOrders = inventoryRequests.filter(careOrderMayBeClosed);
    const pendingValue = pendingPayments.reduce((total, item) => total + (item.managedReceiptBalanceCents ?? item.price * 100) / 100, 0);
    const pendingCareValue = pendingCareOrders.reduce((total, request) => total + careOrderTotal(request.careItems), 0);
    const addExternalCareItem = () => {
      if (!externalCareDraft.description.trim() || externalCareDraft.quantity <= 0 || externalCareDraft.unitPrice < 0) return flash("Informe a medicação ou procedimento, quantidade e valor.");
      setExternalCareItems(current => [...current, { id: `externo-${Date.now()}`, type: externalCareDraft.type, description: externalCareDraft.description.trim(), quantity: externalCareDraft.quantity, unitPrice: externalCareDraft.unitPrice }]);
      setExternalCareDraft(current => ({ ...current, description: "", quantity: 1, unitPrice: 0 }));
    };
    const submitExternalCareOrder = async () => {
      if (!externalCareDraft.patient || !externalCareItems.length) return flash("Selecione o paciente e inclua ao menos uma medicação ou procedimento.");
      if (!externalCareDraft.paymentMethod) return flash("Informe a forma de pagamento ou faturamento.");
      const id = `EXT-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
      const now = new Date();
      const monthly = isMonthlyBillingPlan(externalCareDraft.plan);
      const invoiceNumber = careOrderInvoiceNumber(id, now);
      const nextRequests: InventoryRequest[] = [{ id, sector: "Farmácia", requestedAt: now.toISOString(), requestedBy: currentUser, requestedByEmail: currentUserEmail, destination: "Setor de Enfermagem", purpose: "Execução de pedido médico apresentado na Recepção", items: [], status: "Aguardando Enfermagem", requestKind: "Medicação/Procedimento", origin: "Pedido médico externo", careItems: externalCareItems, patient: externalCareDraft.patient, plan: externalCareDraft.plan, paymentMethod: monthly ? `Fatura ${externalCareDraft.plan}` : externalCareDraft.paymentMethod, billingStatus: monthly ? "Faturado ao convênio" : "Pago na recepção", invoiceNumber, invoiceIssuedAt: now.toISOString(), invoiceIssuedBy: currentUser, authorizedByDoctor: "Pedido médico externo conferido pela Recepção" }, ...inventoryRequests];
      try {
        await persistClinicState({ inventoryRequests: nextRequests });
      } catch (error) {
        return flash(error instanceof Error ? error.message : "Não foi possível registrar o pedido externo.");
      }
      setInventoryRequests(nextRequests);
      setExternalCareItems([]);
      flash(`${invoiceNumber} emitida. Pedido pago/fechado e encaminhado à Enfermagem.`);
    };
    const closeCareOrder = async (request: InventoryRequest) => {
      const now = new Date();
      const monthly = isMonthlyBillingPlan(request.plan || "Particular");
      const invoiceNumber = careOrderInvoiceNumber(request.id, now);
      const nextRequests = inventoryRequests.map(item => item.id === request.id ? { ...item, billingStatus: monthly ? "Faturado ao convênio" as const : "Fechado" as const, paymentMethod: monthly ? `Fatura ${request.plan}` : item.paymentMethod || "Recebido na alta", invoiceNumber, invoiceIssuedAt: now.toISOString(), invoiceIssuedBy: currentUser } : item);
      const linkedAppointment = appointmentList.find(item => appointmentKey(item) === request.appointmentKey);
      const nextAppointments = linkedAppointment && !monthly && !linkedAppointment.managedReceipt
        ? appointmentList.map(item => appointmentKey(item) === request.appointmentKey ? { ...item, ...confirmConsultationReceipt(item) } : item)
        : appointmentList;
      try {
        await persistClinicState({ inventoryRequests: nextRequests, appointments: nextAppointments });
      } catch (error) {
        return flash(error instanceof Error ? error.message : "Não foi possível fechar a cobrança do atendimento.");
      }
      setInventoryRequests(nextRequests);
      setAppointmentList(nextAppointments);
      flash(`${invoiceNumber} emitida. ${monthly ? `Valores enviados ao faturamento de ${request.plan}.` : "Atendimento fechado e recebido pela Recepção."}`);
    };
    return <div className="financial-page">
      {receiptsPanel}
      <div className="metrics financial"><article><small>CONSULTAS PENDENTES</small><strong>{pendingPayments.length}</strong><p>Atendimentos finalizados sem baixa</p></article><article><small>ALTAS PARA FECHAMENTO</small><strong>{pendingCareOrders.length}</strong><p>{money(pendingCareValue)} em procedimentos/medicações</p></article><article><small>VALOR EM ABERTO</small><strong>{money(pendingValue + pendingCareValue)}</strong><p>Total aguardando recebimento ou fatura</p></article></div>
      <section className="panel module-panel reception-care-order"><div className="panel-head"><div><h2>Pedido médico externo</h2><p>A Recepção lança, recebe ou fatura o valor e encaminha o pedido à Enfermagem.</p></div><Status tone="blue">Recepção → Enfermagem</Status></div><div className="care-order-fields"><select value={externalCareDraft.patient} onChange={e => setExternalCareDraft(current => ({ ...current, patient: e.target.value }))}><option value="">Selecione o paciente *</option>{patients.map(patient => <option key={patient.name}>{patient.name}</option>)}</select><select value={externalCareDraft.plan} onChange={e => setExternalCareDraft(current => ({ ...current, plan: e.target.value, paymentMethod: isMonthlyBillingPlan(e.target.value) ? `Fatura ${e.target.value}` : current.paymentMethod }))}>{activePlans.map(plan => <option key={plan}>{plan}</option>)}</select><select value={externalCareDraft.type} onChange={e => setExternalCareDraft(current => ({ ...current, type: e.target.value as CareOrderItem["type"] }))}><option>Procedimento</option><option>Exame</option><option>Medicação</option></select><input value={externalCareDraft.description} onChange={e => setExternalCareDraft(current => ({ ...current, description: e.target.value }))} placeholder="Descrição do pedido *"/><input type="number" min="1" value={externalCareDraft.quantity} onChange={e => setExternalCareDraft(current => ({ ...current, quantity: Number(e.target.value) }))} aria-label="Quantidade"/><input type="number" min="0" step="0.01" value={externalCareDraft.unitPrice} onChange={e => setExternalCareDraft(current => ({ ...current, unitPrice: Number(e.target.value) }))} aria-label="Valor unitário"/><select value={isMonthlyBillingPlan(externalCareDraft.plan) ? `Fatura ${externalCareDraft.plan}` : externalCareDraft.paymentMethod} disabled={isMonthlyBillingPlan(externalCareDraft.plan)} onChange={e => setExternalCareDraft(current => ({ ...current, paymentMethod: e.target.value }))}>{paymentOptions.map(method => <option key={method}>{method}</option>)}</select><button className="secondary" onClick={addExternalCareItem}>＋ Incluir item</button></div>{externalCareItems.length > 0 && <div className="request-basket"><b>Itens do pedido externo</b>{externalCareItems.map(item => <span key={item.id}>{item.type} • {item.description} • {item.quantity} × {money(item.unitPrice)}<button onClick={() => setExternalCareItems(current => current.filter(candidate => candidate.id !== item.id))}>Remover</button></span>)}<strong>Total a receber/faturar: {money(careOrderTotal(externalCareItems))}</strong></div>}<div className="form-actions"><button className="primary" disabled={!externalCareItems.length} onClick={() => void submitExternalCareOrder()}>{isMonthlyBillingPlan(externalCareDraft.plan) ? "Faturar e encaminhar à Enfermagem" : "Receber e encaminhar à Enfermagem"}</button></div></section>
      <section className="panel module-panel"><div className="panel-head"><div><h2>Alta e fechamento de Procedimentos e Exames</h2><p>Após a Enfermagem registrar o uso, emita a nota com os valores da consulta e dos itens realizados.</p></div><Status tone={pendingCareOrders.length ? "amber" : "green"}>{pendingCareOrders.length ? `${pendingCareOrders.length} aguardando` : "Em dia"}</Status></div>{pendingCareOrders.length ? <div className="history-list care-billing-list">{pendingCareOrders.map(request => { const linkedAppointment = appointmentList.find(item => appointmentKey(item) === request.appointmentKey); const itemsTotal = careOrderTotal(request.careItems); const consultationDue = linkedAppointment && !linkedAppointment.paid && !linkedAppointment.managedReceipt ? linkedAppointment.price : 0; return <article key={request.id}><div><b>{request.patient} • {request.id}</b><small>{request.plan || "Particular"} • Procedimentos/exames/medicações: {money(itemsTotal)}{consultationDue ? ` • Consulta pendente: ${money(consultationDue)}` : ""}</small><small>Total da nota: {money(itemsTotal + consultationDue)} • Uso concluído por {request.completedBy}</small>{(request.careItems || []).map(item => <small key={item.id}>{item.type}: {item.description} • {item.quantity} × {money(item.unitPrice)}</small>)}</div><div className="request-actions"><button className="primary" onClick={() => void closeCareOrder(request)}>{isMonthlyBillingPlan(request.plan || "Particular") ? "Emitir nota e faturar convênio" : "Emitir nota e receber"}</button><Status tone="amber">Aguardando fechamento</Status></div></article>; })}</div> : <div className="empty-state">Não há altas aguardando fechamento.</div>}</section>
      <section className="panel module-panel"><div className="workflow-rule"><b>Controle de pendências</b><span>A Recepção pode registrar pagamentos individuais. Convênios configurados como faturamento mensal ficam concentrados no Financeiro.</span></div><div className="filters"><input placeholder="Buscar paciente pendente..." /><select><option>Todos os convênios</option>{activePlans.map(plan => <option key={plan}>{plan}</option>)}</select><select><option>Mais recentes</option><option>Mais antigas</option></select></div>{pendingPayments.length ? <AppointmentTable items={pendingPayments} actions={a => a.managedReceipt ? <span>Saldo {money((a.managedReceiptBalanceCents ?? 0) / 100)} em Recebimentos</span> : <div className="row-actions">{paymentMethodEditor(a)}<button className="action" disabled={Boolean(appointmentTransitionBusyKey)} onClick={async () => {
      try {
        await persistAppointmentTransition(a, confirmConsultationReceipt(a));
        flash(`Pagamento de ${a.patient} registrado. A consulta foi retirada das pendências.`);
      } catch (error) {
        flash(error instanceof Error ? error.message : "Não foi possível confirmar o pagamento.");
      }
    }}>Registrar pagamento</button></div>} /> : <div className="empty-state">Não há pagamentos pendentes.</div>}</section></div>;
  }
  if (view === "Financeiro") {
    const fiscalRevision = appointmentList.filter(item => isExternalConsultation(item))
      .map(item => `${item.externalFiscalId}:${item.managedReceiptReceivedCents ?? item.externalReceipt?.amountCents ?? 0}`).join("|");
    const fiscalPanel = <ExternalConsultationsReport key={fiscalRevision} />;
    if (currentRole === "Profissional") return <div className="financial-page"><FinanceTabs pages={[{ label: "Consultas externas", content: fiscalPanel }, { label: "Recebimentos", content: receiptsPanel }]} /></div>;
    const finalized = appointmentList.filter(item => item.status === "Finalizada" && !isExternalConsultation(item));
    const registry = medicalProductionRegistry(professionals);
    const linkedDoctor = (item: AppointmentRecord) => registry.resolve({
      name: responsibleDoctor(item), id: item.professionalId, corrected: Boolean(item.responsibleDoctor),
    });
    const receivedItems = finalized.filter(item => item.paid);
    const pendingItems = finalized.filter(item => item.price > 0 && !item.paid && !isMonthlyBillingPlan(item.plan));
    const receivedTotal = receivedItems.reduce((total, item) => total + item.price, 0);
    const pendingTotal = pendingItems.reduce((total, item) => total + (item.managedReceiptBalanceCents ?? item.price * 100) / 100, 0);
    const monthlyFinalized = finalized.filter(item => item.date.startsWith(financeMonth));
    const founderPayments: { danielle: number[]; juliana: number[] } = { danielle: [], juliana: [] };
    let undatedPayments = 0;
    for (const item of appointmentList) {
      if (isExternalConsultation(item) || !item.paid || !Number.isFinite(item.price) || item.price <= 0) continue;
      const professional = linkedDoctor(item);
      const founder = professional && (professionalNameMatches(professional, "Danielle Lima da Costa") ? "danielle"
        : professionalNameMatches(professional, "Juliana Coimbra de Mendonça") ? "juliana" : null);
      if (!founder) continue;
      if (!isFinanceDate(item.paidOn)) {
        if (item.date.startsWith(partnerMonth)) undatedPayments += 1;
        continue;
      }
      if (item.paidOn.startsWith(partnerMonth)) founderPayments[founder].push(Math.round(item.price * 100));
    }
    const monthlyInvoiceHistory = monthlyFinalized.filter(item => item.plan === invoicePlan);
    const monthlyInvoiceCareOrders = inventoryRequests.filter(item => item.requestKind === "Medicação/Procedimento" && item.plan === invoicePlan && item.requestedAt.slice(0, 7) === financeMonth && ["Faturado ao convênio", "Fechado"].includes(item.billingStatus || ""));
    const monthlyInvoiceTotal = monthlyInvoiceHistory.reduce((total, item) => total + item.price, 0) + monthlyInvoiceCareOrders.reduce((total, item) => total + careOrderTotal(item.careItems), 0);
    const transferForAppointment = (item: AppointmentRecord, professional: string, specialty: Specialty) =>
      item.transferRuleLabel && typeof item.transferAmount === "number"
        ? { amount: item.transferAmount, label: item.transferRuleLabel }
        : professionalTransfer(professional, specialty, item.price);
    const professionalTransfers = monthlyFinalized.reduce<Record<string, { professional: string; specialty: string; consultations: number; gross: number; ruleLabel: string; transfer: number }>>((summary, item) => {
      const specialty = specialtyFromDetail(item.detail) as Specialty;
      if (item.price === 0) return summary;
      const professional = linkedDoctor(item) || responsibleDoctor(item);
      const configuredTransfer = transferForAppointment(item, professional, specialty);
      const key = `${professional}-${specialty}`;
      const current = summary[key] || { professional, specialty, consultations: 0, gross: 0, ruleLabel: configuredTransfer.label, transfer: 0 };
      summary[key] = { ...current, consultations: current.consultations + 1, gross: current.gross + item.price, transfer: current.transfer + configuredTransfer.amount };
      return summary;
    }, {});
    const transferRows = Object.values(professionalTransfers);
    const paidToProfessionals = transferRows.reduce((total, item) => total + (professionalPayments[`${financeMonth}-${item.professional}-${item.specialty}`] || 0), 0);
    const medicalAppointments = finalized.map(item => ({ item, doctor: linkedDoctor(item) }));
    const productionSource: MedicalProductionPrintRow[] = medicalAppointments.flatMap(({ item, doctor }) => {
      if (!doctor) return [];
      const patient = (item.patientId ? patients.find(record => record.id === item.patientId) : undefined)
        ?? patients.find(record => normalizeLookupValue(record.name) === normalizeLookupValue(item.patient));
      const professional = doctor;
      const specialty = specialtyFromDetail(item.detail) as Specialty;
      return [{
        date: item.date,
        time: item.time,
        patient: item.patient,
        patientCpf: patient?.cpf,
        patientRecord: patient?.registrationNumber ? String(patient.registrationNumber) : undefined,
        professional,
        specialty,
        plan: item.plan,
        consultationType: item.consultationType,
        modality: item.modality,
        price: item.price,
        paid: item.paid,
        paymentMethod: item.paymentMethod,
        transferAmount: item.price === 0 ? 0 : transferForAppointment(item, professional, specialty).amount,
      }];
    });
    const productionFilters = {
      mode: productionPeriodMode,
      day: productionDay,
      month: productionMonth,
      year: productionYear,
      startDate: productionStartDate,
      endDate: productionEndDate,
      professional: productionProfessional,
      plan: productionPlan,
    };
    const productionRange = medicalProductionDateRange(productionFilters);
    const periodRows = filterMedicalProduction(productionSource, { ...productionFilters, professional: "", plan: "" });
    const doctorsInPeriod = new Set(periodRows.map(item => item.professional));
    const productionProfessionals = registry.professionals.filter(doctor => doctor.active || doctorsInPeriod.has(doctor.name)).map(doctor => doctor.name);
    const selectedProductionDoctor = productionProfessionals.includes(productionProfessional) ? productionProfessional : "";
    const productionRows = periodRows.filter(item =>
      (!selectedProductionDoctor || item.professional === selectedProductionDoctor) && (!productionPlan || item.plan === productionPlan));
    const productionSummary = summarizeMedicalProduction(productionRows);
    const unlinkedConsultations = medicalAppointments.filter(({ item, doctor }) =>
      !doctor && (!productionRange.startDate || item.date >= productionRange.startDate) &&
      (!productionRange.endDate || item.date <= productionRange.endDate)).length;
    const productionPlans = Array.from(new Set(productionSource.map(item => item.plan))).sort((left, right) => left.localeCompare(right, "pt-BR"));
    const productionPeriodLabel = productionRange.startDate === productionRange.endDate
      ? formatDate(productionRange.startDate)
      : `${formatDate(productionRange.startDate)} a ${formatDate(productionRange.endDate)}`;
    const exportMedicalProduction = () => {
      const csv = `\uFEFF${medicalProductionCsv(productionRows)}`;
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `relatorio-producao-medica-${productionRange.startDate}-${productionRange.endDate}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      flash(`Relatório médico exportado com ${productionRows.length} atendimento(s).`);
    };
    const printMedicalProduction = () => {
      if (printingMedicalProduction) return;
      flushSync(() => setPrintingMedicalProduction(true));
      document.body.classList.add("printing-medical-production");
      window.addEventListener("afterprint", () => {
        document.body.classList.remove("printing-medical-production");
        setPrintingMedicalProduction(false);
      }, { once: true });
      requestAnimationFrame(() => window.print());
    };
    const settlePending = async (appointment: AppointmentRecord) => {
      if (appointment.managedReceipt) return flash("Use Recebimentos para complementar o saldo desta consulta.");
      try {
        await persistAppointmentTransition(appointment, confirmConsultationReceipt(appointment));
        flash(`Pagamento de ${appointment.patient} registrado e pendência encerrada.`);
      } catch (error) {
        flash(error instanceof Error ? error.message : "Não foi possível registrar o pagamento.");
      }
    };
    return <div className="financial-page">
      {printingMedicalProduction && createPortal(
        <MedicalProductionPrint
          clinic={clinicDetails}
          rows={productionRows}
          professionals={new Map(registry.professionals.map(professional => [professional.name, professional]))}
          period={productionRange}
          issuedOn={formatDate(currentLocalDateKey())}
          money={money}
        />, document.body,
      )}
      <FinanceTabs pages={[
        { label: "Visão geral", content: <>
          <div className="metrics financial"><article><small>RECEBIDO PELA CLÍNICA</small><strong>{money(receivedTotal)}</strong><p>{receivedItems.length} consulta(s) quitada(s)</p></article><article><small>PENDÊNCIAS DE PAGAMENTO</small><strong>{money(pendingTotal)}</strong><p>{pendingItems.length} consulta(s) aguardando baixa</p></article><article><small>PAGO A PROFISSIONAIS NO MÊS</small><strong>{money(paidToProfessionals)}</strong><p>Controle da competência selecionada</p></article></div>
          <PartnerFinancePanel month={partnerMonth} onMonthChange={setPartnerMonth} payments={founderPayments} undatedPayments={undatedPayments} />
        </> },
        { label: "Recebimentos", content: receiptsPanel },
        ...(isAdministrativeRole(currentRole) || currentRole === "Gerente" ? [{ label: "Notas fiscais", content: <DailyInvoiceReport /> }] : []),
        { label: "Produção médica", content: <>
          <section className="panel module-panel medical-production-report">
            <div className="panel-head medical-production-heading"><div><h2>Relatório médico de produção</h2><p>Produção finalizada para conferência e gestão financeira por dia, mês, ano ou período.</p></div><div className="medical-production-actions"><button className="secondary" disabled={!productionRows.length} onClick={exportMedicalProduction}>Exportar CSV</button><button className="primary" disabled={!productionRows.length} onClick={printMedicalProduction}>Imprimir / salvar PDF</button></div></div>
            <div className="medical-production-filters">
              <div className="period-mode-tabs" role="group" aria-label="Período do relatório médico">{(["Dia", "Mês", "Ano", "Período"] as MedicalProductionPeriodMode[]).map(mode => <button key={mode} className={productionPeriodMode === mode ? "active" : ""} onClick={() => setProductionPeriodMode(mode)}>{mode}</button>)}</div>
              {productionPeriodMode === "Dia" && <label>Data<input type="date" value={productionDay} onChange={event => setProductionDay(event.target.value)} /></label>}
              {productionPeriodMode === "Mês" && <label>Mês<input type="month" value={productionMonth} onChange={event => setProductionMonth(event.target.value)} /></label>}
              {productionPeriodMode === "Ano" && <label>Ano<input type="number" min="2020" max="2100" value={productionYear} onChange={event => setProductionYear(event.target.value)} /></label>}
              {productionPeriodMode === "Período" && <><label>Data inicial<input type="date" value={productionStartDate} max={productionEndDate || undefined} onChange={event => setProductionStartDate(event.target.value)} /></label><label>Data final<input type="date" value={productionEndDate} min={productionStartDate || undefined} onChange={event => setProductionEndDate(event.target.value)} /></label></>}
              <label>Profissional<select value={selectedProductionDoctor} onChange={event => setProductionProfessional(event.target.value)}><option value="">Todos os profissionais</option>{productionProfessionals.map(professional => <option key={professional}>{professional}</option>)}</select></label>
              <label>Atendimento / Convênio<select value={productionPlan} onChange={event => setProductionPlan(event.target.value)}><option value="">Todos</option>{productionPlans.map(plan => <option key={plan}>{plan}</option>)}</select></label>
            </div>
            {unlinkedConsultations > 0 && <p className="empty-state" role="status">
              {unlinkedConsultations} atendimento(s) finalizado(s) no período estão sem vínculo com um médico cadastrado e não entram no relatório.
            </p>}
            <div className="medical-production-summary"><article><small>ATENDIMENTOS FINALIZADOS</small><strong>{productionSummary.consultations}</strong></article><article><small>PRODUÇÃO BRUTA</small><strong>{money(productionSummary.gross)}</strong></article><article><small>VALOR RECEBIDO</small><strong>{money(productionSummary.received)}</strong></article><article><small>VALOR PENDENTE</small><strong>{money(productionSummary.pending)}</strong></article></div>
            <div className="medical-production-sheet">
              <header><div><b>VIVACLIN SAÚDE</b><span>Rua Sete de Setembro, nº 863, CX1, Nacional — Contagem/MG</span></div><div><h2>RELATÓRIO MÉDICO DE PRODUÇÃO</h2><span>Período: {productionPeriodLabel}</span><span>Médico: {selectedProductionDoctor || "Todos os profissionais"}</span></div></header>
              {productionRows.length ? <div className="table-wrap"><table><thead><tr><th>DATA</th><th>HORA</th><th>MÉDICO / ESPECIALIDADE</th><th>REGISTRO</th><th>PACIENTE / CPF</th><th>ATENDIMENTO</th><th>CONVÊNIO</th><th>SITUAÇÃO</th><th>VALOR</th></tr></thead><tbody>{productionRows.map(row => <tr key={`${row.date}-${row.time}-${row.patient}-${row.professional}`}><td>{formatDate(row.date)}</td><td>{row.time}</td><td><b>{row.professional}</b><small>{row.specialty}</small></td><td>{row.patientRecord || "—"}</td><td><b>{row.patient}</b><small>CPF: {row.patientCpf || "Não informado"}</small></td><td>{row.consultationType}<small>{row.modality}</small></td><td>{row.plan === "Particular" ? "Particular" : row.plan}</td><td><Status tone={row.paid ? "green" : "amber"}>{row.paid ? "Pago" : "Pendente"}</Status><small>{row.paymentMethod || "Forma não informada"}</small></td><td><b>{money(row.price)}</b></td></tr>)}</tbody></table></div> : <div className="empty-state">Nenhum atendimento finalizado foi localizado no período e nos filtros selecionados.</div>}
              <footer><div><span>Atendimentos</span><b>{productionSummary.consultations}</b></div><div><span>Produção bruta</span><b>{money(productionSummary.gross)}</b></div><div><span>Recebido</span><b>{money(productionSummary.received)}</b></div><div><span>Pendente</span><b>{money(productionSummary.pending)}</b></div></footer>
            </div>
          </section>
        </> },
        { label: "Repasses", content: <>
          <section className="panel finance-card"><div className="panel-head"><div><h2>Controle mensal por profissional</h2><p>Registre quanto cada profissional recebeu em cada competência.</p></div><label className="month-filter">Competência<input type="month" value={financeMonth} onChange={e => setFinanceMonth(e.target.value)} /></label></div>{transferRows.length ? <div className="transfer-list professional-control">{transferRows.map(item => { const key = `${financeMonth}-${item.professional}-${item.specialty}`; const paid = professionalPayments[key] || 0; const suggested = item.transfer; return <article key={key}><div><b>{item.professional}</b><small>{item.specialty} • {item.consultations} consulta(s) finalizada(s)</small></div><div><small>PRODUÇÃO NO MÊS</small><b>{money(item.gross)}</b><small>{suggested ? `Repasse previsto: ${money(suggested)} • ${item.ruleLabel}` : "Repasse não configurado"}</small></div><div><small>RECEBIDO PELO PROFISSIONAL</small><strong>{money(paid)}</strong></div><div className="payment-register"><input type="number" min="0" step="0.01" value={professionalPaymentDrafts[key] ?? (suggested || "")} onChange={e => setProfessionalPaymentDrafts(current => ({...current,[key]:e.target.value}))} placeholder="Valor pago" /><button className="action" disabled={savingProfessionalPayment || !(isAdministrativeRole(currentRole) || currentRole === "Gerente")} onClick={async () => { const value = Number(professionalPaymentDrafts[key] ?? suggested); if (!Number.isFinite(value) || value <= 0 || value > 100000000 || Math.abs(value * 100 - Math.round(value * 100)) > 0.000001) return flash("Informe um valor válido para o repasse."); setSavingProfessionalPayment(true); try { await persistClinicState({ professionalPaymentRegistration: { key, value, previous: paid } }); setProfessionalPayments(current => ({...current,[key]:value})); flash(`Pagamento de ${money(value)} a ${item.professional} registrado na competência.`); } catch { flash("Não foi possível confirmar o repasse. Recarregue a página e confira o valor antes de tentar novamente."); } finally { setSavingProfessionalPayment(false); } }}>Registrar pagamento</button></div></article>; })}</div> : <div className="empty-state">Nenhuma consulta finalizada nesta competência.</div>}</section>
        </> },
        { label: "Pendências", content: <>
          <section className="panel finance-card"><div className="panel-head"><div><h2>Pendências de pagamento</h2><p>Consultas finalizadas sem pagamento confirmado no check-in.</p></div><Status tone={pendingItems.length ? "amber" : "green"}>{pendingItems.length ? `${pendingItems.length} pendente(s)` : "Em dia"}</Status></div>{pendingItems.length ? <AppointmentTable items={pendingItems} actions={a => <button className="action" disabled={Boolean(appointmentTransitionBusyKey)} onClick={() => void settlePending(a)}>Registrar pagamento</button>} /> : <div className="empty-state">Não há pagamentos pendentes.</div>}</section>
        </> },
        { label: "Convênios", content: <>
          <PlanInvoicePanel plans={monthlyBillingPlans} today={pricingDateInSaoPaulo()} onPaid={reflectInvoicePayment} />
        </> },
        { label: "Histórico de convênios", content: <>
          <section className="panel module-panel sindi-monthly-history"><div className="panel-head"><div><h2>Histórico mensal por convênio</h2><p>Consultas, medicações e procedimentos dos convênios com faturamento mensal ficam concentrados neste controle.</p></div><div className="invoice-history-filters"><label className="month-filter">Convênio<select value={invoicePlan} onChange={e => setInvoicePlan(e.target.value)}>{monthlyBillingPlans.map(plan => <option key={plan}>{plan}</option>)}</select></label><label className="month-filter">Competência<input type="month" value={financeMonth} onChange={e => setFinanceMonth(e.target.value)} /></label></div></div><div className="sindi-history-summary"><span><small>CONSULTAS REALIZADAS</small><b>{monthlyInvoiceHistory.length}</b></span><span><small>ITENS CLÍNICOS</small><b>{monthlyInvoiceCareOrders.reduce((total, request) => total + (request.careItems || []).length, 0)}</b></span><span><small>VALOR DA COMPETÊNCIA</small><strong>{money(monthlyInvoiceTotal)}</strong></span><Status tone={[...monthlyInvoiceHistory.map(item => item.paid), ...monthlyInvoiceCareOrders.map(item => item.billingStatus === "Fechado")].every(Boolean) && (monthlyInvoiceHistory.length + monthlyInvoiceCareOrders.length) > 0 ? "green" : "amber"}>{[...monthlyInvoiceHistory.map(item => item.paid), ...monthlyInvoiceCareOrders.map(item => item.billingStatus === "Fechado")].every(Boolean) && (monthlyInvoiceHistory.length + monthlyInvoiceCareOrders.length) > 0 ? "Itens com baixa registrada" : "Controle por fatura"}</Status></div>{monthlyInvoiceHistory.length ? <AppointmentTable items={monthlyInvoiceHistory} showDate actions={item => <Status tone={item.paid ? "green" : "amber"}>{item.paid ? "Baixa registrada" : "Aguardando fatura"}</Status>} /> : <div className="empty-state">Nenhuma consulta de {invoicePlan} realizada nesta competência.</div>}{monthlyInvoiceCareOrders.length > 0 && <div className="history-list care-billing-list">{monthlyInvoiceCareOrders.map(request => <article key={request.id}><div><b>{request.patient} • {request.id}</b><small>{(request.careItems || []).map(item => `${item.type}: ${item.description}`).join(" • ")}</small></div><div><b>{money(careOrderTotal(request.careItems))}</b><Status tone={request.billingStatus === "Fechado" ? "green" : "amber"}>{request.billingStatus}</Status></div></article>)}</div>}</section>
        </> },
        { label: "Consultas externas", content: fiscalPanel },
        { label: "Movimentações", content: <>
          <section className="panel module-panel"><div className="panel-head"><div><h2>Movimentações financeiras</h2><p>A forma de pagamento pode ser alterada a qualquer momento.</p></div><button className="secondary" onClick={() => flash("Relatório financeiro preparado com os dados atuais.")}>Exportar relatório</button></div><AppointmentTable items={finalized} actions={a => a.consultationType === "Retorno" && a.price === 0 ? <Status tone="green">Sem cobrança</Status> : <div className="row-actions">{paymentMethodEditor(a)}<Status tone={a.paid ? "green" : "amber"}>{a.paid ? "Pago" : isMonthlyBillingPlan(a.plan) ? "Aguardando fatura" : "Pendente"}</Status></div>} /></section>
        </> },
      ]} />
    </div>;
  }
  if (view === "Bloquear Agenda") {
    const activeScheduleBlocks = scheduleBlocks.filter(isActiveScheduleBlock);
    const blockReferenceDate = new Date(`${blockDraft.startDate}T12:00:00`);
    const blockWeekday = blockReferenceDate.toLocaleDateString("pt-BR", { weekday: "long" });
    const blockMonth = blockReferenceDate.toLocaleDateString("pt-BR", { month: "long" });
    const blockDay = blockReferenceDate.getDate();
    const blockWeekOfMonth = Math.ceil(blockDay / 7);
    const recurrenceOptions: Array<{ value: ScheduleRecurrence; label: string }> = [
      { value: "none", label: "Não se repete" },
      { value: "daily", label: "Todos os dias" },
      { value: "weekly", label: `Semanal: cada ${blockWeekday}` },
      { value: "monthly", label: `Mensal no(a) ${blockWeekOfMonth}º(ª) ${blockWeekday}` },
      { value: "yearly", label: `Anual em ${blockMonth} ${blockDay}` },
      { value: "weekdays", label: "Todos os dias da semana (segunda a sexta-feira)" },
      { value: "custom", label: "Personalizar…" },
    ];
    const weekdayChoices = [
      { value: 1, label: "S" }, { value: 2, label: "T" }, { value: 3, label: "Q" },
      { value: 4, label: "Q" }, { value: 5, label: "S" }, { value: 6, label: "S" }, { value: 0, label: "D" },
    ];
    const normalizedBlockDraft = {
      ...blockDraft,
      endDate: blockDraft.type === "Período" ? blockDraft.endDate : blockDraft.startDate,
      startTime: blockDraft.type === "Intervalo de horário" ? blockDraft.startTime : "",
      endTime: blockDraft.type === "Intervalo de horário" ? blockDraft.endTime : "",
      timeZone: blockDraft.timeZone || "America/Sao_Paulo",
      recurrence: blockDraft.type === "Período" ? "none" as const : blockDraft.recurrence ?? "none",
      recurrenceInterval: Math.max(1, blockDraft.recurrenceInterval ?? 1),
      recurrenceUnit: blockDraft.recurrenceUnit ?? "week",
      recurrenceWeekdays: blockDraft.recurrenceWeekdays ?? [],
      recurrenceEndDate: blockDraft.type === "Período" || blockDraft.recurrence === "none" ? "" : blockDraft.recurrenceEndDate ?? "",
    };
    const previewBlock: ScheduleBlock = {
      ...normalizedBlockDraft,
      id: -1,
      createdBy: currentUser,
      createdAt: "Prévia",
      status: "Bloqueada",
    };
    const previewProfessional = professionals.find(item => professionalNameMatches(item.name, normalizedBlockDraft.professional));
    const previewSpecialties = previewProfessional ? professionalSpecialties(previewProfessional).filter(specialty => activeSpecialties.includes(specialty)) : [];
    const previewSlots = Array.from(new Set(previewSpecialties.flatMap(specialty => consultationStartTimes(consultationIntervals[specialty])
      .filter(time => normalizedBlockDraft.startDate && scheduleBlockCovers(previewBlock, normalizedBlockDraft.professional, normalizedBlockDraft.startDate, time, consultationIntervals[specialty].intervalMinutes))))).sort();
    const impactedAppointments = appointmentList.filter(item => {
      const specialty = specialtyFromDetail(item.detail) as Specialty;
      return appointmentBlocksSchedule(item.status) && scheduleBlockCovers(
        previewBlock,
        professionalFromDetail(item.detail),
        item.date,
        item.time,
        item.consultationType === "Retorno" ? consultationIntervals[specialty]?.returnIntervalMinutes || 20 : consultationIntervals[specialty]?.intervalMinutes || 30,
      );
    });
    const displayedScheduleBlocks = scheduleBlocks.filter(block => blockHistoryFilter === "Todos" || isActiveScheduleBlock(block));
    const resetBlockDraft = () => setBlockDraft({ professional: "", type: "Dia inteiro", startDate: currentLocalDateKey(), endDate: currentLocalDateKey(), startTime: "", endTime: "", reason: "", timeZone: "America/Sao_Paulo", recurrence: "none", recurrenceInterval: 1, recurrenceUnit: "week", recurrenceWeekdays: [], recurrenceEndDate: "" });
    const saveScheduleBlock = async () => {
      if (!normalizedBlockDraft.professional || !normalizedBlockDraft.startDate || !normalizedBlockDraft.endDate || !normalizedBlockDraft.reason.trim()) return flash("Informe o profissional, o período e o motivo do bloqueio.");
      if (normalizedBlockDraft.endDate < normalizedBlockDraft.startDate) return flash("A data final não pode ser anterior à data inicial.");
      if (normalizedBlockDraft.type === "Intervalo de horário" && (!normalizedBlockDraft.startTime || !normalizedBlockDraft.endTime || normalizedBlockDraft.endTime <= normalizedBlockDraft.startTime)) return flash("Informe um intervalo de horário válido.");
      if (normalizedBlockDraft.recurrenceEndDate && normalizedBlockDraft.recurrenceEndDate < normalizedBlockDraft.startDate) return flash("A data final da repetição não pode ser anterior ao primeiro bloqueio.");
      if (normalizedBlockDraft.recurrence === "custom" && normalizedBlockDraft.recurrenceUnit === "week" && !normalizedBlockDraft.recurrenceWeekdays.length) return flash("Selecione pelo menos um dia da semana para a repetição personalizada.");
      const overlappingBlock = activeScheduleBlocks.find(block => scheduleBlocksOverlap(block, normalizedBlockDraft));
      if (overlappingBlock) return flash(`Já existe um bloqueio ativo sobreposto para ${overlappingBlock.professional}: ${overlappingBlock.reason}.`);
      const createdDate = new Date();
      const createdAt = createdDate.toLocaleString("pt-BR");
      const savedBlock: ScheduleBlock = { ...normalizedBlockDraft, id: createdDate.getTime(), reason: normalizedBlockDraft.reason.trim(), createdBy: currentUser, createdAt, status: "Bloqueada" };
      const nextBlocks = [savedBlock, ...scheduleBlocks];
      const nextAudits = { ...administrativeAudits, "Consultas e agenda": [{ title: "Agenda bloqueada", detail: `${savedBlock.professional} • ${formatDate(savedBlock.startDate)} a ${formatDate(savedBlock.endDate)}${savedBlock.type === "Intervalo de horário" ? ` • ${savedBlock.startTime} às ${savedBlock.endTime}` : ""} • ${describeScheduleBlockRecurrence(savedBlock)} • Fuso: ${savedBlock.timeZone} • Motivo: ${savedBlock.reason}`, user: currentUser, when: createdAt }, ...(administrativeAudits["Consultas e agenda"] || [])] };
      try {
        await persistClinicState({ appointments: appointmentList, patients, professionals, users, scheduleBlocks: nextBlocks, administrativeAudits: nextAudits });
      } catch (error) {
        return flash(error instanceof Error ? error.message : "Não foi possível gravar o bloqueio no banco.");
      }
      setScheduleBlocks(nextBlocks);
      setAdministrativeAudits(nextAudits);
      resetBlockDraft();
      flash("Bloqueio de agenda gravado no banco e incluído na auditoria.");
    };
    const clearUnblockDraft = () => {
      setUnblockDraftId(null);
      setUnblockScope("Bloqueio completo");
      setUnblockStartDate(currentLocalDateKey());
      setUnblockEndDate(currentLocalDateKey());
      setUnblockStartTime("08:00");
      setUnblockEndTime("08:30");
      setUnblockReason("");
    };
    const confirmUnblock = async (block: ScheduleBlock) => {
      const reason = unblockReason.trim();
      if (!reason) return flash("Informe obrigatoriamente o motivo do desbloqueio.");
      if (!isActiveScheduleBlock(block)) return flash("Esta agenda já está desbloqueada.");
      const unblockedAt = new Date().toLocaleString("pt-BR");
      const fullyUnblocking = unblockScope === "Bloqueio completo";
      let unlockRange: ScheduleUnlockRange | null = null;
      if (!fullyUnblocking) {
        const selectedEndDate = unblockScope === "Período" ? unblockEndDate : unblockStartDate;
        if (!unblockStartDate || !selectedEndDate) return flash("Informe a data que será desbloqueada.");
        if (selectedEndDate < unblockStartDate) return flash("A data final do desbloqueio não pode ser anterior à data inicial.");
        if (unblockScope === "Horário específico" && (!unblockStartTime || !unblockEndTime || unblockEndTime <= unblockStartTime)) return flash("Informe um intervalo de horário válido para o desbloqueio.");
        const candidateDates: string[] = [];
        for (let cursor = new Date(`${unblockStartDate}T12:00:00`), end = new Date(`${selectedEndDate}T12:00:00`); cursor <= end && candidateDates.length <= 1_100; cursor.setDate(cursor.getDate() + 1)) {
          candidateDates.push(cursor.toISOString().slice(0, 10));
        }
        if (!candidateDates.some(date => scheduleBlockOccursOn(block, date))) return flash("A data selecionada não pertence a este bloqueio ativo.");
        if (unblockScope === "Horário específico" && block.type === "Intervalo de horário" && (unblockStartTime < block.startTime || unblockEndTime > block.endTime)) return flash(`Escolha um horário dentro do bloqueio original, de ${block.startTime} às ${block.endTime}.`);
        unlockRange = {
          id: Date.now(),
          scope: unblockScope as ScheduleUnlockScope,
          startDate: unblockStartDate,
          endDate: selectedEndDate,
          startTime: unblockScope === "Horário específico" ? unblockStartTime : "",
          endTime: unblockScope === "Horário específico" ? unblockEndTime : "",
          reason,
          createdBy: currentUser,
          createdAt: unblockedAt,
        };
      }
      const nextBlocks = scheduleBlocks.map(item => {
        if (item.id !== block.id) return item;
        return fullyUnblocking
          ? markScheduleBlockAsUnblocked(item, currentUser, unblockedAt, reason)
          : addScheduleBlockUnlockRange(item, unlockRange as ScheduleUnlockRange);
      });
      const unlockDetail = unlockRange
        ? `${unblockScope}: ${describeScheduleUnlockRange(unlockRange)}`
        : `${formatDate(block.startDate)} a ${formatDate(block.endDate)}${block.type === "Intervalo de horário" ? ` • ${block.startTime} às ${block.endTime}` : ""}`;
      const nextAudits = { ...administrativeAudits, "Consultas e agenda": [{ title: fullyUnblocking ? "Agenda desbloqueada" : "Agenda desbloqueada parcialmente", detail: `${block.professional} • ${unlockDetail} • Bloqueio original: ${describeScheduleBlockRecurrence(block)} • Motivo do desbloqueio: ${reason}`, user: currentUser, when: unblockedAt }, ...(administrativeAudits["Consultas e agenda"] || [])] };
      try {
        await persistClinicState({ appointments: appointmentList, patients, professionals, users, scheduleBlocks: nextBlocks, administrativeAudits: nextAudits });
      } catch (error) {
        return flash(error instanceof Error ? error.message : "Não foi possível gravar o desbloqueio no banco.");
      }
      setScheduleBlocks(nextBlocks);
      setAdministrativeAudits(nextAudits);
      clearUnblockDraft();
      flash(fullyUnblocking ? "Agenda desbloqueada, gravada no banco e registrada na auditoria." : "Desbloqueio seletivo gravado no banco e registrado na auditoria.");
    };
    return <div className="schedule-block-page">
      <section className="panel schedule-block-builder">
        <div className="schedule-builder-head"><div><small>NOVO BLOQUEIO</small><h2>Defina quando a agenda ficará indisponível</h2><p>O bloqueio impede novas marcações, preserva consultas já agendadas e registra a ação na auditoria.</p></div><span className="schedule-builder-icon">⊘</span></div>
        <div className="schedule-builder-layout">
          <div className="schedule-block-form">
            <div className="form-grid">
              <label>Profissional<select value={blockDraft.professional} onChange={e => setBlockDraft({...blockDraft,professional:e.target.value})}><option value="">Selecione o profissional</option>{professionals.filter(item => item.active).map(item => <option key={item.id}>{item.name}</option>)}</select></label>
              <label>Tipo de bloqueio<select value={blockDraft.type} onChange={e => { const type = e.target.value as ScheduleBlock["type"]; setBlockDraft({...blockDraft,type,endDate:type === "Período" ? blockDraft.endDate : blockDraft.startDate,startTime:type === "Intervalo de horário" ? blockDraft.startTime || "08:00" : "",endTime:type === "Intervalo de horário" ? blockDraft.endTime || "12:00" : "",recurrence:type === "Período" ? "none" : blockDraft.recurrence}); }}><option>Dia inteiro</option><option>Intervalo de horário</option><option>Período</option></select></label>
              <label>{blockDraft.type === "Período" ? "Data inicial" : "Data do bloqueio"}<input type="date" value={blockDraft.startDate} max={blockDraft.type === "Período" ? blockDraft.endDate : undefined} onChange={e => setBlockDraft({...blockDraft,startDate:e.target.value,endDate:blockDraft.type === "Período" && blockDraft.endDate >= e.target.value ? blockDraft.endDate : e.target.value})} /></label>
              {blockDraft.type === "Período" && <label>Data final<input type="date" value={blockDraft.endDate} min={blockDraft.startDate} onChange={e => setBlockDraft({...blockDraft,endDate:e.target.value})} /></label>}
              <div className="block-time-options full">
                <label className="block-all-day"><input type="checkbox" checked={blockDraft.type !== "Intervalo de horário"} disabled={blockDraft.type === "Período"} onChange={event => setBlockDraft({...blockDraft,type:event.target.checked ? "Dia inteiro" : "Intervalo de horário",endDate:blockDraft.startDate,startTime:event.target.checked ? "" : blockDraft.startTime || "08:00",endTime:event.target.checked ? "" : blockDraft.endTime || "09:00"})} /><span>Dia inteiro</span></label>
                <label className="block-timezone">Fuso horário<select value={blockDraft.timeZone || "America/Sao_Paulo"} onChange={event => setBlockDraft({...blockDraft,timeZone:event.target.value})}><option value="America/Sao_Paulo">Brasília (GMT−3)</option><option value="America/Cuiaba">Cuiabá (GMT−4)</option><option value="America/Manaus">Manaus (GMT−4)</option><option value="America/Rio_Branco">Rio Branco (GMT−5)</option><option value="UTC">UTC</option></select></label>
              </div>
              {blockDraft.type === "Intervalo de horário" && <><label>Horário inicial<input type="time" value={blockDraft.startTime} onChange={e => setBlockDraft({...blockDraft,startTime:e.target.value})} /></label><label>Horário final<input type="time" value={blockDraft.endTime} onChange={e => setBlockDraft({...blockDraft,endTime:e.target.value})} /></label><div className="block-presets full"><span>Atalhos:</span><button className="secondary" onClick={() => setBlockDraft({...blockDraft,startTime:"08:00",endTime:"12:00"})}>Manhã</button><button className="secondary" onClick={() => setBlockDraft({...blockDraft,startTime:"13:00",endTime:"18:00"})}>Tarde</button><button className="secondary" onClick={() => setBlockDraft({...blockDraft,startTime:"12:00",endTime:"13:00"})}>Almoço</button></div></>}
              <label className="full">Repetição<select value={blockDraft.type === "Período" ? "none" : blockDraft.recurrence || "none"} disabled={blockDraft.type === "Período"} onChange={event => { const recurrence = event.target.value as ScheduleRecurrence; setBlockDraft({...blockDraft,recurrence,recurrenceInterval:1,recurrenceUnit:"week",recurrenceWeekdays:recurrence === "custom" ? [blockReferenceDate.getDay()] : [],recurrenceEndDate:""}); }}>{recurrenceOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select><small className="block-field-help">{blockDraft.type === "Período" ? "Períodos contínuos não utilizam repetição." : "As ocorrências futuras serão bloqueadas automaticamente."}</small></label>
              {blockDraft.recurrence === "custom" && blockDraft.type !== "Período" && <div className="custom-recurrence full">
                <label>Repetir a cada<input type="number" min="1" max="99" value={blockDraft.recurrenceInterval || 1} onChange={event => setBlockDraft({...blockDraft,recurrenceInterval:Math.max(1, Number(event.target.value) || 1)})} /></label>
                <label>Unidade<select value={blockDraft.recurrenceUnit || "week"} onChange={event => { const recurrenceUnit = event.target.value as ScheduleRecurrenceUnit; setBlockDraft({...blockDraft,recurrenceUnit,recurrenceWeekdays:recurrenceUnit === "week" && !blockDraft.recurrenceWeekdays?.length ? [blockReferenceDate.getDay()] : blockDraft.recurrenceWeekdays}); }}><option value="day">Dia(s)</option><option value="week">Semana(s)</option><option value="month">Mês(es)</option></select></label>
                {blockDraft.recurrenceUnit === "week" && <fieldset><legend>Repetir em</legend><div>{weekdayChoices.map(day => <button type="button" key={day.value} className={blockDraft.recurrenceWeekdays?.includes(day.value) ? "active" : ""} aria-pressed={blockDraft.recurrenceWeekdays?.includes(day.value)} onClick={() => setBlockDraft({...blockDraft,recurrenceWeekdays:blockDraft.recurrenceWeekdays?.includes(day.value) ? blockDraft.recurrenceWeekdays.filter(value => value !== day.value) : [...(blockDraft.recurrenceWeekdays || []),day.value]})}>{day.label}</button>)}</div></fieldset>}
              </div>}
              {blockDraft.recurrence && blockDraft.recurrence !== "none" && blockDraft.type !== "Período" && <label className="full recurrence-end-date">Termina em (opcional)<input type="date" min={blockDraft.startDate} value={blockDraft.recurrenceEndDate || ""} onChange={event => setBlockDraft({...blockDraft,recurrenceEndDate:event.target.value})} /><small className="block-field-help">Sem data final, o bloqueio continuará até ser desbloqueado manualmente.</small></label>}
              <label className="full">Motivo do bloqueio<textarea value={blockDraft.reason} onChange={e => setBlockDraft({...blockDraft,reason:e.target.value})} placeholder="Ex.: reunião, férias, compromisso externo ou indisponibilidade do consultório" /></label>
            </div>
            {impactedAppointments.length > 0 && <div className="block-impact-warning"><b>⚠ {impactedAppointments.length} consulta(s) já marcada(s) neste intervalo</b><span>Elas serão mantidas. Se necessário, faça a remarcação individual antes de confirmar o bloqueio.</span></div>}
            <div className="form-actions"><button className="secondary" onClick={resetBlockDraft}>Limpar</button><button className="primary" onClick={() => void saveScheduleBlock()}>⊘ Confirmar bloqueio</button></div>
          </div>
          <aside className="block-preview" aria-label="Prévia do bloqueio">
            <small>PRÉVIA NA AGENDA</small>
            <h3>{normalizedBlockDraft.professional || "Selecione um profissional"}</h3>
            <p>{normalizedBlockDraft.startDate ? formatDate(normalizedBlockDraft.startDate) : "Informe a data"}{normalizedBlockDraft.type === "Período" && normalizedBlockDraft.endDate !== normalizedBlockDraft.startDate ? ` a ${formatDate(normalizedBlockDraft.endDate)}` : ""}</p>
            <div className="block-preview-recurrence"><b>↻ {describeScheduleBlockRecurrence(previewBlock)}</b><span>◷ {normalizedBlockDraft.timeZone === "America/Sao_Paulo" ? "Brasília (GMT−3)" : normalizedBlockDraft.timeZone}</span>{normalizedBlockDraft.recurrenceEndDate && <span>Termina em {formatDate(normalizedBlockDraft.recurrenceEndDate)}</span>}</div>
            <div className="block-preview-slots">{previewSlots.length ? previewSlots.map(time => <span key={time}>🔒 {time}</span>) : <em>Os horários afetados aparecerão aqui.</em>}</div>
            <div className="block-preview-summary"><b>{previewSlots.length}</b><span>horário(s) configurado(s) afetado(s) no primeiro dia</span></div>
            {impactedAppointments.slice(0,3).map(item => <article key={appointmentKey(item)}><b>{item.time} • {item.patient}</b><small>{specialtyFromDetail(item.detail)}</small></article>)}
          </aside>
        </div>
      </section>
      <section className="panel module-panel">
        <div className="panel-head"><div><h2>Controle de agendas bloqueadas</h2><p>Histórico persistente de bloqueios e desbloqueios, com motivo e responsável.</p></div><div className="schedule-history-tools"><div><button className={blockHistoryFilter === "Ativos" ? "active" : ""} onClick={() => setBlockHistoryFilter("Ativos")}>Ativos</button><button className={blockHistoryFilter === "Todos" ? "active" : ""} onClick={() => setBlockHistoryFilter("Todos")}>Todos</button></div><Status tone={activeScheduleBlocks.length ? "amber" : "green"}>{activeScheduleBlocks.length} ativa(s)</Status></div></div>
        {displayedScheduleBlocks.length ? <div className="history-list schedule-block-history">{displayedScheduleBlocks.map(block => {
          const active = isActiveScheduleBlock(block);
          return <article key={block.id}>
            <div className="schedule-block-detail"><b>{block.professional} • {block.type}</b><small>{formatDate(block.startDate)}{block.type === "Período" ? ` a ${formatDate(block.endDate)}` : ""}{block.type === "Intervalo de horário" ? ` • ${block.startTime} às ${block.endTime}` : ""} • {block.timeZone === "America/Sao_Paulo" || !block.timeZone ? "Brasília (GMT−3)" : block.timeZone}</small><small className="schedule-recurrence-detail">↻ {describeScheduleBlockRecurrence(block)}{block.recurrenceEndDate ? ` • até ${formatDate(block.recurrenceEndDate)}` : ""}</small><small>Motivo: {block.reason} • Registrado por {block.createdBy} em {block.createdAt}</small>{block.unlockedRanges?.map(unlock => <small key={unlock.id} className="schedule-partial-unlock-detail">Desbloqueio de {unlock.scope.toLocaleLowerCase("pt-BR")}: {describeScheduleUnlockRange(unlock)} • {unlock.createdBy} em {unlock.createdAt} • Motivo: {unlock.reason}</small>)}{!active && <small className="schedule-unblocked-detail">Desbloqueada por {block.unblockedBy} em {block.unblockedAt} • Motivo: {block.unblockReason}</small>}</div>
            <div className="schedule-block-actions"><Status tone={active ? "amber" : "green"}>{active ? block.unlockedRanges?.length ? "Bloqueada com exceções" : "Bloqueada" : "Desbloqueada"}</Status>{active && <button className="secondary" onClick={() => openScheduleUnblock(block)}>Desbloquear período/horário</button>}</div>
            {active && unblockDraftId === block.id && <div className="schedule-unblock-form">
              <div className="schedule-unblock-heading"><b>Selecione exatamente o que será liberado</b><span>O bloqueio original será preservado nos demais dias e horários.</span></div>
              <label>Tipo de desbloqueio<select value={unblockScope} onChange={event => { const scope = event.target.value as ScheduleUnblockScope; setUnblockScope(scope); if (scope !== "Período") setUnblockEndDate(unblockStartDate); }} autoFocus><option>Bloqueio completo</option><option>Período</option><option>Dia específico</option><option>Horário específico</option></select></label>
              {unblockScope === "Período" && <><label>Data inicial<input type="date" value={unblockStartDate} max={unblockEndDate} onChange={event => { setUnblockStartDate(event.target.value); if (unblockEndDate < event.target.value) setUnblockEndDate(event.target.value); }} /></label><label>Data final<input type="date" value={unblockEndDate} min={unblockStartDate} onChange={event => setUnblockEndDate(event.target.value)} /></label></>}
              {(unblockScope === "Dia específico" || unblockScope === "Horário específico") && <label>Data a liberar<input type="date" value={unblockStartDate} onChange={event => { setUnblockStartDate(event.target.value); setUnblockEndDate(event.target.value); }} /></label>}
              {unblockScope === "Horário específico" && <><label>Horário inicial<input type="time" value={unblockStartTime} onChange={event => setUnblockStartTime(event.target.value)} /></label><label>Horário final<input type="time" value={unblockEndTime} onChange={event => setUnblockEndTime(event.target.value)} /></label></>}
              <label className="schedule-unblock-reason">Motivo do desbloqueio<input value={unblockReason} onChange={event => setUnblockReason(event.target.value)} placeholder="Informe por que a agenda será liberada" /></label>
              <div className="schedule-unblock-actions"><button className="secondary" onClick={clearUnblockDraft}>Cancelar</button><button className="primary" onClick={() => void confirmUnblock(block)}>{unblockScope === "Bloqueio completo" ? "Desbloquear tudo" : "Confirmar desbloqueio seletivo"}</button></div>
            </div>}
          </article>;
        })}</div> : <div className="empty-state">{blockHistoryFilter === "Ativos" ? "Nenhum bloqueio ativo no momento." : "Nenhum bloqueio de agenda registrado."}</div>}
      </section>
    </div>;
  }
  const finishAppointment = async (appointment: AppointmentRecord, actionTime: Date) => {
    if (appointmentTransitionInFlight.current) {
      flash("Aguarde a gravação do atendimento em andamento.");
      return;
    }
    const historical = mayFinalizeHistoricalConsultation(currentRole, appointment.date, appointment.status);
    if (!historical && !mayEditCurrentMedicalEvolution(appointment.status)) {
      return flash("A consulta precisa estar em atendimento para ser finalizada.");
    }
    const resolvedRecord = resolveMedicalRecordForFinalization(savedMedicalNotes, medicalNotes, appointment);
    if (!resolvedRecord.hasContent) {
      flash(`Não é possível marcar a consulta de ${appointment.patient} como atendida. Preencha a evolução e use Salvar e finalizar atendimento.`);
      return;
    }
    if (resolvedRecord.hasUnsavedChanges && currentRole !== "Master" && activeProfessional?.isDoctor && !professionalHasRegisteredCrm(activeProfessional)) {
      flash("Cadastre o número do CRM em Configurações > Cadastro de profissionais antes de salvar e finalizar o atendimento.");
      return;
    }
    const targetKey = appointmentKey(appointment);
    const storageKey = medicalRecordStorageKey(appointment);
    const nextAppointments = appointmentList.map(item => appointmentKey(item) === targetKey ? { ...item, status: "Finalizada", tone: "green" } : item);
    const timestamp = actionTime.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "medium" });
    const nextSavedMedicalNotes = resolvedRecord.hasUnsavedChanges
      ? writeMedicalRecordEntry(savedMedicalNotes, appointment, resolvedRecord.evolution)
      : savedMedicalNotes;
    const nextMedicalAudits = [{ id: actionTime.getTime(), consultationKey: storageKey, patient: appointment.patient, consultationDate: appointment.date, consultationTime: appointment.time, timestamp, changedBy: currentUser, userName: currentUser, professionalName: activeProfessional?.name || currentUser, specialty: activeProfessional?.specialty || specialtyFromDetail(appointment.detail), action: historical ? "Recomposição histórica e encerramento da consulta pelo Master" : "Alteração no prontuário salva na finalização do atendimento" }, ...medicalAudits];
    const finalizationPayload: Partial<ClinicStatePayload> = { attendanceFinalization: {
      mode: historical ? "finalize-historical" : undefined,
      key: storageKey, evolution: resolvedRecord.evolution,
      previousEvolution: readMedicalRecordEntry(savedMedicalNotes, appointment) || "",
      audit: nextMedicalAudits[0],
    } };
    appointmentTransitionInFlight.current = true;
    setAppointmentTransitionBusyKey(targetKey);
    try {
      await persistClinicState(finalizationPayload);
    } catch (error) {
      flash(error instanceof Error ? error.message : "Não foi possível finalizar o atendimento. Os dados permanecem disponíveis.");
      return;
    } finally {
      appointmentTransitionInFlight.current = false;
      setAppointmentTransitionBusyKey(current => current === targetKey ? null : current);
    }
    if (resolvedRecord.hasUnsavedChanges) {
      setSavedMedicalNotes(nextSavedMedicalNotes);
      setMedicalAudits(nextMedicalAudits);
      setMedicalNotes(current => ({ ...current, [storageKey]: resolvedRecord.evolution }));
    }
    setMedicalAudits(nextMedicalAudits);
    setAppointmentList(nextAppointments);
    if (historical) return flash("Consulta histórica finalizada e registrada na auditoria.");
    setView("Fila de Atendimento");
    flash(appointment.paid ? `Prontuário salvo e atendimento de ${appointment.patient} finalizado por ${currentUser}. Pagamento já confirmado.` : `Prontuário salvo e atendimento de ${appointment.patient} finalizado sem pagamento. A consulta foi registrada como pendente no Financeiro.`);
  };
  if (view === "Prontuários") {
    if (!mayAccessMedicalRecords) return <div className="empty-state">Médicos e psicólogos possuem acesso clínico integral. Profissionais cadastrados como Não Médico não acessam prontuários; a Esteticista visualiza exclusivamente os registros clínicos criados em seus próprios atendimentos.</div>;
    const accessibleRecordAppointments = appointmentList.filter(appointment =>
      professionalCanAccessMedicalRecord(activeProfessional, professionalFromDetail(appointment.detail), currentRole)
    );
    const normalizedMedicalSearch = medicalRecordSearch.trim().toLocaleLowerCase();
    const recordAppointments = accessibleRecordAppointments.filter(appointment => {
      const patient = patients.find(item => item.name === appointment.patient);
      return !normalizedMedicalSearch || [appointment.patient, patient?.cpf || "", patient?.phone || "", appointment.detail].some(value => value.toLocaleLowerCase().includes(normalizedMedicalSearch));
    }).sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
    const selectedAppointment = accessibleRecordAppointments.find(appointment => medicalRecordStorageKey(appointment) === selectedMedicalAppointmentKey)
      ?? accessibleRecordAppointments.find(appointment => appointmentKey(appointment) === selectedMedicalAppointmentKey);
    const selectedPatient = selectedAppointment ? patients.find(patient =>
      selectedAppointment.patientId && patient.id
        ? patient.id === selectedAppointment.patientId
        : normalizeLookupValue(patient.name) === normalizeLookupValue(selectedAppointment.patient)
    ) : undefined;
    const isMaster = currentRole === "Master";
    const administratorDoctorEditor = { role: currentRole, isDoctor: activeProfessional?.isDoctor === true };
    const activeProfessionalMayEvolve = isMaster || activeProfessional?.isDoctor !== true || professionalHasRegisteredCrm(activeProfessional);
    const crmRequiredMessage = "Cadastre o número do CRM em Configurações > Cadastro de profissionais antes de registrar ou alterar uma evolução.";
    const requireRegisteredCrmForEvolution = () => {
      if (activeProfessionalMayEvolve) return true;
      flash(crmRequiredMessage);
      return false;
    };
    const canEditStoredMedicalEvolutions = isMaster || (currentRole === "Administrador" && activeProfessional?.isDoctor === true && activeProfessionalMayEvolve);
    const activeDoctorOwnsAppointmentEvolution = (appointment: AppointmentRecord) => isMaster || Boolean(
      activeProfessional && professionalNameMatches(professionalFromDetail(appointment.detail), activeProfessional.name)
    );
    const saveMedicalRecord = async (appointment: AppointmentRecord, actionTime: Date) => {
      if (!requireRegisteredCrmForEvolution()) return;
      const key = medicalRecordStorageKey(appointment);
      if (!activeDoctorOwnsAppointmentEvolution(appointment)) return flash("Esta evolução pertence a outro médico e está disponível somente para leitura.");
      if (!mayEditMedicalEvolution(appointment.status, administratorDoctorEditor)) return flash("A evolução atual só pode ser editada durante o atendimento ou pelo médico responsável com perfil Administrador. Registre a informação como nova evolução.");
      const savedNotes = readMedicalRecordEntry(savedMedicalNotes, appointment) || "";
      const currentNotes = normalizeMedicalRecordValue(medicalNotes[key] ?? savedNotes);
      if (!medicalRecordHasContent(currentNotes)) return flash("Preencha a evolução clínica antes de salvar o prontuário.");
      if (currentNotes === normalizeMedicalRecordValue(savedNotes)) return flash("Nenhuma alteração foi identificada no prontuário desta consulta.");
      const actorProfessional = activeProfessional;
      const timestamp = actionTime.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "medium" });
      const nextSavedMedicalNotes = writeMedicalRecordEntry(savedMedicalNotes, appointment, currentNotes);
      const nextMedicalAudits = [{ id: actionTime.getTime(), consultationKey: key, patient: appointment.patient, consultationDate: appointment.date, consultationTime: appointment.time, timestamp, changedBy: currentUser, userName: currentUser, professionalName: actorProfessional?.name || currentUser, specialty: actorProfessional?.specialty || specialtyFromDetail(appointment.detail), action: isMaster ? "Alteração no prontuário pelo perfil Master" : mayEditCurrentMedicalEvolution(appointment.status) ? "Alteração no prontuário da consulta" : "Alteração no prontuário por médico Administrador fora do atendimento" }, ...medicalAudits];
      try {
        await persistClinicState({ attendanceFinalization: { mode: "save-evolution", key, evolution: currentNotes, previousEvolution: savedNotes, audit: nextMedicalAudits[0] } });
      } catch (error) {
        return flash(error instanceof Error ? error.message : "Não foi possível gravar o prontuário no banco.");
      }
      setSavedMedicalNotes(nextSavedMedicalNotes);
      setMedicalAudits(nextMedicalAudits);
      flash(`Evolução de ${appointment.patient} salva e gravada no banco.`);
    };
    const saveNewMedicalEvolution = async (appointment: AppointmentRecord, actionTime: Date) => {
      if (!requireRegisteredCrmForEvolution()) return;
      const draftKey = appointmentKey(appointment);
      const key = medicalRecordStorageKey(appointment);
      const evolution = normalizeMedicalRecordValue(newMedicalEvolutionDrafts[draftKey] || "");
      if (!medicalRecordHasContent(evolution)) return flash("Preencha a nova evolução antes de salvar.");
      const actorProfessional = activeProfessional;
      const timestamp = actionTime.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "medium" });
      const professionalName = actorProfessional?.name || currentUser;
      const council = actorProfessional?.council.trim() || "Sem conselho";
      const registration = actorProfessional?.registration.trim() || "não informado";
      const specialty = actorProfessional?.specialty || specialtyFromDetail(appointment.detail);
      const nextMedicalEvolutions = writeMedicalRecordEntry(medicalEvolutions, appointment, [...(readMedicalRecordEntry(medicalEvolutions, appointment) || []), { text: evolution, timestamp, professionalName, council, registration, specialty }]);
      const nextMedicalAudits = [{ id: actionTime.getTime(), consultationKey: key, patient: appointment.patient, consultationDate: appointment.date, consultationTime: appointment.time, timestamp, changedBy: currentUser, userName: currentUser, professionalName, specialty, action: "Nova evolução registrada no prontuário" }, ...medicalAudits];
      try {
        await persistClinicState({ medicalEvolutions: nextMedicalEvolutions, medicalAudits: nextMedicalAudits });
      } catch (error) {
        return flash(error instanceof Error ? error.message : "Não foi possível gravar a nova evolução no banco.");
      }
      setMedicalEvolutions(nextMedicalEvolutions);
      setNewMedicalEvolutionDrafts(current => ({ ...current, [draftKey]: "" }));
      setMedicalAudits(nextMedicalAudits);
      flash(`Nova evolução de ${appointment.patient} salva no banco sem alterar o registro anterior.`);
    };
    const saveExistingMedicalEvolution = async (appointment: AppointmentRecord, originalIndex: number, actionTime: Date) => {
      if (!requireRegisteredCrmForEvolution()) return;
      if (!canEditStoredMedicalEvolutions) return flash("Somente o médico com perfil Administrador pode alterar uma evolução complementar já registrada.");
      const appointmentEvolutions = readMedicalRecordEntry(medicalEvolutions, appointment) || [];
      const savedEvolution = appointmentEvolutions[originalIndex];
      if (!savedEvolution) return flash("Esta evolução não foi localizada. Atualize o prontuário e tente novamente.");
      if (!isMaster && (!activeProfessional || !professionalNameMatches(savedEvolution.professionalName, activeProfessional.name))) return flash("Esta evolução foi registrada por outro médico e está disponível somente para leitura.");
      const draftKey = medicalEvolutionPrintItemId(appointmentKey(appointment), originalIndex);
      const editedText = normalizeMedicalRecordValue(existingMedicalEvolutionDrafts[draftKey] ?? savedEvolution.text);
      if (!medicalRecordHasContent(editedText)) return flash("A evolução complementar não pode ficar vazia.");
      if (editedText === normalizeMedicalRecordValue(savedEvolution.text)) return flash("Nenhuma alteração foi identificada nesta evolução.");
      const timestamp = actionTime.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "medium" });
      const nextAppointmentEvolutions = appointmentEvolutions.map((evolution, index) => index === originalIndex ? {
        ...evolution,
        text: editedText,
        lastEditedAt: timestamp,
        lastEditedBy: currentUser,
        lastEditedProfessionalName: activeProfessional?.name || currentUser,
      } : evolution);
      const nextMedicalEvolutions = writeMedicalRecordEntry(medicalEvolutions, appointment, nextAppointmentEvolutions);
      const nextMedicalAudits = [{ id: actionTime.getTime(), consultationKey: medicalRecordStorageKey(appointment), patient: appointment.patient, consultationDate: appointment.date, consultationTime: appointment.time, timestamp, changedBy: currentUser, userName: currentUser, professionalName: activeProfessional?.name || currentUser, specialty: activeProfessional?.specialty || savedEvolution.specialty || specialtyFromDetail(appointment.detail), action: `Alteração na evolução complementar E${originalIndex + 1} por ${isMaster ? "Master" : "médico Administrador"}` }, ...medicalAudits];
      try {
        await persistClinicState({ medicalEvolutions: nextMedicalEvolutions, medicalAudits: nextMedicalAudits });
      } catch (error) {
        return flash(error instanceof Error ? error.message : "Não foi possível gravar a alteração da evolução no banco.");
      }
      setMedicalEvolutions(nextMedicalEvolutions);
      setMedicalAudits(nextMedicalAudits);
      setExistingMedicalEvolutionDrafts(current => {
        const next = { ...current };
        delete next[draftKey];
        return next;
      });
      flash(`Evolução complementar de ${appointment.patient} alterada e registrada na auditoria.`);
    };
    if (selectedAppointment && selectedPatient) {
      const key = appointmentKey(selectedAppointment);
      const selectedPrescriptionRecords = readMedicalRecordEntry(medicalPrescriptions, selectedAppointment) || [];
      const patientPrescriptionHistory = prescriptionsForPatient(medicalPrescriptions, selectedPatient);
      const selectedPatientAddress = prescriptionPatientAddress(selectedPatient);
      const canCreatePrescription = Boolean(
        activeProfessional?.isDoctor &&
        professionalHasRegisteredCrm(activeProfessional)
      );
      const activePrescriptionSpecialtyKey = activeProfessional ? prescriptionSpecialtyOwnerKey(activeProfessional) : "";
      const activePrescriptionSpecialties = activePrescriptionSpecialtyKey
        ? prescriptionSpecialties[activePrescriptionSpecialtyKey] || []
        : [];
      const registerPrescriptionSpecialty = async (specialty: string) => {
        if (!activePrescriptionSpecialtyKey) {
          flash("O médico precisa estar identificado com CRM para cadastrar especialidades do receituário.");
          return false;
        }
        const normalized = specialty.replace(/\s+/g, " ").trim().slice(0, 160);
        if (!normalized) return false;
        if (activePrescriptionSpecialties.some(item => normalizedSpecialty(item) === normalizedSpecialty(normalized))) {
          flash("Essa especialidade já está cadastrada para este médico.");
          return true;
        }
        const nextList = [...activePrescriptionSpecialties, normalized].sort((left, right) => left.localeCompare(right, "pt-BR"));
        const nextCatalog = { ...prescriptionSpecialties, [activePrescriptionSpecialtyKey]: nextList };
        try {
          await persistClinicState({ prescriptionSpecialties: { [activePrescriptionSpecialtyKey]: nextList } });
          setPrescriptionSpecialties(nextCatalog);
          flash("Especialidade cadastrada no módulo de Prescrição e disponível para reutilização.");
          return true;
        } catch (error) {
          flash(error instanceof Error ? error.message : "Não foi possível cadastrar a especialidade do receituário.");
          return false;
        }
      };
      const removePrescriptionSpecialty = async (specialty: string) => {
        if (!activePrescriptionSpecialtyKey) return false;
        const nextList = activePrescriptionSpecialties.filter(item => item !== specialty);
        const nextCatalog = { ...prescriptionSpecialties, [activePrescriptionSpecialtyKey]: nextList };
        try {
          await persistClinicState({ prescriptionSpecialties: { [activePrescriptionSpecialtyKey]: nextList } });
          setPrescriptionSpecialties(nextCatalog);
          flash("Especialidade removida do cadastro do receituário. Prescrições anteriores foram preservadas.");
          return true;
        } catch (error) {
          flash(error instanceof Error ? error.message : "Não foi possível remover a especialidade do receituário.");
          return false;
        }
      };
      const saveMedicalPrescription = async (draft: MedicalPrescriptionDraft, actionTime: Date) => {
        if (!activeProfessional?.isDoctor) {
          flash("Somente o médico pode gerar uma prescrição.");
          return false;
        }
        if (!professionalHasRegisteredCrm(activeProfessional)) {
          flash(crmRequiredMessage);
          return false;
        }
        try {
          const record = createMedicalPrescriptionRecord(draft, {
            consultationKey: medicalRecordStorageKey(selectedAppointment),
            patientName: selectedPatient.name,
            patientCpf: selectedPatient.cpf || "",
            patientAddress: selectedPatientAddress,
            consultationDate: selectedAppointment.date,
            professionalName: activeProfessional.name,
            council: activeProfessional.council.trim() || "CRM/MG",
            registration: activeProfessional.registration.trim(),
          });
          const nextMedicalPrescriptions = writeMedicalRecordEntry(
            medicalPrescriptions,
            selectedAppointment,
            [...selectedPrescriptionRecords, record]
          );
          const timestamp = actionTime.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "medium" });
          const nextMedicalAudits = [{
            id: actionTime.getTime(),
            consultationKey: medicalRecordStorageKey(selectedAppointment),
            patient: selectedPatient.name,
            consultationDate: selectedAppointment.date,
            consultationTime: selectedAppointment.time,
            timestamp,
            changedBy: currentUser,
            userName: currentUser,
            professionalName: activeProfessional.name,
            specialty: draft.specialty,
            action: `Prescrição médica de ${record.prescriptionDate} gerada em ${draft.specialty} (${record.items.length} item(ns))`,
          }, ...medicalAudits];
          await persistClinicState({ medicalPrescriptions: nextMedicalPrescriptions, medicalAudits: nextMedicalAudits });
          setMedicalPrescriptions(nextMedicalPrescriptions);
          setMedicalAudits(nextMedicalAudits);
          flash("Prescrição salva no prontuário e disponível para impressão.");
          return true;
        } catch (error) {
          flash(error instanceof Error ? error.message : "Não foi possível salvar a prescrição médica.");
          return false;
        }
      };
      const printMedicalPrescription = (record: MedicalPrescriptionRecord, options?: { hideDate?: boolean }) => {
        const registeredProfessional = professionals.find(professional =>
          professionalNameMatches(professional.name, record.professionalName)
        );
        setPrescriptionToPrint({
          hideDate: options?.hideDate === true,
          record: {
            ...record,
            professionalName: registeredProfessional?.name || record.professionalName,
            council: registeredProfessional?.council?.trim() || record.council,
            registration: registeredProfessional?.registration?.trim() || record.registration,
            specialty: record.specialty,
          },
        });
      };
      const patientHistory = accessibleRecordAppointments
        .filter(item => selectedAppointment.patientId && item.patientId
          ? item.patientId === selectedAppointment.patientId
          : normalizeLookupValue(item.patient) === normalizeLookupValue(selectedPatient.name))
        .sort((a, b) =>
          latestClinicalActivitySortKey(b.date, b.time, readMedicalRecordEntry(medicalEvolutions, b) || []) -
          latestClinicalActivitySortKey(a.date, a.time, readMedicalRecordEntry(medicalEvolutions, a) || [])
        );
      const printableMedicalEntryIds = patientHistory.flatMap(item => {
        const itemKey = appointmentKey(item);
        return [
          baseMedicalRecordPrintItemId(itemKey),
          ...(readMedicalRecordEntry(medicalEvolutions, item) || []).map((_, originalIndex) =>
            medicalEvolutionPrintItemId(itemKey, originalIndex)
          ),
        ];
      });
      const selectedMedicalPrintCount = printableMedicalEntryIds.filter(itemId =>
        isMedicalPrintItemSelected(excludedMedicalPrintItems, itemId)
      ).length;
      const allMedicalPrintItemsSelected = printableMedicalEntryIds.length > 0 &&
        selectedMedicalPrintCount === printableMedicalEntryIds.length;
      const setAllMedicalPrintItems = (selected: boolean) => {
        setExcludedMedicalPrintItems(current =>
          updateAllMedicalPrintItems(current, printableMedicalEntryIds, selected)
        );
      };
      const printSelectedMedicalEntries = () => {
        if (!selectedMedicalPrintCount) return flash("Selecione pelo menos uma evolução para imprimir ou salvar em PDF.");
        window.print();
      };
      const toggleRecordTool = (tool: NonNullable<typeof recordToolPanel>) => {
        setRecordToolPanel(current => current === tool ? null : tool);
      };
      const focusNewEvolution = () => {
        if (!requireRegisteredCrmForEvolution()) return;
        const editor = document.querySelector<HTMLElement>("#record-new-evolution [contenteditable='true']");
        if (!editor) return flash("O atendimento está aberto. Registre a evolução no campo clínico da consulta.");
        editor.scrollIntoView({ behavior: "smooth", block: "center" });
        window.setTimeout(() => editor.focus(), 300);
      };
      const professionalIdentification = (appointment: AppointmentRecord) => {
        const professionalName = professionalFromDetail(appointment.detail);
        const professionalRecord = professionals.find(item => item.name === professionalName);
        const council = professionalRecord?.council.trim() || "Sem conselho";
        const registration = professionalRecord?.registration.trim() || "não informado";
        return `${professionalName} • ${council} nº ${registration}`;
      };
      const addMedicalCareItem = () => {
        if (!activeProfessional?.isDoctor) return flash("Somente o médico pode solicitar procedimento, exame ou medicação pelo prontuário.");
        if (!medicalCareDraft.description.trim() || medicalCareDraft.quantity <= 0 || medicalCareDraft.unitPrice < 0) return flash("Informe o procedimento, exame ou medicação, a quantidade e um valor válido.");
        setMedicalCareItems(current => [...current, { id: `cuidado-${Date.now()}`, ...medicalCareDraft, description: medicalCareDraft.description.trim() }]);
        setMedicalCareDraft(current => ({ ...current, description: "", quantity: 1, unitPrice: 0 }));
      };
      const sendMedicalCareOrder = async (actionTime: Date) => {
        if (!activeProfessional?.isDoctor) return flash("Somente o médico pode enviar esta solicitação.");
        if (!medicalCareItems.length) return flash("Inclua ao menos um procedimento, exame ou medicação.");
        const id = `PROC-${actionTime.getFullYear()}-${String(actionTime.getTime()).slice(-6)}`;
        const nextRequests: InventoryRequest[] = [{
          id,
          sector: "Farmácia",
          requestedAt: actionTime.toISOString(),
          requestedBy: currentUser,
          requestedByEmail: currentUserEmail,
          destination: "Setor de Enfermagem",
          purpose: `Execução clínica solicitada no prontuário de ${selectedPatient.name}`,
          items: [],
          status: "Aguardando Enfermagem",
          requestKind: "Medicação/Procedimento",
          origin: "Prontuário médico",
          careItems: medicalCareItems,
          patient: selectedPatient.name,
          appointmentKey: key,
          plan: selectedAppointment.plan,
          billingStatus: "Pendente até a alta",
          authorizedByDoctor: activeProfessional.name,
        }, ...inventoryRequests];
        try {
          await persistClinicState({ inventoryRequests: nextRequests });
        } catch (error) {
          return flash(error instanceof Error ? error.message : "Não foi possível enviar a solicitação à Enfermagem.");
        }
        setInventoryRequests(nextRequests);
        setMedicalCareItems([]);
        setRecordToolPanel(null);
        flash(`${id} enviado à Enfermagem. Os itens serão cobrados no fechamento da alta.`);
      };
      return <section key={`medical-record-${key}`} className={`panel form-card record-screen medical-record-print${recordExpanded ? " record-screen-expanded" : ""}`}>
        {prescriptionToPrint && <PrintableMedicalPrescription record={prescriptionToPrint.record} hideDate={prescriptionToPrint.hideDate} />}
        <div className="workflow-rule"><b>{!activeProfessionalMayEvolve ? "CRM obrigatório para evoluir" : activeMedicalRecordScope === "all" ? "Prontuário exclusivo do paciente selecionado" : "Acesso restrito da Esteticista"}</b><span>{!activeProfessionalMayEvolve ? `${crmRequiredMessage} Até a regularização, o prontuário permanece somente para leitura.` : activeMedicalRecordScope === "all" ? isMaster ? "O perfil Master pode alterar evoluções de outros médicos, com registro na auditoria." : currentRole === "Administrador" && activeProfessional?.isDoctor ? "Esta tela exibe somente o paciente selecionado. O Médico Administrador altera apenas evoluções próprias; registros de outros médicos permanecem somente para leitura. Uma nova prescrição pode ser criada em qualquer status, sem alterar ou apagar prescrições anteriores." : "Esta tela exibe somente o prontuário do paciente selecionado. Médicos e psicólogos podem consultar o histórico clínico autorizado." : `Somente prontuários de atendimentos atribuídos a ${activeProfessional?.name || currentUser} são exibidos. Registros de médicos e psicólogos permanecem protegidos.`}</span></div>
        <div className="record-profile"><div className="record-profile-actions"><button className="secondary" onClick={() => setSelectedMedicalAppointmentKey(null)}>← Voltar</button><button className="primary record-print-action" onClick={printSelectedMedicalEntries}>Imprimir selecionadas / salvar PDF</button></div><div><small>PACIENTE</small><h2>{selectedPatient.name}</h2><p>CPF: {selectedPatient.cpf} / Telefone: {selectedPatient.phone} / Idade: {patientAgeLabel(selectedPatient.birthDate, currentLocalDateKey())} / Convênio: {selectedAppointment.plan}</p></div><span>{selectedPatient.nationality || "Brasileira"} • {selectedPatient.city || "Cidade não informada"}/{selectedPatient.state || "MG"}</span></div>
        <button className="record-registration" onClick={() => flash(`Dados cadastrais de ${selectedPatient.name} abertos.`)}>Dados cadastrais⌄</button>
        <div className={recordToolbarPinned ? "record-controls record-controls-pinned" : "record-controls"}><label><span>⌕</span><input value={medicalRecordSearch} onChange={e => setMedicalRecordSearch(e.target.value)} placeholder="Pesquisar no histórico do paciente..." /></label><div className="record-toolbar" aria-label="Ferramentas do prontuário"><button className={recordToolPanel === "Informações clínicas" ? "active" : ""} title="Informações clínicas" aria-label="Informações clínicas" aria-pressed={recordToolPanel === "Informações clínicas"} onClick={() => toggleRecordTool("Informações clínicas")}>ⓘ</button><button className={recordToolPanel === "Financeiro" ? "active" : ""} title="Financeiro" aria-label="Financeiro" aria-pressed={recordToolPanel === "Financeiro"} onClick={() => toggleRecordTool("Financeiro")}>$</button><button className={recordToolPanel === "Convênios" ? "active" : ""} title="Convênios" aria-label="Convênios" aria-pressed={recordToolPanel === "Convênios"} onClick={() => toggleRecordTool("Convênios")}>▤</button><button title="Imprimir evoluções selecionadas ou salvar em PDF" aria-label="Imprimir evoluções selecionadas ou salvar em PDF" onClick={printSelectedMedicalEntries}>▣</button><button className={recordToolPanel === "Filtrar" ? "active" : ""} title="Filtrar histórico" aria-label="Filtrar histórico" aria-pressed={recordToolPanel === "Filtrar"} onClick={() => toggleRecordTool("Filtrar")}>▼</button><button className={recordToolPanel === "Medicações" ? "active" : ""} disabled={!activeProfessional?.isDoctor} title="Procedimento, Exame ou Medicação" aria-label="Solicitar Procedimento, Exame ou Medicação" aria-pressed={recordToolPanel === "Medicações"} onClick={() => toggleRecordTool("Medicações")}>P/E</button><button className={recordToolPanel === "Prescrição médica" ? "active prescription-toolbar-button" : "prescription-toolbar-button"} disabled={!activeProfessional?.isDoctor} title="Prescrição médica" aria-label="Abrir prescrição médica" aria-pressed={recordToolPanel === "Prescrição médica"} onClick={() => toggleRecordTool("Prescrição médica")}>Rx</button><button className={recordToolPanel === "Resumo" ? "active" : ""} title="Resumo do prontuário" aria-label="Resumo do prontuário" aria-pressed={recordToolPanel === "Resumo"} onClick={() => toggleRecordTool("Resumo")}>☰</button><button className={recordToolbarPinned ? "active" : ""} title={recordToolbarPinned ? "Desafixar menu" : "Fixar menu"} aria-label={recordToolbarPinned ? "Desafixar menu do prontuário" : "Fixar menu do prontuário"} aria-pressed={recordToolbarPinned} onClick={() => { setRecordToolbarPinned(current => !current); flash(recordToolbarPinned ? "Menu do prontuário desafixado." : "Menu do prontuário fixado no topo."); }}>⚑</button><button title="Abrir agenda" aria-label="Abrir agenda do dia" onClick={() => { setView("Agenda do Dia"); flash("Agenda do dia aberta a partir do prontuário."); }}>▣</button><button className={recordToolPanel === "Anexos" ? "active" : ""} title="Anexos" aria-label="Anexos do prontuário" aria-pressed={recordToolPanel === "Anexos"} onClick={() => toggleRecordTool("Anexos")}>⌕</button><button title="Adicionar nova evolução" aria-label="Adicionar nova evolução" onClick={focusNewEvolution}>＋</button><button className={recordExpanded ? "active" : ""} title={recordExpanded ? "Restaurar tamanho" : "Expandir prontuário"} aria-label={recordExpanded ? "Restaurar tamanho do prontuário" : "Expandir prontuário"} aria-pressed={recordExpanded} onClick={() => setRecordExpanded(current => !current)}>⛶</button></div></div>
        {recordToolPanel && <section className={`record-tool-panel${recordToolPanel === "Prescrição médica" ? " prescription-record-tool-panel" : ""}`} aria-live="polite"><div><b>{recordToolPanel === "Medicações" ? "Procedimento, Exame ou Medicação" : recordToolPanel}</b><button aria-label="Fechar painel" onClick={() => setRecordToolPanel(null)}>×</button></div>{recordToolPanel === "Informações clínicas" && <p>{selectedPatient.name} • CPF: {selectedPatient.cpf} • Telefone: {selectedPatient.phone} • {selectedPatient.nationality || "Brasileira"} • {selectedPatient.city || "Cidade não informada"}/{selectedPatient.state || "MG"}</p>}{recordToolPanel === "Financeiro" && <p>Convênio: {selectedAppointment.plan} • Valor: {money(selectedAppointment.price)} • Pagamento: {selectedAppointment.paid ? "Confirmado" : "Pendente"}{selectedAppointment.paymentMethod ? ` • ${selectedAppointment.paymentMethod}` : ""}</p>}{recordToolPanel === "Convênios" && <p>{selectedAppointment.plan} • {selectedAppointment.consultationType} • {selectedAppointment.modality}</p>}{recordToolPanel === "Filtrar" && <div className="record-filter-actions"><button className={recordTimelineFilter === "Todos" ? "active" : ""} onClick={() => setRecordTimelineFilter("Todos")}>Todos</button><button className={recordTimelineFilter === "Evoluções" ? "active" : ""} onClick={() => setRecordTimelineFilter("Evoluções")}>Somente evoluções</button><button className={recordTimelineFilter === "Consultas" ? "active" : ""} onClick={() => setRecordTimelineFilter("Consultas")}>Somente consultas</button></div>}{recordToolPanel === "Prescrição médica" && <MedicalPrescriptionPanel canCreate={canCreatePrescription} records={selectedPrescriptionRecords} historyRecords={patientPrescriptionHistory} patientAddress={selectedPatientAddress} specialties={activePrescriptionSpecialties} onRegisterSpecialty={registerPrescriptionSpecialty} onRemoveSpecialty={removePrescriptionSpecialty} onSave={draft => saveMedicalPrescription(draft, new Date())} onPrint={printMedicalPrescription} onFeedback={flash} />}{recordToolPanel === "Medicações" && <div className="care-order-panel"><p>Solicite à Enfermagem os procedimentos, exames e medicações deste atendimento. Os valores entram no fechamento da alta.</p><div className="care-order-fields"><select value={medicalCareDraft.type} onChange={e => setMedicalCareDraft(current => ({ ...current, type: e.target.value as CareOrderItem["type"] }))}><option>Procedimento</option><option>Exame</option><option>Medicação</option></select><input value={medicalCareDraft.description} onChange={e => setMedicalCareDraft(current => ({ ...current, description: e.target.value }))} placeholder="Descrição do procedimento, exame ou medicação *"/><input type="number" min="1" value={medicalCareDraft.quantity} onChange={e => setMedicalCareDraft(current => ({ ...current, quantity: Number(e.target.value) }))} aria-label="Quantidade"/><input type="number" min="0" step="0.01" value={medicalCareDraft.unitPrice} onChange={e => setMedicalCareDraft(current => ({ ...current, unitPrice: Number(e.target.value) }))} aria-label="Valor unitário"/><button className="secondary" onClick={addMedicalCareItem}>＋ Incluir</button></div>{medicalCareItems.length > 0 && <div className="request-basket"><b>Itens da solicitação</b>{medicalCareItems.map(item => <span key={item.id}>{item.type} • {item.description} • {item.quantity} × {money(item.unitPrice)}<button onClick={() => setMedicalCareItems(current => current.filter(candidate => candidate.id !== item.id))}>Remover</button></span>)}<strong>Total: {money(careOrderTotal(medicalCareItems))}</strong></div>}<button className="primary" disabled={!medicalCareItems.length} onClick={() => void sendMedicalCareOrder(new Date())}>Enviar à Enfermagem</button></div>}{recordToolPanel === "Resumo" && <p>{patientHistory.length} consulta(s) • {patientHistory.reduce((total, item) => total + (readMedicalRecordEntry(medicalEvolutions, item) || []).length, 0)} evolução(ões) complementar(es) • Última atividade no topo.</p>}{recordToolPanel === "Anexos" && <p>Nenhum anexo está vinculado a este prontuário.</p>}</section>}
        <div className="record-print-selection"><label><input type="checkbox" checked={allMedicalPrintItemsSelected} onChange={event => setAllMedicalPrintItems(event.target.checked)} /><span>Selecionar todas as evoluções</span></label><b>{selectedMedicalPrintCount} de {printableMedicalEntryIds.length} selecionada(s)</b><button className="secondary" onClick={() => setAllMedicalPrintItems(true)}>Marcar todas</button><button className="secondary" onClick={() => setAllMedicalPrintItems(false)}>Limpar seleção</button></div>
        <div className="record-today">{new Date().toLocaleDateString("pt-BR")} — HOJE</div>
        {mayRegisterNewMedicalEvolution(selectedAppointment.status) && <div className="record-new-evolution record-new-evolution-top" id="record-new-evolution"><div className="record-new-evolution-heading"><b>Registrar nova evolução</b><span>{!activeProfessionalMayEvolve ? crmRequiredMessage : isMaster ? "O perfil Master pode registrar uma nova evolução e corrigir as anteriores com registro na auditoria." : canEditStoredMedicalEvolutions ? "O médico Administrador pode registrar uma nova evolução ou corrigir individualmente somente as evoluções anteriores de sua autoria identificadas pela barra verde." : "O paciente não está em atendimento. O conteúdo anterior permanece protegido e somente uma nova evolução pode ser acrescentada."}</span></div>{activeProfessionalMayEvolve ? <><MedicalRecordRichTextEditor value={newMedicalEvolutionDrafts[key] || ""} onChange={value => setNewMedicalEvolutionDrafts(current => ({ ...current, [key]: value }))} placeholder="Registre a nova evolução. Ao salvar, ela aparecerá antes da última evolução registrada." ariaLabel="Texto da nova evolução clínica" /><div className="form-actions"><button className="primary" onClick={() => void saveNewMedicalEvolution(selectedAppointment, new Date())}>Salvar nova evolução</button></div></> : <div className="empty-state">Edição bloqueada até o número do CRM ser informado no cadastro profissional.</div>}</div>}
        <div className="record-timeline">{patientHistory.map(item => {
          const itemKey = appointmentKey(item);
          const itemStorageKey = medicalRecordStorageKey(item);
          const itemPatientNote = readMedicalRecordEntry(savedMedicalNotes, item) ?? medicalNotes[itemStorageKey] ?? "";
          const laterEvolutions = sortMedicalEvolutionsNewestFirst(readMedicalRecordEntry(medicalEvolutions, item) || []);
          const basePrintItemId = baseMedicalRecordPrintItemId(itemKey);
          const isSelected = itemKey === key;
          const isInActiveCare = mayEditCurrentMedicalEvolution(item.status);
          const ownsBaseEvolution = activeDoctorOwnsAppointmentEvolution(item);
          const mayEditEvolution = activeProfessionalMayEvolve && ownsBaseEvolution && mayEditMedicalEvolution(item.status, administratorDoctorEditor);
          const editabilityLabel = isMaster ? "Evolução editável pelo perfil Master · alteração registrada na auditoria" : !ownsBaseEvolution
            ? "Evolução registrada por outro médico — somente leitura"
            : !activeProfessionalMayEvolve
              ? "Evolução somente leitura — número do CRM não informado no cadastro profissional"
            : isInActiveCare
              ? "Evolução clínica editável enquanto o paciente está em atendimento"
              : mayEditEvolution
                ? "Evolução clínica própria editável pelo médico Administrador — alteração registrada na auditoria"
                : "Evolução protegida — paciente fora de atendimento";
          return <Fragment key={itemKey}>
            {recordTimelineFilter !== "Consultas" && laterEvolutions.map(({ evolution, originalIndex }) => {
              const [evolutionDate, evolutionTime = "Horário registrado"] = evolution.timestamp.split(", ");
              const matchesEvolutionSearch = !medicalRecordSearch.trim() || normalizeLookupValue(`${medicalRecordPlainText(evolution.text)} ${evolution.professionalName} ${evolution.specialty}`).includes(normalizeLookupValue(medicalRecordSearch));
              const evolutionPrintItemId = medicalEvolutionPrintItemId(itemKey, originalIndex);
              const evolutionSelectedForPrint = isMedicalPrintItemSelected(excludedMedicalPrintItems, evolutionPrintItemId);
              const ownsStoredEvolution = Boolean(activeProfessional && professionalNameMatches(evolution.professionalName, activeProfessional.name));
              const canEditThisStoredEvolution = canEditStoredMedicalEvolutions && (isMaster || ownsStoredEvolution);
              return matchesEvolutionSearch && <article className={`record-entry record-later-evolution${evolutionSelectedForPrint ? "" : " record-entry-print-hidden"}`} key={`${itemKey}-evolution-${originalIndex}`}>
                <header><label className="record-print-item-toggle"><input type="checkbox" checked={evolutionSelectedForPrint} onChange={event => setExcludedMedicalPrintItems(current => updateMedicalPrintItemSelection(current, evolutionPrintItemId, event.target.checked))} /><span>Imprimir</span></label><div><b>▣ {evolutionDate}</b><small>◷ {evolutionTime} • Registrada{evolution.lastEditedAt ? ` • Editada em ${evolution.lastEditedAt}` : ""}</small></div><div><b>Área médica: {evolution.specialty}</b><small>{item.plan} / Nova evolução • Nº {item.date.replaceAll("-", "")}{item.time.replace(":", "")}-E{originalIndex + 1} • {evolution.professionalName} • {evolution.council} nº {evolution.registration}{evolution.lastEditedProfessionalName ? ` • Última alteração: ${evolution.lastEditedProfessionalName}` : ""}</small></div></header>
                <div className="record-note-box"><span>{canEditThisStoredEvolution ? isMaster ? "Evolução complementar editável pelo perfil Master" : "Evolução complementar própria editável pelo médico Administrador — barra verde" : ownsStoredEvolution && !activeProfessionalMayEvolve ? "Evolução somente leitura — número do CRM não informado no cadastro profissional" : ownsStoredEvolution ? "Nova evolução — somente leitura" : `Evolução registrada por ${evolution.professionalName} — somente leitura`}</span>{canEditThisStoredEvolution ? <MedicalRecordRichTextEditor value={existingMedicalEvolutionDrafts[evolutionPrintItemId] ?? evolution.text} onChange={value => setExistingMedicalEvolutionDrafts(current => ({ ...current, [evolutionPrintItemId]: value }))} placeholder="Edite esta evolução complementar..." ariaLabel={`Editar evolução complementar E${originalIndex + 1} de ${item.patient}`} /> : <MedicalRecordContent value={evolution.text} />}<i title={canEditThisStoredEvolution ? "Evolução complementar própria editável" : "Registro de outro profissional protegido"}>▣</i></div>
                {canEditThisStoredEvolution && <div className="form-actions"><button className="primary" onClick={() => void saveExistingMedicalEvolution(item, originalIndex, new Date())}>Salvar alteração desta evolução</button></div>}
              </article>;
            })}
            {recordTimelineFilter !== "Evoluções" && <article className={`${isSelected ? "record-entry record-entry-selected" : "record-entry"}${isMedicalPrintItemSelected(excludedMedicalPrintItems, basePrintItemId) ? "" : " record-entry-print-hidden"}`}>
              <header><label className="record-print-item-toggle"><input type="checkbox" checked={isMedicalPrintItemSelected(excludedMedicalPrintItems, basePrintItemId)} onChange={event => setExcludedMedicalPrintItems(current => updateMedicalPrintItemSelection(current, basePrintItemId, event.target.checked))} /><span>Imprimir</span></label><div><b>▣ {formatDate(item.date)}</b><small>◷ {item.time} • {item.status}</small></div><div><b>Área médica: {specialtyFromDetail(item.detail)}</b><small>{item.plan} / {item.consultationType} • Nº {item.date.replaceAll("-", "")}{item.time.replace(":", "")} • {professionalIdentification(item)}</small></div></header>
              <div className="record-note-box"><span>{editabilityLabel}</span>{isSelected && mayEditEvolution ? <MedicalRecordRichTextEditor value={medicalNotes[itemStorageKey] ?? readMedicalRecordEntry(savedMedicalNotes, item) ?? ""} onChange={value => setMedicalNotes(current => ({ ...current, [itemStorageKey]: value }))} placeholder="Registre anamnese, evolução, exames, hipótese diagnóstica, conduta e orientações desta consulta..." ariaLabel={`Evolução clínica de ${item.patient}`} /> : <MedicalRecordContent value={itemPatientNote} emptyText="Nenhuma anotação registrada para esta consulta." />}<i title={mayEditEvolution ? "Registro clínico editável" : "Registro protegido fora do atendimento"}>▣</i></div>
              {isSelected ? mayEditEvolution && <div className="form-actions"><button className="secondary" disabled={appointmentTransitionBusyKey === itemKey} onClick={() => void saveMedicalRecord(item, new Date())}>Salvar evolução</button>{(isInActiveCare || mayFinalizeHistoricalConsultation(currentRole, item.date, item.status)) && <button className="primary" disabled={Boolean(appointmentTransitionBusyKey)} onClick={() => void finishAppointment(item, new Date())}>{appointmentTransitionBusyKey === itemKey ? "Salvando e finalizando…" : isInActiveCare ? "Salvar e finalizar atendimento" : "Salvar e finalizar consulta anterior"}</button>}</div> : <div className="form-actions"><button className="secondary" onClick={() => setSelectedMedicalAppointmentKey(itemKey)}>Abrir esta consulta</button></div>}
            </article>}
          </Fragment>;
        })}</div>
      </section>;
    }
    if (selectedMedicalAppointmentKey) {
      return <div className="empty-state">
        <p>Não foi possível localizar o prontuário da consulta selecionada.</p>
        <button className="secondary" onClick={() => setSelectedMedicalAppointmentKey(null)}>Voltar aos prontuários</button>
      </div>;
    }
    return <section key="medical-record-list" className="panel module-panel"><div className="workflow-rule"><b>{activeMedicalRecordScope === "all" ? "Acesso clínico integral" : "Acesso restrito da Esteticista"}</b><span>{activeMedicalRecordScope === "all" ? "Médicos e psicólogos podem consultar todos os prontuários da clínica." : `São exibidos somente os prontuários dos pacientes atendidos por ${activeProfessional?.name || currentUser}. Prontuários de médicos e psicólogos não ficam disponíveis.`}</span></div><div className="filters patient-search-bar"><div className="patient-search-box"><input value={medicalRecordSearch} onChange={e => setMedicalRecordSearch(e.target.value)} placeholder="Buscar por paciente, CPF, telefone, profissional ou especialidade" /></div><button className="secondary" onClick={() => flash(`${recordAppointments.length} prontuário(s) localizado(s).`)}>Buscar</button>{medicalRecordSearch && <button className="secondary" onClick={() => setMedicalRecordSearch("")}>Limpar</button>}</div><div className="history-list">{recordAppointments.map(appointment => <article key={appointmentKey(appointment)}><div><b>{appointment.patient} • {formatDate(appointment.date)} às {appointment.time}</b><small>{appointment.detail} • {appointment.plan} • {appointment.consultationType}</small><small>Status: {appointment.status} • {readMedicalRecordEntry(savedMedicalNotes, appointment) ? "Prontuário preenchido" : "Aguardando registro clínico"}</small></div><button className="primary" onClick={() => setSelectedMedicalAppointmentKey(appointmentKey(appointment))}>Abrir prontuário</button></article>)}</div>{!recordAppointments.length && <div className="empty-state">Nenhum prontuário corresponde à busca.</div>}</section>;
  }
  if (view === "Estatísticas de Marketing") {
    const allowsPatientExport = currentRole === "Marketing" || isAdministrativeRole(currentRole);
    if (showMarketingExport && allowsPatientExport) return <MarketingPatientExport onBack={() => setShowMarketingExport(false)} />;
    if (showMarketingBirthdays) return <MarketingBirthdaysPanel onBack={() => setShowMarketingBirthdays(false)} />;
    const selectedMarketingPeriod = () => {
      if (marketingPeriodMode === "all") return { startDate: null, endDate: null };
      if (marketingPeriodMode === "day") return { startDate: marketingDay, endDate: marketingDay };
      if (marketingPeriodMode === "month") {
        const [year, month] = marketingMonth.split("-").map(Number);
        const lastDay = year && month ? new Date(year, month, 0).getDate() : 0;
        return lastDay
          ? { startDate: `${marketingMonth}-01`, endDate: `${marketingMonth}-${String(lastDay).padStart(2, "0")}` }
          : { startDate: null, endDate: null };
      }
      if (marketingPeriodMode === "year" && /^\d{4}$/.test(marketingYear)) {
        return { startDate: `${marketingYear}-01-01`, endDate: `${marketingYear}-12-31` };
      }
      return { startDate: marketingStartDate || null, endDate: marketingEndDate || null };
    };
    const applyMarketingPeriod = async () => {
      const period = selectedMarketingPeriod();
      if ((marketingPeriodMode !== "all" && (!period.startDate || !period.endDate)) || (period.startDate && period.endDate && period.startDate > period.endDate)) {
        flash("Informe um período válido para gerar as estatísticas.");
        return;
      }
      if (currentRole !== "Marketing") {
        setAppliedMarketingPeriod(period);
        setAppliedMarketingSourceFilter(marketingSourceFilter);
        setFilteredMarketingStatistics(null);
        return;
      }
      if ((!period.startDate || !period.endDate) && !marketingSourceFilter) {
        setAppliedMarketingPeriod(period);
        setAppliedMarketingSourceFilter("");
        setFilteredMarketingStatistics(null);
        flash("Estatísticas atualizadas para todo o histórico.");
        return;
      }
      setMarketingPeriodBusy(true);
      try {
        const query = new URLSearchParams();
        if (period.startDate && period.endDate) {
          query.set("marketingStart", period.startDate);
          query.set("marketingEnd", period.endDate);
        }
        if (marketingSourceFilter) query.set("marketingSource", marketingSourceFilter);
        const response = await fetch(`/api/clinic-state?${query.toString()}`, { credentials: "same-origin" });
        const result = await response.json().catch(() => null) as { payload?: { marketingAcquisitionStatistics?: MarketingAcquisitionStatistics }; error?: string } | null;
        if (!response.ok || !result?.payload?.marketingAcquisitionStatistics) throw new Error(result?.error || "Não foi possível gerar as estatísticas do período.");
        setAppliedMarketingPeriod(period);
        setAppliedMarketingSourceFilter(marketingSourceFilter);
        setFilteredMarketingStatistics(result.payload.marketingAcquisitionStatistics);
        flash("Estatísticas atualizadas com os filtros selecionados.");
      } catch (error) {
        flash(error instanceof Error ? error.message : "Não foi possível gerar as estatísticas do período.");
      } finally {
        setMarketingPeriodBusy(false);
      }
    };
    const localMarketingStatistics = buildMarketingStatistics({
      patients: patients as unknown as Array<Record<string, unknown>>,
      appointments: appointmentList as unknown as Array<Record<string, unknown>>,
      configItems,
      startDate: appliedMarketingPeriod.startDate,
      endDate: appliedMarketingPeriod.endDate,
      sourceFilter: appliedMarketingSourceFilter,
    });
    const statistics = currentRole === "Marketing"
      ? filteredMarketingStatistics ?? marketingAcquisitionStatistics ?? localMarketingStatistics
      : localMarketingStatistics;
    const totalPatients = statistics.totalPatients;
    const sourceRows = statistics.sources;
    const informedPatients = statistics.informedPatients;
    const notInformedPatients = statistics.notInformedPatients;
    const topSource = sourceRows.find(row => row.label !== "Não informado" && row.count > 0);
    const maximumCount = Math.max(1, ...sourceRows.map(row => row.count));
    const informedRate = totalPatients ? informedPatients / totalPatients * 100 : 0;
    const specialtyRows = statistics.specialties;
    const appointmentSummary = statistics.appointmentSummary;
    const attendanceRate = appointmentSummary.total ? appointmentSummary.attended / appointmentSummary.total * 100 : 0;
    const absenceRate = appointmentSummary.total ? appointmentSummary.absent / appointmentSummary.total * 100 : 0;
    const cancellationRate = appointmentSummary.total ? appointmentSummary.canceled / appointmentSummary.total * 100 : 0;
    const periodLabel = appliedMarketingPeriod.startDate && appliedMarketingPeriod.endDate
      ? appliedMarketingPeriod.startDate === appliedMarketingPeriod.endDate
        ? formatDate(appliedMarketingPeriod.startDate)
        : `${formatDate(appliedMarketingPeriod.startDate)} a ${formatDate(appliedMarketingPeriod.endDate)}`
      : "Todo o histórico";
    const sourceFilterLabel = appliedMarketingSourceFilter || "Todas as origens";
    const configuredMarketingSources = (configItems["Como conheceu a clínica?"] || [])
      .filter(item => item.active)
      .map(item => item.name);
    const marketingSourceOptions = Array.from(new Set([
      ...configuredMarketingSources,
      ...(marketingAcquisitionStatistics?.sources || []).map(row => row.label),
      "Não informado",
    ].filter(Boolean))).sort((left, right) => left.localeCompare(right, "pt-BR"));
    const exportMarketingCsv = () => {
      const rows: Array<Array<string | number>> = [
        ["Relatório estatístico de Marketing - Vivaclin"],
        ["Período", periodLabel],
        ["Origem — Como conheceu a clínica", sourceFilterLabel],
        ["Gerado em", new Date(statistics.generatedAt).toLocaleString("pt-BR")],
        [],
        ["Resumo das consultas", "Quantidade"],
        ["Marcações", appointmentSummary.total],
        ["Compareceram", appointmentSummary.attended],
        ["Faltaram", appointmentSummary.absent],
        ["Desmarcadas", appointmentSummary.canceled],
        ["Em aberto", appointmentSummary.open],
        ["Retornos", appointmentSummary.returns],
        ["Particular", appointmentSummary.particular],
        ["Convênio", appointmentSummary.insurance],
        [],
        ["Especialidade", "Marcações", "Compareceram", "Faltaram", "Desmarcadas", "Em aberto", "Retornos", "Particular", "Convênio", "Taxa de comparecimento (%)"],
        ...specialtyRows.map(row => [row.specialty, row.total, row.attended, row.absent, row.canceled, row.open, row.returns, row.particular, row.insurance, row.attendanceRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })]),
        [],
        ["Canal de captação", "Pacientes", "Participação (%)"],
        ...sourceRows.map(row => [row.label, row.count, row.share.toLocaleString("pt-BR", { maximumFractionDigits: 1 })]),
      ];
      const csv = "\uFEFF" + rows.map(row => row.map(value => `"${String(value ?? "").replaceAll('"', '""')}"`).join(";")).join("\r\n");
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      const sourceSuffix = appliedMarketingSourceFilter ? `-${normalizeLookupValue(appliedMarketingSourceFilter).replaceAll(" ", "-")}` : "-todas-origens";
      link.download = `estatisticas-marketing-vivaclin-${appliedMarketingPeriod.startDate || "historico"}-${appliedMarketingPeriod.endDate || "completo"}${sourceSuffix}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    };
    return <section className="panel module-panel consultation-statistics marketing-statistics">
      <div className="config-manager-head"><div><h2>Desempenho de captação e consultas</h2><p>Indicadores exclusivamente quantitativos, sem exibir nomes, CPF, telefone, agenda individual ou prontuários.</p></div><div className="marketing-report-actions"><button className="secondary" onClick={() => setShowMarketingBirthdays(true)}>Aniversariantes da Semana</button>{allowsPatientExport && <button className="secondary" onClick={() => setShowMarketingExport(true)}>Exportar pacientes</button>}<button className="secondary" onClick={exportMarketingCsv}>⇩ Exportar CSV</button><button className="secondary" onClick={() => window.print()}>▣ Imprimir relatório</button></div></div>
      <div className="backup-security-note"><b>Acesso estatístico restrito</b><span>O perfil Marketing recebe somente totais e percentuais. Dados pessoais, clínicos, financeiros e agendas permanecem bloqueados.</span></div>
      <section className="marketing-period-filter"><header><div><small>FILTROS DO RELATÓRIO</small><b>{periodLabel} • {sourceFilterLabel}</b><span>Escolha o período e a origem do paciente, depois clique em Aplicar filtros.</span></div></header><div><label>Visualização<select value={marketingPeriodMode} onChange={event => setMarketingPeriodMode(event.target.value as typeof marketingPeriodMode)}><option value="all">Todo o histórico</option><option value="day">Por dia</option><option value="month">Por mês</option><option value="year">Por ano</option><option value="custom">Período personalizado</option></select></label>{marketingPeriodMode === "day" && <label>Dia<input type="date" value={marketingDay} onChange={event => setMarketingDay(event.target.value)} /></label>}{marketingPeriodMode === "month" && <label>Mês<input type="month" value={marketingMonth} onChange={event => setMarketingMonth(event.target.value)} /></label>}{marketingPeriodMode === "year" && <label>Ano<input type="number" min="2000" max="2100" step="1" value={marketingYear} onChange={event => setMarketingYear(event.target.value)} /></label>}{marketingPeriodMode === "custom" && <><label>Data inicial<input type="date" value={marketingStartDate} onChange={event => setMarketingStartDate(event.target.value)} /></label><label>Data final<input type="date" value={marketingEndDate} onChange={event => setMarketingEndDate(event.target.value)} /></label></>}<label>Origem — Como conheceu a clínica<select value={marketingSourceFilter} onChange={event => setMarketingSourceFilter(event.target.value)}><option value="">Todas as origens</option>{marketingSourceOptions.map(source => <option key={source}>{source}</option>)}</select></label><button className="primary" disabled={marketingPeriodBusy} onClick={() => void applyMarketingPeriod()}>{marketingPeriodBusy ? "Calculando…" : "Aplicar filtros"}</button></div><p>Os indicadores, o CSV e a impressão utilizam exatamente o período e a origem aplicados, sempre com dados consolidados.</p></section>
      <div className="marketing-section-title"><small>RESULTADO DAS CONSULTAS</small><h3>Comparecimento por especialidade</h3><p>Visão consolidada de consultas marcadas, realizadas, faltas, desmarcações e atendimentos ainda em aberto.</p></div>
      <div className="consultation-statistics-metrics">
        <article><small>TOTAL DE MARCAÇÕES</small><b>{appointmentSummary.total}</b><span>{appointmentSummary.consultations} consulta(s) • {appointmentSummary.returns} retorno(s)</span></article>
        <article className="metric-positive"><small>COMPARECERAM</small><b>{appointmentSummary.attended}</b><span>{attendanceRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% das marcações</span></article>
        <article className="metric-warning"><small>FALTARAM</small><b>{appointmentSummary.absent}</b><span>{absenceRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% das marcações</span></article>
        <article className="metric-muted"><small>DESMARCADAS</small><b>{appointmentSummary.canceled}</b><span>{cancellationRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% das marcações</span></article>
      </div>
      <div className="consultation-statistics-table marketing-specialty-table"><header><div><h3>Quantidades por especialidade</h3><p>Somente dados consolidados para planejamento das ações de Marketing.</p></div><span>{specialtyRows.length} especialidade(s)</span></header><div className="table-wrap"><table><thead><tr><th>ESPECIALIDADE</th><th>MARCAÇÕES</th><th>COMPARECERAM</th><th>FALTARAM</th><th>DESMARCADAS</th><th>EM ABERTO</th><th>RETORNOS</th><th>PARTICULAR</th><th>CONVÊNIO</th><th>TAXA DE COMPARECIMENTO</th></tr></thead><tbody>{specialtyRows.map(row => <tr key={row.specialty}><td><b>{row.specialty}</b></td><td>{row.total}</td><td>{row.attended}</td><td>{row.absent}</td><td>{row.canceled}</td><td>{row.open}</td><td>{row.returns}</td><td>{row.particular}</td><td>{row.insurance}</td><td><b>{row.attendanceRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</b><small>Faltas {row.absenceRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% • Desmarcações {row.cancellationRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</small></td></tr>)}</tbody></table></div>{!specialtyRows.length && <div className="empty-state">Ainda não existem marcações para consolidar por especialidade.</div>}</div>
      <div className="marketing-section-title"><small>CAPTAÇÃO DE PACIENTES</small><h3>Como conheceu a clínica?</h3><p>Quantidade e participação de cada canal informado no cadastro.</p></div>
      <div className="consultation-statistics-metrics">
        <article><small>{appliedMarketingPeriod.startDate ? "PACIENTES NO PERÍODO" : "PACIENTES CADASTRADOS"}</small><b>{totalPatients}</b><span>Base considerada no relatório</span></article>
        <article className="metric-positive"><small>ORIGEM INFORMADA</small><b>{informedPatients}</b><span>{informedRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% dos cadastros</span></article>
        <article className="metric-warning"><small>NÃO INFORMADO</small><b>{notInformedPatients}</b><span>Cadastros que precisam de melhoria na coleta</span></article>
        <article className="metric-progress"><small>PRINCIPAL CANAL</small><b>{topSource?.label || "Sem dados"}</b><span>{topSource ? `${topSource.count} paciente(s)` : "Nenhum canal informado"}</span></article>
      </div>
      <section className="consultation-statistics-breakdown"><header><div><h3>Pacientes por canal de captação</h3><p>Quantidade e participação percentual de cada origem informada no cadastro.</p></div><span>{sourceRows.length} canal(is)</span></header><div>{sourceRows.length ? sourceRows.map(row => <article key={row.label}><div><b>{row.label}</b><span>{row.count} paciente(s) • {row.share.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</span></div><strong>{row.count}</strong><i><span style={{ width: `${row.count / maximumCount * 100}%` }} /></i></article>) : <div className="empty-state">Nenhum dado de origem foi registrado.</div>}</div></section>
      <div className="marketing-statistics-footnote"><b>Atualização automática</b><span>Os indicadores são recalculados sempre que um paciente, consulta, falta, comparecimento ou desmarcação é registrado. Nenhum dado pessoal é enviado ao perfil Marketing.</span></div>
    </section>;
  }
  if (view === "Pacientes") return <section className="panel module-panel">
    <div className="filters patient-search-bar">
      <div className="patient-search-box" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setSearchFocused(false); }}><input value={patientSearch} onFocus={() => setSearchFocused(true)} onChange={e => { setPatientSearch(e.target.value); setSearchFocused(true); }} onKeyDown={event => { if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); submitPatientSearch(); } }} placeholder="Nome, CPF, RG, passaporte ou telefone" />
        {searchFocused && normalizedPatientSearch && <div className="patient-suggestions">{matchingPatients.length ? matchingPatients.slice(0,6).map(patient => <button key={patientDirectoryKey(patient)} type="button" onMouseDown={event => event.preventDefault()} onClick={() => selectPatientResult(patient)}><b>{patient.name}</b><small>{patient.phone} • CPF: {patient.cpf} • {patientAgeLabel(patient.birthDate, currentLocalDateKey())}</small></button>) : <p>Nenhum paciente encontrado. Clique em “Cadastrar paciente” para aproveitar o nome digitado.</p>}</div>}
      </div>
      <button className="secondary" onClick={submitPatientSearch}>Buscar</button>
      <button className="primary" disabled={!selectedPatientKey} onClick={openSelectedPatientBooking}>＋ Nova consulta</button>
      <button className="primary" onClick={() => { if (showPatientForm && !editingPatientName) closePatientForm(); else openPatientRegistration(patientSearch); }}>＋ Cadastrar paciente</button>
    </div>
    {patientEditor}
    {historyPatient && <div className="patient-history"><div className="history-head"><div><h3>Histórico de {historyPatient.name}</h3><p>{historyPatient.phone} • CPF: {historyPatient.cpf} • Idade: {patientAgeLabel(historyPatient.birthDate, currentLocalDateKey())}</p></div><button className="secondary" onClick={() => setHistoryPatient(null)}>Fechar</button></div><div className="history-list">{appointmentsForPatient(historyPatient).length ? appointmentsForPatient(historyPatient).map(item => <article key={`${item.date}-${item.time}`}><div><b>{item.date.split("-").reverse().join("/")} às {item.time}</b><small>{item.detail} • {item.plan}</small></div><Status tone={item.tone}>{item.status}</Status></article>) : <div className="empty-state">Este paciente ainda não possui consultas registradas para este profissional.</div>}</div></div>}
    <div className="patient-cards">{[...displayedPatients].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")).map(p => { const patientRecord = recordAppointmentForPatient(p); return <article className={selectedPatientKey === patientDirectoryKey(p) ? "patient-selected" : ""} key={patientDirectoryKey(p)}><span>{p.name.split(" ").slice(0,2).map(x=>x[0]).join("")}</span><div><h3>{p.name}</h3><p>{p.phone} • CPF: {p.cpf || "Não informado"} • Idade: {patientAgeLabel(p.birthDate, currentLocalDateKey())}</p><small>{p.email || "E-mail não informado"}</small><small>{p.street ? `${p.street}, ${p.number || "s/n"} • ${p.neighborhood} • ${p.city}/${p.state}` : "Endereço não informado"}</small><small>{p.guardianName && `Responsável: ${p.guardianName}${p.guardianRelationship ? ` (${p.guardianRelationship})` : ""}`}</small></div><div className="patient-actions"><label className="patient-select-box"><input type="checkbox" checked={selectedPatientKey === patientDirectoryKey(p)} onChange={() => { if (selectedPatientKey === patientDirectoryKey(p)) setSelectedPatientKey(""); else selectPatientResult(p, false); }} /><span>Selecionar</span></label>{(currentRole === "Master" || activeMedicalRecordScope === "assigned") && <button className="primary" disabled={!patientRecord} title={patientRecord ? "Abrir o prontuário deste atendimento" : "Nenhuma consulta vinculada a este paciente"} onClick={() => openPatientMedicalRecord(p)}>Abrir prontuário</button>}<button className="action" onClick={() => editPatient(p)}>Editar</button><button className="secondary" onClick={() => setHistoryPatient(p)}>Ver histórico</button></div></article>; })}</div>
    {!displayedPatients.length && <div className="empty-state">Nenhum paciente corresponde à busca.</div>}
  </section>;
  if (view === "Almoxarifado") return <WarehouseHub materials={inventoryMaterials} movements={inventoryMovements} assets={loadMapAssets} clinicFunction={currentClinicFunction || activeProfessional?.clinicRole || ""} setView={setView} />;
  if (view === "Procedimentos e Exames" || view === "Estoque de Materiais" || view === "Mapa de Carga") {
    const mode: MaterialsModuleMode = view === "Procedimentos e Exames" ? "Procedures" : view === "Mapa de Carga" ? "LoadMap" : "Stock";
    return <InventoryLoadMapModule key={mode} mode={mode} materials={inventoryMaterials} setMaterials={setInventoryMaterials} movements={inventoryMovements} setMovements={setInventoryMovements} priceAdjustments={inventoryPriceAdjustments} setPriceAdjustments={setInventoryPriceAdjustments} requests={inventoryRequests} setRequests={setInventoryRequests} assets={loadMapAssets} setAssets={setLoadMapAssets} currentUser={currentUser} currentUserEmail={currentUserEmail} currentRole={currentRole} clinicFunction={currentClinicFunction || activeProfessional?.clinicRole || ""} setAdministrativeAudits={setAdministrativeAudits} flash={flash} />;
  }
  if (view === "Configurações") {
    if (selectedSetting === "Taxas financeiras") return <ReceiptsPanel onBackFromRates={() => setSelectedSetting(null)} />;
    if (!isAdministrativeRole(currentRole)) return <div className="empty-state">Acesso exclusivo do administrador.</div>;
    if (selectedSetting) {
      if (selectedSetting === "Dados da clínica") {
        return <ClinicDetailsPanel details={clinicDetails} onBack={() => setSelectedSetting(null)}
          onSave={async details => {
            await persistClinicState({ clinicDetails: details });
            setClinicDetails(details);
          }} />;
      }
      if (selectedSetting === "Estatísticas das consultas") {
        const statisticsProfessionals = registeredProfessionalNames(professionals);
        const selectedStatisticsProfessional = statisticsProfessionals.includes(statisticsProfessional) ? statisticsProfessional : "";
        const registeredStatisticsProfessional = (appointment: AppointmentRecord) =>
          registeredProfessionalName(responsibleDoctor(appointment), statisticsProfessionals);
        const statisticsSpecialties = uniqueNormalizedValues(appointmentList.map(appointment => specialtyFromDetail(appointment.detail)));
        const statisticsPlans = uniqueNormalizedValues(appointmentList.map(appointment => appointment.plan));
        const statisticsStatuses = uniqueNormalizedValues(appointmentList.map(appointment => appointmentQueueStatusLabel(appointment.status)));
        const statisticalAppointments = appointmentList.filter(appointment =>
          (!statisticsStartDate || appointment.date >= statisticsStartDate) &&
          (!statisticsEndDate || appointment.date <= statisticsEndDate) &&
          (!selectedStatisticsProfessional || registeredStatisticsProfessional(appointment) === selectedStatisticsProfessional) &&
          (!statisticsSpecialty || specialtyFromDetail(appointment.detail) === statisticsSpecialty) &&
          (!statisticsPlan || appointment.plan === statisticsPlan) &&
          (!statisticsStatus || appointmentQueueStatusLabel(appointment.status) === statisticsStatus)
        );
        const attendedAppointments = statisticalAppointments.filter(appointment => normalizeAppointmentWorkflowStatus(appointment.status) === "Finalizada");
        const absentAppointments = statisticalAppointments.filter(appointment => normalizeAppointmentWorkflowStatus(appointment.status) === "Faltou");
        const canceledAppointments = statisticalAppointments.filter(appointment => isAppointmentCanceled(appointment.status));
        const appointmentsInFlow = statisticalAppointments.filter(appointment =>
          !isAppointmentCanceled(appointment.status) &&
          !["Finalizada", "Faltou"].includes(normalizeAppointmentWorkflowStatus(appointment.status))
        );
        const uniquePatients = new Set(statisticalAppointments.map(appointment => appointment.patientId || normalizeLookupValue(appointment.patient))).size;
        const expectedValue = statisticalAppointments.filter(appointment => !isAppointmentCanceled(appointment.status)).reduce((total, appointment) => total + appointment.price, 0);
        const receivedValue = attendedAppointments.filter(appointment => appointment.paid).reduce((total, appointment) => total + appointment.price, 0);
        const pendingValue = attendedAppointments.filter(appointment => !appointment.paid).reduce((total, appointment) => total + appointment.price, 0);
        const averageTicket = attendedAppointments.length ? attendedAppointments.reduce((total, appointment) => total + appointment.price, 0) / attendedAppointments.length : 0;
        const attendanceDenominator = attendedAppointments.length + absentAppointments.length;
        const attendanceRate = attendanceDenominator ? attendedAppointments.length / attendanceDenominator * 100 : 0;
        const cancellationRate = statisticalAppointments.length ? canceledAppointments.length / statisticalAppointments.length * 100 : 0;
        const absenceRate = attendanceDenominator ? absentAppointments.length / attendanceDenominator * 100 : 0;
        const includedAppointmentIds = new Set(statisticalAppointments.map(appointment => appointment.id).filter((id): id is number => typeof id === "number"));
        const includedPatientNames = new Set(statisticalAppointments.map(appointment => normalizeLookupValue(appointment.patient)));
        const statisticalScheduleChanges = appointmentScheduleChanges.filter(change => {
          const relevantDate = change.nextDate || change.previousDate;
          const matchesPeriod = (!statisticsStartDate || relevantDate >= statisticsStartDate) && (!statisticsEndDate || relevantDate <= statisticsEndDate);
          const matchesAppointment = typeof change.appointmentId === "number"
            ? includedAppointmentIds.has(change.appointmentId)
            : includedPatientNames.has(normalizeLookupValue(change.patient));
          return matchesPeriod && matchesAppointment;
        });
        const changeStatistics = scheduleChangeStatistics([{ scheduleChanges: statisticalScheduleChanges }]);
        const buildStatisticsBreakdown = (labelFor: (appointment: AppointmentRecord) => string) => {
          const grouped = statisticalAppointments.reduce<Map<string, { count: number; value: number }>>((groups, appointment) => {
            const label = labelFor(appointment) || "Não informado";
            const current = groups.get(label) || { count: 0, value: 0 };
            groups.set(label, { count: current.count + 1, value: current.value + appointment.price });
            return groups;
          }, new Map());
          const rows = Array.from(grouped, ([label, totals]) => ({ label, ...totals })).sort((left, right) => right.count - left.count || left.label.localeCompare(right.label, "pt-BR"));
          const maximumCount = Math.max(1, ...rows.map(row => row.count));
          return rows.map(row => ({
            ...row,
            share: statisticalAppointments.length ? row.count / statisticalAppointments.length * 100 : 0,
            barWidth: row.count / maximumCount * 100,
          }));
        };
        const statusBreakdown = buildStatisticsBreakdown(appointment => appointmentQueueStatusLabel(appointment.status));
        const specialtyBreakdown = buildStatisticsBreakdown(appointment => specialtyFromDetail(appointment.detail));
        const professionalBreakdown = buildStatisticsBreakdown(appointment => registeredStatisticsProfessional(appointment) || "Sem cadastro correspondente");
        const planBreakdown = buildStatisticsBreakdown(appointment => appointment.plan);
        const sourceBreakdown = buildStatisticsBreakdown(appointment => { const patient = patients.find(item => appointment.patientId ? item.id === appointment.patientId : normalizeLookupValue(item.name) === normalizeLookupValue(appointment.patient)); return patient?.acquisitionSource || (patient?.googleAdOrigin === "Sim" ? "Google" : "Não informado"); });
        const recentStatisticalAppointments = [...statisticalAppointments]
          .sort((left, right) => right.date.localeCompare(left.date) || right.time.localeCompare(left.time))
          .slice(0, 12);
        const statisticsPeriodLabel = statisticsStartDate || statisticsEndDate
          ? `${statisticsStartDate ? formatDate(statisticsStartDate) : "Início dos registros"} a ${statisticsEndDate ? formatDate(statisticsEndDate) : "Hoje"}`
          : "Todo o histórico disponível";
        const setStatisticsPeriod = (startDate: string, endDate: string) => {
          setStatisticsStartDate(startDate);
          setStatisticsEndDate(endDate);
        };
        const clearStatisticsFilters = () => {
          setStatisticsStartDate("");
          setStatisticsEndDate("");
          setStatisticsProfessional("");
          setStatisticsSpecialty("");
          setStatisticsPlan("");
          setStatisticsStatus("");
        };
        const renderBreakdown = (title: string, subtitle: string, rows: ReturnType<typeof buildStatisticsBreakdown>) => <section className="consultation-statistics-breakdown"><header><div><h3>{title}</h3><p>{subtitle}</p></div><span>{rows.length} categoria(s)</span></header><div>{rows.length ? rows.map(row => <article key={row.label}><div><b>{row.label}</b><span>{row.count} consulta(s) • {row.share.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</span></div><strong>{money(row.value)}</strong><i><span style={{ width: `${row.barWidth}%` }} /></i></article>) : <div className="empty-state">Nenhum dado disponível para os filtros selecionados.</div>}</div></section>;
        const today = currentLocalDateKey();
        return <section className="panel module-panel config-manager consultation-statistics">
          <div className="config-manager-head"><button className="secondary" data-module-back onClick={() => setSelectedSetting(null)}>← Voltar</button><div><h2>Estatísticas das consultas</h2><p>Analise volume, situação, comparecimento, valores, especialidades, profissionais e convênios.</p></div><button className="secondary" onClick={() => window.print()}>▣ Imprimir relatório</button></div>
          <div className="consultation-statistics-period"><div><small>PERÍODO ANALISADO</small><b>{statisticsPeriodLabel}</b><span>{statisticalAppointments.length} consulta(s) encontrada(s)</span></div><nav aria-label="Períodos rápidos"><button type="button" onClick={() => setStatisticsPeriod(today, today)}>Hoje</button><button type="button" onClick={() => setStatisticsPeriod(`${today.slice(0, 7)}-01`, today)}>Este mês</button><button type="button" onClick={() => setStatisticsPeriod(addDays(today, -29), today)}>Últimos 30 dias</button><button type="button" onClick={() => setStatisticsPeriod("", "")}>Todo o histórico</button></nav></div>
          <div className="consultation-statistics-filters"><label>Data inicial<input type="date" value={statisticsStartDate} max={statisticsEndDate || undefined} onChange={event => setStatisticsStartDate(event.target.value)} /></label><label>Data final<input type="date" value={statisticsEndDate} min={statisticsStartDate || undefined} onChange={event => setStatisticsEndDate(event.target.value)} /></label><label>Profissional<select value={selectedStatisticsProfessional} onChange={event => setStatisticsProfessional(event.target.value)}><option value="">Todos os profissionais</option>{statisticsProfessionals.map(professional => <option key={professional}>{professional}</option>)}</select></label><label>Especialidade<select value={statisticsSpecialty} onChange={event => setStatisticsSpecialty(event.target.value)}><option value="">Todas as especialidades</option>{statisticsSpecialties.map(specialty => <option key={specialty}>{specialty}</option>)}</select></label><label>Convênio<select value={statisticsPlan} onChange={event => setStatisticsPlan(event.target.value)}><option value="">Todos os convênios</option>{statisticsPlans.map(plan => <option key={plan}>{plan}</option>)}</select></label><label>Status<select value={statisticsStatus} onChange={event => setStatisticsStatus(event.target.value)}><option value="">Todos os status</option>{statisticsStatuses.map(status => <option key={status}>{status}</option>)}</select></label><button className="secondary" type="button" onClick={clearStatisticsFilters}>Limpar filtros</button></div>
          <div className="consultation-statistics-metrics">
            <article><small>TOTAL DE CONSULTAS</small><b>{statisticalAppointments.length}</b><span>{uniquePatients} paciente(s) diferente(s)</span></article>
            <article className="metric-positive"><small>ATENDIDAS</small><b>{attendedAppointments.length}</b><span>{attendanceRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% de comparecimento</span></article>
            <article className="metric-progress"><small>AGENDADAS / EM FLUXO</small><b>{appointmentsInFlow.length}</b><span>Ainda não finalizadas</span></article>
            <article className="metric-warning"><small>FALTAS</small><b>{absentAppointments.length}</b><span>{absenceRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% entre atendidas e faltas</span></article>
            <article className="metric-muted"><small>DESMARCADAS</small><b>{canceledAppointments.length}</b><span>{cancellationRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% do total</span></article>
            <article><small>VALOR PREVISTO</small><b>{money(expectedValue)}</b><span>Exclui consultas desmarcadas</span></article>
            <article className="metric-positive"><small>VALOR RECEBIDO</small><b>{money(receivedValue)}</b><span>Consultas atendidas e pagas</span></article>
            <article className="metric-warning"><small>PENDENTE DE RECEBIMENTO</small><b>{money(pendingValue)}</b><span>Ticket médio atendido: {money(averageTicket)}</span></article>
          </div>
          <div className="consultation-statistics-changes" aria-label="Estatísticas de alterações das consultas"><article><small>CANCELAMENTOS PELO PACIENTE</small><b>{changeStatistics.cancellationsByPatient}</b></article><article><small>CANCELAMENTOS PELA CLÍNICA</small><b>{changeStatistics.cancellationsByClinic}</b></article><article><small>REMARCAÇÕES PELO PACIENTE</small><b>{changeStatistics.reschedulesByPatient}</b></article><article><small>REMARCAÇÕES PELA CLÍNICA</small><b>{changeStatistics.reschedulesByClinic}</b></article></div>
          <div className="consultation-statistics-grid">{renderBreakdown("Consultas por status", "Distribuição das etapas do atendimento.", statusBreakdown)}{renderBreakdown("Consultas por especialidade", "Volume e valor agendado por área.", specialtyBreakdown)}{renderBreakdown("Consultas por profissional", "Produção registrada por profissional.", professionalBreakdown)}{renderBreakdown("Consultas por convênio", "Participação dos convênios e particulares.", planBreakdown)}{renderBreakdown("Origem dos pacientes", "Consultas por canal de captação informado no cadastro.", sourceBreakdown)}</div>
          <section className="consultation-statistics-table"><header><div><h3>Consultas do período</h3><p>Últimos 12 registros encontrados após a aplicação dos filtros.</p></div><span>{statisticalAppointments.length} registro(s)</span></header><div className="table-wrap"><table><thead><tr><th>DATA</th><th>PACIENTE</th><th>PROFISSIONAL</th><th>ESPECIALIDADE</th><th>CONVÊNIO</th><th>STATUS</th><th>VALOR</th></tr></thead><tbody>{recentStatisticalAppointments.map(appointment => <tr key={appointmentKey(appointment)}><td><b>{formatDate(appointment.date)}</b><small>{appointment.time}</small></td><td>{appointment.patient}</td><td>{professionalFromDetail(appointment.detail)}</td><td>{appointment.aestheticService || specialtyFromDetail(appointment.detail)}</td><td>{appointment.plan}</td><td><Status tone={appointmentStatusTone(appointment.status)}>{appointmentQueueStatusLabel(appointment.status)}</Status></td><td><b>{money(appointment.price)}</b></td></tr>)}</tbody></table></div>{!recentStatisticalAppointments.length && <div className="empty-state">Nenhuma consulta corresponde aos filtros selecionados.</div>}</section>
        </section>;
      }
      if (selectedSetting === "Canal de privacidade") {
        const updatePrivacyStatus = async (record: PrivacyRequestRecord, status: PrivacyRequestRecord["status"]) => {
          const previous = record.status;
          setPrivacyRequests(current => current.map(item => item.id === record.id ? { ...item, status } : item));
          try {
            const response = await fetch("/api/privacy-requests", {
              method: "PATCH",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: record.id, status }),
            });
            const result = await response.json() as { error?: string };
            if (!response.ok) throw new Error(result.error || "Não foi possível atualizar a solicitação.");
            flash(`Protocolo ${record.protocol} atualizado para ${status}.`);
          } catch (error) {
            setPrivacyRequests(current => current.map(item => item.id === record.id ? { ...item, status: previous } : item));
            flash(error instanceof Error ? error.message : "Não foi possível atualizar a solicitação.");
          }
        };
        return <section className="panel module-panel config-manager privacy-admin">
          <div className="config-manager-head"><button className="secondary" data-module-back onClick={() => setSelectedSetting(null)}>← Voltar</button><div><h2>Canal de privacidade</h2><p>Acompanhe solicitações dos titulares, registre o andamento e preserve o protocolo de cada atendimento.</p></div><a className="secondary" href="/privacidade" target="_blank" rel="noreferrer">Abrir canal público ↗</a></div>
          <div className="backup-security-note"><b>Acesso restrito</b><span>As mensagens podem conter dados pessoais e são visíveis somente ao administrador. Confirme a identidade antes de fornecer cópias, corrigir ou eliminar informações.</span></div>
          {privacyRequestsBusy ? <div className="empty-state">Carregando solicitações de privacidade…</div> : privacyRequests.length ? <div className="privacy-admin-list">{privacyRequests.map(record => <article className="privacy-admin-card" key={record.id}>
            <div><small>{record.protocol}</small><b>{record.fullName}</b><span>{record.email}{record.phone ? ` • ${record.phone}` : ""}</span><span>{new Date(record.createdAt).toLocaleString("pt-BR")}</span></div>
            <div className="privacy-admin-message"><small>{record.requestType}</small><b>Solicitação</b><span>{record.message}</span></div>
            <label>Andamento<select value={record.status} onChange={event => void updatePrivacyStatus(record, event.target.value as PrivacyRequestRecord["status"])}><option>Recebida</option><option>Em análise</option><option>Concluída</option><option>Arquivada</option></select></label>
          </article>)}</div> : <div className="empty-state">Nenhuma solicitação registrada. O canal público já está disponível em <b>/privacidade</b>.</div>}
          <div className="form-actions"><a className="secondary" href="/plano-adequacao-lgpd-vivaclin.pdf" target="_blank" rel="noreferrer">Baixar plano LGPD em PDF</a><button className="secondary" disabled={privacyRequestsBusy} onClick={() => void loadPrivacyRequests()}>Atualizar lista</button></div>
        </section>;
      }
      if (selectedSetting === "Backup do banco de dados") {
        const downloadDatabaseBackup = async () => {
          if (backupBusy) return;
          setBackupBusy(true);
          setBackupPassword(null);
          try {
            const response = await fetch("/api/admin/database-backup", {
              method: "POST",
              credentials: "same-origin",
              cache: "no-store",
            });
            if (!response.ok) {
              const body = await response.json().catch(() => null) as { error?: string } | null;
              throw new Error(body?.error || "Não foi possível gerar o backup.");
            }
            const generatedPassword = response.headers.get("X-Vivaclin-Backup-Password");
            if (!generatedPassword) throw new Error("A senha única do backup não foi recebida. Gere uma nova cópia.");
            const blob = await response.blob();
            const signature = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
            if (signature[0] !== 0x50 || signature[1] !== 0x4b || blob.size < 100) {
              throw new Error("O arquivo de backup não foi concluído corretamente. Gere uma nova cópia.");
            }
            const disposition = response.headers.get("Content-Disposition") || "";
            const filename = disposition.match(/filename="([^"]+)"/)?.[1] || `vivaclin-backup-${currentLocalDateKey()}.zip`;
            const downloadUrl = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href = downloadUrl;
            anchor.download = filename;
            document.body.appendChild(anchor);
            anchor.click();
            window.setTimeout(() => {
              anchor.remove();
              URL.revokeObjectURL(downloadUrl);
            }, 60_000);
            setLastBackupAt(new Date().toISOString());
            setBackupPassword(generatedPassword);
            flash("Backup protegido gerado. Copie e guarde a senha exibida nesta tela.");
          } catch (error) {
            flash(error instanceof Error ? error.message : "Não foi possível gerar o backup.");
          } finally {
            setBackupBusy(false);
          }
        };
        return <section className="panel module-panel config-manager database-backup">
          <div className="config-manager-head"><button className="secondary" data-module-back onClick={() => { setBackupPassword(null); setSelectedSetting(null); }}>← Voltar</button><div><h2>Backup do banco de dados</h2><p>Cada cópia recebe uma senha forte, aleatória e exclusiva, exibida somente após o download.</p></div></div>
          <div className="backup-overview">
            <span aria-hidden="true">⇩</span>
            <div><small>ZIP E PLANILHA CRIPTOGRAFADOS</small><h3>Baixar backup com proteção em duas camadas</h3><p>O arquivo ZIP e a planilha Excel interna são protegidos com AES e a mesma senha única. O conteúdo inclui pacientes, consultas, prontuários, configurações, financeiro, usuários, auditoria e solicitações de privacidade.</p></div>
          </div>
          <div className="backup-security-note"><b>Arquivo confidencial</b><span>Somente um administrador autenticado pode gerar o backup. A senha não é fixa, não fica gravada no Manual e não é incluída no arquivo baixado.</span></div>
          <div className="backup-actions">
            <div><b>{lastBackupAt ? "Último backup nesta sessão" : "Nenhum backup gerado nesta sessão"}</b><small>{lastBackupAt ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Sao_Paulo" }).format(new Date(lastBackupAt)) : "Clique no botão ao lado para criar a primeira cópia."}</small></div>
            <button className="primary" disabled={backupBusy} onClick={() => void downloadDatabaseBackup()}>{backupBusy ? "Criptografando backup..." : "⇩ Gerar e baixar backup"}</button>
          </div>
          {backupPassword && <div className="backup-password-reveal" role="status"><small>SENHA ÚNICA DESTE BACKUP</small><b>{backupPassword}</b><span>Copie agora e guarde separadamente do arquivo. Ao fechar esta informação, a senha não poderá ser recuperada; nesse caso, gere um novo backup.</span><div><button className="secondary" onClick={() => void navigator.clipboard.writeText(backupPassword)}>Copiar senha</button><button className="secondary" onClick={() => setBackupPassword(null)}>Entendi, ocultar</button></div></div>}
          {currentRole === "Master" && <><ClinicalRelinkPanel patients={patients} initialQuery={globalPatientQuery} initialPatientKey={globalPatientKey} /><details className="backup-guidance"><summary>Importar backup completo por período</summary><BackupRestorePanel /></details></>}
          <div className="backup-guidance"><h3>Como abrir corretamente</h3><p>Use um aplicativo compatível com ZIP AES, como 7-Zip ou WinRAR, informe a senha única para extrair e repita a mesma senha quando o Excel solicitar a abertura da planilha.</p><p>Mantenha a senha em local diferente do arquivo, limite o acesso e teste periodicamente a restauração. O download não altera nem apaga os dados do sistema.</p></div>
        </section>;
      }
      if (selectedSetting === "Valores e descontos") {
        const planOptions = uniqueNormalizedValues(pricingRules.map(rule => rule.plan)).sort((a, b) => a.localeCompare(b, "pt-BR"));
        const specialtyOptions = uniqueNormalizedValues(pricingRules.map(rule => rule.specialty)).sort((a, b) => a.localeCompare(b, "pt-BR"));
        const pricingProfessionals = uniqueNormalizedValues([
          ...professionals.map(item => item.name),
          ...pricingRules.flatMap(rule => rule.professional ? [rule.professional] : []),
        ]).sort((a, b) => a.localeCompare(b, "pt-BR"));
        const pricingAreaProfessional = professionals.find(item => item.active && item.name === pricingDraft.professional && professionalServesSpecialty(item, "Esteticista"));
        const servicesForPrices = pricingDraft.professional && !pricingAreaProfessional ? [] :
          aestheticServices(configItems["Especialidades"] || [], pricingAreaProfessional?.id, true);
        const serviceName = (key: string) => (configItems["Especialidades"] || [])
          .find(item => (item.aestheticService?.id || item.name) === key)?.name || key;
        const serviceFilters = [...new Set(pricingRules.flatMap(rule => rule.service ? [rule.service] : []))];
        const conflictingPricingIds = activePricingConflictIds(pricingRules);
        const visiblePricingRules = pricingRules.filter(rule => pricingRuleMatchesFilters(rule, pricingFilters))
          .sort((left, right) => Number(right.id === recentPricingRuleId) - Number(left.id === recentPricingRuleId));
        const updatePricingFilter = (field: keyof typeof pricingFilters, value: string) =>
          setPricingFilters(current => ({ ...current, [field]: value }));
        const pricingMessage = (message: string, kind: "success" | "error" = "error") => {
          setPricingFeedback({ kind, message });
          flash(message);
        };
        const resetPricingDraft = () => {
          setPricingDraft({ plan: activePlans[0] || "Particular", specialty: "Clínico Geral", mode: "fixed", value: 0, startsOn: currentLocalDateKey() });
          setEditingPricingRuleId(null);
        };
        const persistPricingRules = async (nextRules: PricingRule[]) => {
          if (pricingSaveInFlight.current) return false;
          if (!isAdministrativeRole(currentRole)) {
            pricingMessage("Somente o administrador pode alterar as regras de preço.");
            return false;
          }
          pricingSaveInFlight.current = true;
          setPricingSaveBusy(true);
          setPricingFeedback(null);
          try {
            await persistClinicState({ pricingRules: nextRules });
            setPricingRules(nextRules);
            return true;
          } catch (error) {
            pricingMessage(error instanceof Error ? error.message : "Não foi possível gravar a regra de preço.");
            return false;
          } finally {
            pricingSaveInFlight.current = false;
            setPricingSaveBusy(false);
          }
        };
        const revealPricingRule = (rule: PricingRule) => {
          setRecentPricingRuleId(rule.id);
          setPricingFilters(current => pricingFiltersAfterSave(current, rule));
        };
        const savePricingRule = async () => {
          if (pricingSaveInFlight.current) return;
          setPricingFeedback(null);
          if (!pricingDraft.plan || !Number.isFinite(pricingDraft.value) || pricingDraft.value < 0) return pricingMessage("Informe o convênio e um valor válido para a regra.");
          if (!pricingDraft.startsOn || !isPricingDate(pricingDraft.startsOn)) return pricingMessage("Informe a data de início da vigência.");
          if (pricingDraft.mode === "discount" && pricingDraft.value > 100) return pricingMessage("O desconto não pode ser superior a 100%.");
          const existing = pricingRules.find(rule => rule.id === editingPricingRuleId);
          const isAestheticRule = isAestheticSpecialty(pricingDraft.specialty);
          if (pricingDraft.service && (!isAestheticRule || !servicesForPrices.some(service => aestheticServiceKey(service) === pricingDraft.service)) && existing?.service !== pricingDraft.service) {
            return pricingMessage("Selecione um serviço ativo vinculado ao profissional.");
          }
          const privateAdjustment = !isAestheticRule && normalizeLookupValue(pricingDraft.plan) === "particular";
          const bookingAdjustment = privateAdjustment && isBookingAdjustmentSpecialty(pricingDraft.specialty);
          const patientRegisteredFrom = bookingAdjustment ? pricingDraft.patientRegisteredFrom || undefined : undefined;
          if (patientRegisteredFrom && !isPricingDate(patientRegisteredFrom)) return pricingMessage("Informe uma data válida de cadastro do paciente.");
          if (privateAdjustment && pricingDraft.mode !== "fixed") return pricingMessage("Informe um valor fixo. Conceda descontos individuais na Marcação de Consulta.");
          try {
            const result = savePricingRuleChange(pricingRules, {
              ...pricingDraft,
              privateAdjustment: privateAdjustment || undefined,
              bookingAdjustment: bookingAdjustment || undefined,
              patientRegisteredFrom,
            }, editingPricingRuleId, () => "preco-" + crypto.randomUUID());
            if (!result.ok) {
              if (result.reason === "duplicate") {
                setRecentPricingRuleId(null);
                setPricingFilters({ ...emptyPricingRuleFilters(), plan: pricingDraft.plan, specialty: pricingDraft.specialty, status: "active", startsOn: pricingDraft.startsOn });
              }
              return pricingMessage(result.reason === "missing"
                ? "A regra em edição não foi localizada. Reabra a configuração antes de salvar."
                : "Já existe outra regra ATIVA com estes critérios e vigência. A lista mostra as regras ativas desta data; inative ou edite a conflitante. Regras inativas não impedem novo cadastro.");
            }
            if (!await persistPricingRules(result.rules)) return;
            revealPricingRule(result.rule);
            resetPricingDraft();
            pricingMessage((existing ? "Alteração salva." : "Nova regra adicionada.") + " Vigência: " + formatDate(result.rule.startsOn || "") + ".", "success");
          } catch (error) {
            pricingMessage(error instanceof Error ? error.message : "Não foi possível adicionar a regra.");
          }
        };
        const changePricingRuleStatus = async (rule: PricingRule) => {
          if (pricingSaveInFlight.current) return;
          const result = setPricingRuleActive(pricingRules, rule.id, !rule.active);
          if (!result.ok) return pricingMessage(result.reason === "duplicate" ? "Já existe outra regra ativa com os mesmos critérios e vigência. Revise as regras antes de ativar." : "Regra não localizada.");
          if (!await persistPricingRules(result.rules)) return;
          revealPricingRule(result.rule);
          pricingMessage(rule.active ? "Regra inativada. Ela não será utilizada nas novas marcações e pode ser excluída." : "Regra ativada.", "success");
        };
        const deletePricingRule = async (rule: PricingRule) => {
          if (pricingSaveInFlight.current || !isAdministrativeRole(currentRole)) return;
          const result = deleteInactivePricingRule(pricingRules, rule.id);
          if (!result.ok) return pricingMessage(result.reason === "last" ? "Mantenha pelo menos uma regra no catálogo para preservar a configuração." :
            result.reason === "active" ? "Inative a regra antes de excluí-la." : result.reason === "ambiguous" ? "Há registros com o mesmo identificador. Não foi possível excluir com segurança." : "Regra não localizada.");
          const detail = [rule.plan, rule.specialty, rule.professional || "Todos os profissionais",
            rule.mode === "fixed" ? money(rule.value) : rule.value + "% de desconto",
            rule.startsOn ? "Vigência: " + formatDate(rule.startsOn) : "Sem data de início",
            rule.patientRegisteredFrom ? "Cadastro desde: " + formatDate(rule.patientRegisteredFrom) : "Sem restrição de cadastro"].join(" • ");
          if (!window.confirm("Excluir definitivamente esta regra INATIVA?\n\n" + detail + "\n\nOs valores das consultas já registradas não serão alterados. Esta exclusão não pode ser desfeita pela tela.")) return;
          if (!await persistPricingRules(result.rules)) return;
          if (editingPricingRuleId === rule.id) resetPricingDraft();
          if (recentPricingRuleId === rule.id) setRecentPricingRuleId(null);
          pricingMessage("Regra inativa excluída com sucesso.", "success");
        };
        return <section className="panel module-panel config-manager structured-config">
          <div className="config-manager-head"><button className="secondary" data-module-back disabled={pricingSaveBusy} onClick={() => { if ((editingPricingRuleId || pricingDraft.value !== 0) && !window.confirm("Descartar alterações não salvas?")) return; resetPricingDraft(); setPricingFeedback(null); setRecentPricingRuleId(null); setSelectedSetting(null); }}>← Voltar</button><div><h2>Valores e descontos</h2><p>Defina o preço por convênio, especialidade, profissional e início de vigência. A data da consulta determina a regra aplicada. Revisão 9.7.27.</p></div></div>
          <div className="config-impact"><div><small>REGRAS ATIVAS</small><strong>{pricingRules.filter(rule => rule.active).length}</strong></div><p>A regra da especialidade tem prioridade sobre a regra geral. Dentro da mesma especialidade ou escopo geral, a regra do profissional tem prioridade. Entre regras de mesmo escopo, prevalece a vigência mais recente; na mesma data, a condição de cadastro mais específica elegível tem prioridade. O desconto percentual utiliza a tabela particular vigente na data da consulta ou serviço. Valores fixos não sofrem reajuste automático.</p></div>
          <div className="structured-config-form pricing-rule-form">
            <label>Convênio<select value={pricingDraft.plan} onChange={event => setPricingDraft(current => ({ ...current, plan: event.target.value }))}>{(configItems["Convênios"] || []).map(item => <option key={item.name} value={item.name}>{item.name}{item.active ? "" : " (inativo)"}</option>)}</select></label>
            <label>Especialidade<select value={pricingDraft.specialty} onChange={event => setPricingDraft(current => ({ ...current, specialty: event.target.value as PricingSpecialty, service: undefined }))}><option>Especialidades médicas</option>{(Object.keys(consultationRules) as Specialty[]).map(specialty => <option key={specialty}>{specialty}</option>)}</select></label>
            <label>Profissional<select value={pricingDraft.professional || ""} onChange={event => setPricingDraft(current => ({ ...current, professional: event.target.value, service: undefined }))}><option value="">Todos os profissionais</option>{pricingProfessionals.map(name => <option key={name}>{name}</option>)}</select></label>
            {isAestheticSpecialty(pricingDraft.specialty) && <label>Serviço de Estética<select value={pricingDraft.service ?? ""} onChange={event => setPricingDraft(current => ({ ...current, service: event.target.value || undefined }))}>
              <option value="">Todos os serviços</option>
              {pricingDraft.service && !servicesForPrices.some(service => aestheticServiceKey(service) === pricingDraft.service) && <option value={pricingDraft.service}>{serviceName(pricingDraft.service)} (histórico)</option>}
              {servicesForPrices.map(service => <option key={aestheticServiceKey(service)} value={aestheticServiceKey(service)}>{service.name}</option>)}
            </select></label>}
            <label>Tipo da regra<select value={pricingDraft.mode} onChange={event => setPricingDraft(current => ({ ...current, mode: event.target.value as PricingRule["mode"] }))}><option value="fixed">Valor fixo</option><option value="discount">Desconto percentual</option></select></label>
            <label>{pricingDraft.mode === "fixed" ? "Valor da consulta (R$)" : "Desconto (%)"}<input type="number" min="0" max={pricingDraft.mode === "discount" ? 100 : undefined} step="0.01" value={pricingDraft.value || ""} onChange={event => setPricingDraft(current => ({ ...current, value: Number(event.target.value) }))} placeholder={pricingDraft.mode === "fixed" ? "0,00" : "0"} /></label>
            <label>{normalizeLookupValue(pricingDraft.plan) === "particular" && isBookingAdjustmentSpecialty(pricingDraft.specialty) ? "Consultas a partir de" : "Vigente a partir de"}<input type="date" value={pricingDraft.startsOn || ""} onChange={event => setPricingDraft(current => ({ ...current, startsOn: event.target.value }))} required /></label>
            {normalizeLookupValue(pricingDraft.plan) === "particular" && isBookingAdjustmentSpecialty(pricingDraft.specialty) && <label>Cadastro original a partir de<input type="date" value={pricingDraft.patientRegisteredFrom || ""} onChange={event => setPricingDraft(current => ({ ...current, patientRegisteredFrom: event.target.value }))} /><small>Deixe em branco para aplicar a qualquer data de cadastro.</small></label>}
            <div className="structured-form-actions">{editingPricingRuleId && <button type="button" className="secondary" disabled={pricingSaveBusy} onClick={() => { resetPricingDraft(); setPricingFeedback(null); }}>Cancelar edição</button>}<button type="button" className="primary" disabled={pricingSaveBusy} onClick={() => void savePricingRule()}>{pricingSaveBusy ? "Gravando..." : editingPricingRuleId ? "Salvar alteração" : "＋ Adicionar regra"}</button></div>
            {pricingFeedback && <div className={`pricing-feedback pricing-feedback-${pricingFeedback.kind}`} role={pricingFeedback.kind === "error" ? "alert" : "status"}>{pricingFeedback.message}</div>}
          </div>
          <section className="pricing-list-filters" aria-labelledby="pricing-list-filters-title">
            <h3 id="pricing-list-filters-title">Filtrar regras cadastradas</h3>
            <div className="form-grid">
              <label>Convênio<select value={pricingFilters.plan} onChange={event => updatePricingFilter("plan", event.target.value)}><option value="">Todos os convênios</option>{planOptions.map(plan => <option key={plan}>{plan}</option>)}</select></label>
              <label>Especialidade<select value={pricingFilters.specialty} onChange={event => updatePricingFilter("specialty", event.target.value)}><option value="">Todas as especialidades</option>{specialtyOptions.map(specialty => <option key={specialty}>{specialty}</option>)}</select></label>
              <label>Profissional<select value={pricingFilters.professional} onChange={event => updatePricingFilter("professional", event.target.value)}><option value="">Todas as regras</option><option value="__general__">Regras para todos os profissionais</option>{pricingProfessionals.map(name => <option key={name}>{name}</option>)}</select></label>
              <label>Serviço de Estética<select value={pricingFilters.service} onChange={event => updatePricingFilter("service", event.target.value)}><option value="">Todos os serviços</option>{serviceFilters.map(key => <option key={key} value={key}>{serviceName(key)}</option>)}</select></label>
              <label>Tipo da regra<select value={pricingFilters.mode} onChange={event => updatePricingFilter("mode", event.target.value)}><option value="">Todos os tipos</option><option value="fixed">Valor fixo</option><option value="discount">Desconto percentual</option></select></label>
              <label>Status<select value={pricingFilters.status} onChange={event => updatePricingFilter("status", event.target.value)}><option value="">Todos os status</option><option value="active">Ativas</option><option value="inactive">Inativas</option></select></label>
              <label>Data de início da vigência<input type="date" value={pricingFilters.startsOn} onChange={event => updatePricingFilter("startsOn", event.target.value)} /></label>
            </div>
            <div className="pricing-filter-summary">
              <span role="status">{visiblePricingRules.length} de {pricingRules.length} regras exibidas</span>
              <button type="button" className="secondary" disabled={!Object.values(pricingFilters).some(Boolean)} onClick={() => setPricingFilters(emptyPricingRuleFilters())}>Limpar filtros</button>
            </div>
          </section>
          {conflictingPricingIds.size > 0 && <div className="workflow-rule" role="status"><b>Regras ativas com critérios idênticos</b><span>{conflictingPricingIds.size} regras precisam de revisão. Até a regularização, em caso de empate, permanece a primeira regra na ordem cadastrada. Nenhuma regra foi excluída automaticamente.</span></div>}
          {visiblePricingRules.length === 0 && <div className="empty-state">Nenhuma regra corresponde aos filtros.</div>}
          <div className="structured-config-list pricing-rule-list">{visiblePricingRules.map(rule => <article key={rule.id} className={`${rule.active ? "" : "inactive"}${rule.id === recentPricingRuleId ? " pricing-rule-recent" : ""}`}>
            <div className="pricing-rule-content"><b>{rule.plan}</b><span>{rule.specialty}</span>{rule.service && <small>{serviceName(rule.service)}</small>}<small>{rule.professional || "Todos os profissionais"}</small><small>{rule.mode === "fixed" ? money(rule.value) : `${rule.value}% de desconto sobre a tabela particular`}</small><small>{rule.startsOn ? (rule.bookingAdjustment ? "Consultas a partir de " : "Vigente a partir de ") + formatDate(rule.startsOn) : "Regra sem data de início"}</small>{rule.patientRegisteredFrom && <small>Cadastros a partir de {formatDate(rule.patientRegisteredFrom)}</small>}{conflictingPricingIds.has(rule.id) && <small><b>Conflito: critérios idênticos aos de outra regra ativa</b></small>}</div>
            <Status tone={rule.active ? "green" : "gray"}>{rule.active ? "Ativa" : "Inativa"}</Status>
            <div className="pricing-row-actions">
              <button type="button" className="secondary" disabled={pricingSaveBusy} onClick={() => { setPricingFeedback(null); setEditingPricingRuleId(rule.id); setPricingDraft({ plan: rule.plan, specialty: rule.specialty, professional: rule.professional, service: rule.service, mode: rule.mode, value: rule.value, startsOn: rule.startsOn || currentLocalDateKey(), patientRegisteredFrom: rule.patientRegisteredFrom }); }}>Editar</button>
              <button type="button" className="action" disabled={pricingSaveBusy} onClick={() => void changePricingRuleStatus(rule)}>{rule.active ? "Inativar" : "Ativar"}</button>
              {rule.active === false && isAdministrativeRole(currentRole) && <button type="button" className="secondary pricing-delete-button" disabled={pricingSaveBusy} onClick={() => void deletePricingRule(rule)}>Excluir</button>}
            </div>
          </article>)}</div>
        </section>;
      }
      if (selectedSetting === "Repasses profissionais") {
        const resetTransferDraft = () => {
          setTransferDraft({ professional: "Todos os profissionais", specialty: "Psicologia", mode: "percentage", value: 20 });
          setEditingTransferRuleId(null);
        };
        const saveTransferRule = () => {
          if (!transferDraft.professional || transferDraft.value < 0) return flash("Informe o profissional e um valor válido para o repasse.");
          if (transferDraft.mode === "percentage" && transferDraft.value > 100) return flash("O percentual de repasse não pode ser superior a 100%.");
          const duplicate = transferRules.some(rule => rule.id !== editingTransferRuleId && rule.professional === transferDraft.professional && rule.specialty === transferDraft.specialty);
          if (duplicate) return flash("Já existe uma regra para este profissional e especialidade. Edite a regra existente.");
          const savedRule: ProfessionalTransferRule = { id: editingTransferRuleId || `repasse-${Date.now()}`, ...transferDraft, active: true };
          setTransferRules(current => editingTransferRuleId ? current.map(rule => rule.id === editingTransferRuleId ? { ...rule, ...savedRule, active: rule.active } : rule) : [...current, savedRule]);
          resetTransferDraft();
          flash("Regra de repasse salva e aplicada ao cálculo financeiro.");
        };
        return <section className="panel module-panel config-manager structured-config">
          <div className="config-manager-head"><button className="secondary" data-module-back onClick={() => { if ((editingTransferRuleId || transferDraft.value !== 20) && !window.confirm("Descartar alterações não salvas?")) return; resetTransferDraft(); setSelectedSetting(null); }}>← Voltar</button><div><h2>Repasses profissionais</h2><p>Configure percentuais ou valores fixos por profissional e especialidade.</p></div></div>
          <div className="config-impact"><div><small>REGRAS ATIVAS</small><strong>{transferRules.filter(rule => rule.active).length}</strong></div><p>A regra específica do profissional tem prioridade. O repasse previsto é mostrado no agendamento e consolidado no Financeiro após a finalização.</p></div>
          <div className="structured-config-form">
            <label>Profissional<select value={transferDraft.professional} onChange={event => setTransferDraft(current => ({ ...current, professional: event.target.value }))}><option>Todos os profissionais</option>{professionals.map(professional => <option key={professional.id} value={professional.name}>{professional.name}{professional.active ? "" : " (inativo)"}</option>)}</select></label>
            <label>Especialidade<select value={transferDraft.specialty} onChange={event => setTransferDraft(current => ({ ...current, specialty: event.target.value as TransferSpecialty }))}><option>Todas as especialidades</option>{(Object.keys(consultationRules) as Specialty[]).map(specialty => <option key={specialty}>{specialty}</option>)}</select></label>
            <label>Forma do repasse<select value={transferDraft.mode} onChange={event => setTransferDraft(current => ({ ...current, mode: event.target.value as ProfessionalTransferRule["mode"] }))}><option value="percentage">Percentual da consulta</option><option value="fixed">Valor fixo por consulta</option></select></label>
            <label>{transferDraft.mode === "percentage" ? "Percentual (%)" : "Valor por consulta (R$)"}<input type="number" min="0" max={transferDraft.mode === "percentage" ? 100 : undefined} step="0.01" value={transferDraft.value || ""} onChange={event => setTransferDraft(current => ({ ...current, value: Number(event.target.value) }))} /></label>
            <div className="structured-form-actions">{editingTransferRuleId && <button className="secondary" onClick={resetTransferDraft}>Cancelar edição</button>}<button className="primary" onClick={saveTransferRule}>{editingTransferRuleId ? "Salvar alteração" : "＋ Adicionar regra"}</button></div>
          </div>
          <div className="structured-config-list">{transferRules.map(rule => <article key={rule.id} className={rule.active ? "" : "inactive"}><div><b>{rule.professional}</b><span>{rule.specialty}</span><small>{rule.professional || "Todos os profissionais"}</small><small>{rule.mode === "percentage" ? `${rule.value}% do valor da consulta` : `${money(rule.value)} por consulta`}</small></div><Status tone={rule.active ? "green" : "gray"}>{rule.active ? "Ativa" : "Inativa"}</Status><button className="secondary" onClick={() => { setEditingTransferRuleId(rule.id); setTransferDraft({ professional: rule.professional, specialty: rule.specialty, mode: rule.mode, value: rule.value }); }}>Editar</button><button className="action" onClick={() => setTransferRules(current => current.map(item => item.id === rule.id ? { ...item, active: !item.active } : item))}>{rule.active ? "Inativar" : "Ativar"}</button></article>)}</div>
        </section>;
      }
      if (selectedSetting === "Intervalos de consulta") {
        const updateConsultationSchedule = (
          specialty: Specialty,
          field: keyof ConsultationSchedule,
          value: string | number,
        ) => {
          const currentSchedule = consultationIntervals[specialty];
          const nextSchedule = {
            ...currentSchedule,
            [field]: field === "intervalMinutes" || field === "returnIntervalMinutes"
              ? Math.max(5, Math.min(240, Math.round(Number(value) / 5) * 5))
              : value,
          } as ConsultationSchedule;
          const availableMinutes = minutesFromTime(nextSchedule.endTime) - minutesFromTime(nextSchedule.startTime);
          if (availableMinutes < 5) return flash("O horário de término deve ser posterior ao início.");
          if (nextSchedule.intervalMinutes > availableMinutes) return flash("O intervalo não pode ser maior que o período de atendimento configurado.");
          if (nextSchedule.returnIntervalMinutes > availableMinutes) return flash("A duração do retorno não pode ser maior que o período de atendimento configurado.");
          setConsultationIntervals(current => ({ ...current, [specialty]: nextSchedule }));
        };
        return <section className="panel module-panel config-manager">
          <div className="config-manager-head"><button className="secondary" data-module-back onClick={() => setSelectedSetting(null)}>← Voltar</button><div><h2>Intervalos de consulta</h2><p>Defina o horário de início, o horário de término e a duração reservada na agenda para cada especialidade. As alterações são aplicadas imediatamente aos novos agendamentos.</p></div></div>
          <div className="interval-settings">{(Object.keys(consultationIntervals) as Specialty[]).map(specialty => {
            const schedule = consultationIntervals[specialty];
            return <article className="interval-setting-row" key={specialty}>
              <span><b>{specialty}</b><small>Duração livre para consulta e retorno</small></span>
              <div className="interval-time-fields">
                <label>Início<input type="time" step="300" value={schedule.startTime} onChange={event => updateConsultationSchedule(specialty, "startTime", event.target.value)} /></label>
                <label>Término<input type="time" step="300" value={schedule.endTime} onChange={event => updateConsultationSchedule(specialty, "endTime", event.target.value)} /></label>
                <label className="interval-minutes-field">Consulta<div><input type="number" min="5" max="240" step="5" value={schedule.intervalMinutes} onChange={event => updateConsultationSchedule(specialty, "intervalMinutes", Number(event.target.value))} /><em>min</em></div></label>
                <label className="interval-minutes-field">Retorno<div><input type="number" min="5" max="240" step="5" value={schedule.returnIntervalMinutes} onChange={event => updateConsultationSchedule(specialty, "returnIntervalMinutes", Number(event.target.value))} /><em>min</em></div></label>
              </div>
            </article>;
          })}</div>
          <div className="form-actions"><button className="secondary" onClick={() => setConsultationIntervals(defaultConsultationIntervals)}>Restaurar padrões</button><button className="primary" onClick={() => void persistClinicState({ consultationIntervals }).then(() => flash("Horários e intervalos atualizados, gravados no banco e aplicados à agenda.")).catch(error => flash(error instanceof Error ? error.message : "Não foi possível salvar os horários."))}>Salvar horários</button></div>
        </section>;
      }
      if (selectedSetting === "Cadastro de profissionais") {
        const closeProfessionalForm = () => { setShowProfessionalForm(false); setEditingProfessionalId(null); setProfessionalForm(emptyProfessional); };
        const editProfessional = (professional: ProfessionalRecord) => {
          const { id, ...form } = professional;
          delete (form as Partial<ProfessionalRecord>).active;
          setProfessionalForm({ ...emptyProfessional, ...form, practiceSpecialty: professional.practiceSpecialty || professional.specialty || "" });
          setEditingProfessionalId(id);
          setShowProfessionalForm(true);
        };
        const saveProfessional = async () => {
          const inventoryFunction = normalizeInventoryClinicFunction(professionalForm.clinicRole);
          if (!professionalForm.name.trim() || !professionalForm.phone.trim()) return flash("Preencha nome e telefone do profissional.");
          if (professionalForm.isDoctor && !professionalHasRegisteredCrm(professionalForm)) return flash("Informe o número do CRM do médico no cadastro profissional.");
          if (!inventoryFunction && !professionalForm.specialty.trim()) return flash("Selecione ao menos uma especialidade de atendimento.");
          if (professionalForm.professionalType === "Funcionário da clínica" && !professionalForm.clinicRole.trim()) return flash("Informe a função exercida pelo funcionário na clínica.");
          if (professionalForm.professionalType === "Prestador de serviço" && !professionalForm.serviceProvided.trim()) return flash("Informe o serviço prestado pelo profissional.");
          const nextProfessionals = editingProfessionalId !== null
            ? professionals.map(item => item.id === editingProfessionalId ? { ...item, ...professionalForm } : item)
            : [...professionals, { id: Date.now(), ...professionalForm, active: true }];
          try {
            await persistClinicState({ professionals: nextProfessionals });
          } catch (error) {
            return flash(error instanceof Error ? error.message : "Não foi possível gravar o profissional no banco.");
          }
          setProfessionals(nextProfessionals);
          flash(editingProfessionalId !== null ? "Cadastro profissional atualizado e gravado no banco." : "Profissional cadastrado e gravado no banco.");
          closeProfessionalForm();
        };
        const field = (label: string, key: keyof typeof emptyProfessional, type = "text", placeholder = "") => <label>{label}<input type={type} value={String(professionalForm[key] ?? "")} placeholder={placeholder} onChange={e => setProfessionalForm(current => ({ ...current, [key]: e.target.value }))} /></label>;
        return <section className="panel module-panel config-manager">
          <div className="config-manager-head"><button className="secondary" data-module-back onClick={() => { if (showProfessionalForm && !window.confirm("Descartar alterações não salvas?")) return; closeProfessionalForm(); setSelectedSetting(null); }}>← Voltar</button><div><h2>Cadastro de profissionais</h2><p>Gerencie os dados pessoais, profissionais e o endereço dos prestadores de serviço.</p></div></div>
          {!showProfessionalForm && <div className="form-actions"><button className="primary" onClick={() => { setProfessionalForm(emptyProfessional); setEditingProfessionalId(null); setShowProfessionalForm(true); }}>＋ Adicionar profissional</button></div>}
          {showProfessionalForm && <div className="inline-patient professional-form">
            <h3>{editingProfessionalId !== null ? "Editar profissional" : "Novo profissional"}</h3>
            <h4>Dados pessoais</h4><div className="form-grid">{field("Nome completo *", "name")}{field("CPF", "cpf")}{field("RG", "rg")}{field("Data de nascimento", "birthDate", "date")}{field("Telefone *", "phone", "tel")}{field("E-mail", "email", "email")}</div>
            <h4>Dados profissionais</h4><div className="form-grid"><label>Categoria profissional *<select value={professionalForm.isDoctor ? "Médico" : "Não Médico"} onChange={e => setProfessionalForm(current => { const isDoctor = e.target.value === "Médico"; return { ...current, isDoctor, council: isDoctor ? current.council || "CRM/MG" : /^CRM/i.test(current.council) ? "" : current.council }; })}><option>Não Médico</option><option>Médico</option></select></label><label>Tipo de profissional *<select value={professionalForm.professionalType} onChange={e => setProfessionalForm(current => ({ ...current, professionalType: e.target.value as ProfessionalRecord["professionalType"], clinicRole: "", serviceProvided: "" }))}><option>Funcionário da clínica</option><option>Prestador de serviço</option></select></label>{professionalForm.professionalType === "Funcionário da clínica" ? <label>Função na clínica *<select value={professionalForm.clinicRole} onChange={e => setProfessionalForm(current => ({ ...current, clinicRole: e.target.value }))}><option value="">Selecione a função</option><option>Farmácia</option><option>Almoxarifado</option><option>Auxiliar de Enfermagem</option><option>Recepcionista</option><option>Gerente</option><option>Administrativo</option></select></label> : field("Serviço prestado *", "serviceProvided", "text", "Ex.: Consultas de reumatologia")}{field("Conselho profissional", "council", "text", "Ex.: CRM/MG, CRP/MG")}{professionalForm.isDoctor ? field("Número do CRM *", "registration", "text", "Ex.: 12345") : field("Número de registro", "registration")}{field("Graduação", "graduation")}{field("Especializações", "specializations")}<fieldset className="professional-specialty-picker"><legend>Especialidades de atendimento</legend><small>Selecione uma ou mais especialidades atendidas por este profissional. O campo é opcional para Farmácia, Almoxarifado e Auxiliar de Enfermagem.</small><div>{specialtyOptions.map(specialty => <label key={specialty}><input type="checkbox" checked={professionalServesSpecialty(professionalForm, specialty)} onChange={event => setProfessionalForm(current => ({ ...current, specialty: setProfessionalSpecialty(current.specialty, specialty, event.target.checked) }))} /><span>{specialty}</span></label>)}</div></fieldset></div>
            <h4>Endereço</h4><div className="form-grid">{field("CEP", "zipCode")}{field("Logradouro", "street")}{field("Número", "number")}{field("Complemento", "complement")}{field("Bairro", "neighborhood")}{field("Cidade", "city")}{field("UF", "state")}</div>
            <div className="form-actions"><button className="secondary" onClick={closeProfessionalForm}>Cancelar</button><button className="primary" onClick={() => void saveProfessional()}>Salvar profissional</button></div>
          </div>}
          {!showProfessionalForm && <div className="config-list">{professionals.map(professional => { const accessScope = medicalRecordAccessScope(professional); const accessLabel = accessScope === "all" ? "Médico/Psicólogo • Acesso clínico integral" : accessScope === "assigned" ? "Não Médico • Acesso somente aos próprios registros de Esteticista" : "Não Médico • Sem acesso aos prontuários"; return <div key={professional.id}><div><b>{professional.name}</b><small>{accessLabel}</small><small>{professional.professionalType} • {professional.professionalType === "Funcionário da clínica" ? professional.clinicRole || "Função não informada" : professional.serviceProvided || "Serviço não informado"}</small><small>{professional.specialty} • {professional.council || "Sem conselho"}{professional.registration ? ` ${professional.registration}` : ""}</small><small>{professional.phone || "Telefone não informado"} • {professional.city || "Endereço não informado"}{professional.state ? `/${professional.state}` : ""}</small></div><Status tone={professional.active ? "green" : "gray"}>{professional.active ? "Ativo" : "Inativo"}</Status><button className="secondary" onClick={() => editProfessional(professional)}>Editar</button><button className="action" onClick={() => { setProfessionals(current => current.map(item => item.id === professional.id ? { ...item, active: !item.active } : item)); flash(`${professional.name} foi ${professional.active ? "inativado" : "ativado"}.`); }}>{professional.active ? "Inativar" : "Ativar"}</button></div>; })}</div>}
        </section>;
      }
      const settingIsEditable = ["Valores e descontos", "Especialidades", "Convênios", "Tipos de consulta", "Modalidades de atendimento", "Como conheceu a clínica?", "Cadastro de profissionais"].includes(selectedSetting);
      const addSettingItem = () => {
        if (!newSettingItem.trim()) return flash("Informe o nome ou valor do novo item.");
        if ((configItems[selectedSetting] || []).some(item => item.name.toLocaleLowerCase("pt-BR") === newSettingItem.trim().toLocaleLowerCase("pt-BR"))) return flash("Este item já está cadastrado. Ative ou edite o registro existente.");
        setConfigItems(current => ({...current, [selectedSetting]: [...(current[selectedSetting] || []), {name:newSettingItem.trim(), active:true, ...(selectedSetting === "Convênios" ? { billingMode: newPlanBillingMode } : {})}]}));
        setNewSettingItem("");
        setNewPlanBillingMode("Pagamento na recepção");
        flash(selectedSetting === "Convênios" ? `Convênio incluído com cobrança por ${newPlanBillingMode.toLocaleLowerCase("pt-BR")}.` : `Novo item incluído em ${selectedSetting}.`);
      };
      const saveSettingEdit = async () => {
        if (!editingSettingItem || !editingSettingValue.trim()) return flash("Informe o conteúdo atualizado da regra.");
        if (!isAdministrativeRole(currentRole)) return flash("Somente o administrador pode alterar as configurações.");
        const updatedItems = { ...configItems, [selectedSetting]: configItems[selectedSetting].map(entry => entry.name === editingSettingItem ? { ...entry, name: editingSettingValue.trim(), ...(selectedSetting === "Convênios" ? { billingMode: editingPlanBillingMode } : {}) } : entry) };
        if (selectedSetting === "Convênios") {
          const nextRules = pricingRules.map(rule => rule.plan === editingSettingItem ? { ...rule, plan: editingSettingValue.trim() } : rule);
          try {
            await persistClinicState({ configItems: updatedItems, pricingRules: nextRules });
            setPricingRules(nextRules);
          } catch (error) {
            return flash(error instanceof Error ? error.message : "Não foi possível gravar o convênio.");
          }
        }
        setConfigItems(updatedItems);
        setEditingSettingItem(null); setEditingSettingValue(""); flash(selectedSetting === "Convênios" ? "Informações do convênio atualizadas com sucesso." : "Informação de valor ou desconto atualizada com sucesso.");
      };
      return <section className="panel module-panel config-manager"><div className="config-manager-head"><button className="secondary" data-module-back onClick={() => { if ((newSettingItem.trim() || editingSettingItem || aestheticSettingsDirty) && !window.confirm("Descartar alterações não salvas?")) return; setNewSettingItem(""); setAestheticSettingsDirty(false); setSelectedSetting(null); setEditingSettingItem(null); setEditingSettingValue(""); }}>← Voltar</button><div><h2>{selectedSetting}</h2><p>{selectedSetting === "Valores e descontos" ? "Adicione, edite, ative ou inative as regras de preços e descontos." : selectedSetting === "Convênios" ? "Cadastre convênios e escolha pagamento na Recepção ou faturamento mensal, como no Sindi-Asseio." : "Adicione, ative ou inative os itens desta configuração."}</p></div></div><div className="filters"><input value={newSettingItem} onChange={e => setNewSettingItem(e.target.value)} placeholder={selectedSetting === "Valores e descontos" ? "Ex.: Psicologia — R$ 100,00" : selectedSetting === "Convênios" ? "Nome do novo convênio" : "Digite o novo item"} onKeyDown={e => e.key === "Enter" && addSettingItem()} />{selectedSetting === "Convênios" && <select value={newPlanBillingMode} onChange={e => setNewPlanBillingMode(e.target.value as HealthPlanBillingMode)}><option>Pagamento na recepção</option><option>Faturamento mensal</option></select>}<button className="primary" onClick={addSettingItem}>＋ Adicionar</button></div>{selectedSetting === "Especialidades" && isAdministrativeRole(currentRole) && <AestheticServiceSettings
        items={configItems["Especialidades"] || []}
        professionals={professionals.filter(item => item.active && professionalServesSpecialty(item, "Esteticista"))}
        onChange={items => setConfigItems(current => ({ ...current, Especialidades: items }))}
        onDirty={setAestheticSettingsDirty} />}
        <div className="config-list">{(configItems[selectedSetting] || []).filter(item => !item.aestheticService).map(item => <div key={item.name} className={editingSettingItem === item.name ? "config-editing" : ""}>{editingSettingItem === item.name ? <div className="config-edit-field"><label>{selectedSetting === "Convênios" ? "Editar convênio" : "Editar informação"}<input autoFocus value={editingSettingValue} onChange={e => setEditingSettingValue(e.target.value)} onKeyDown={e => e.key === "Enter" && saveSettingEdit()} /></label>{selectedSetting === "Convênios" && <label>Modelo de cobrança<select value={editingPlanBillingMode} onChange={e => setEditingPlanBillingMode(e.target.value as HealthPlanBillingMode)}><option>Pagamento na recepção</option><option>Faturamento mensal</option></select></label>}<small>{selectedSetting === "Convênios" ? "Faturamento mensal aplica o mesmo fechamento usado pelo Sindi-Asseio." : "Altere a descrição, o valor ou o percentual da regra."}</small></div> : <div><b>{item.name}</b><small>{item.active ? "Disponível no sistema" : "Item indisponível"}{selectedSetting === "Convênios" ? ` • ${planBillingMode(configItems["Convênios"] || [], item.name)}` : ""}</small></div>}<Status tone={item.active ? "green" : "gray"}>{item.active ? "Ativo" : "Inativo"}</Status>{settingIsEditable && (editingSettingItem === item.name ? <div className="config-row-actions"><button className="secondary" onClick={() => { setEditingSettingItem(null); setEditingSettingValue(""); }}>Cancelar</button><button className="primary" onClick={saveSettingEdit}>Salvar</button></div> : <button className="secondary" onClick={() => { setEditingSettingItem(item.name); setEditingSettingValue(item.name); setEditingPlanBillingMode(planBillingMode(configItems["Convênios"] || [], item.name)); }}>Editar</button>)}<button className="action" disabled={editingSettingItem === item.name} onClick={() => { setConfigItems(current => ({...current,[selectedSetting]:current[selectedSetting].map(entry => entry.name === item.name ? {...entry,active:!entry.active} : entry)})); flash(`${item.name} foi ${item.active ? "inativado" : "ativado"}.`); }}>{item.active ? "Inativar" : "Ativar"}</button></div>)}</div></section>;
    }
    const settingsSections = [
      { name: "Dados da clínica", icon: "⌂", description: "Cadastre o CNPJ, a razão social, o endereço e os contatos da clínica." },
      { name: "Manual do Sistema", icon: "?", description: `Consulte o passo a passo completo dos módulos, perfis, fluxos e regras operacionais da versão ${APP_RELEASE}.` },
      { name: "Canal de privacidade", icon: "◉", description: "Acompanhe solicitações LGPD, protocolos e o andamento de cada atendimento ao titular." },
      { name: "Estatísticas das consultas", icon: "▥", description: "Consulte indicadores, valores, comparecimento e distribuições por status, profissional, especialidade e convênio." },
      { name: "Cadastro de profissionais", icon: "♙", description: "Cadastre e gerencie os profissionais que prestam serviços à Vivaclin." },
      { name: "Intervalos de consulta", icon: "◷", description: "Configure início, término e intervalo; a agenda identifica automaticamente quando o profissional não atende." },
      { name: "Especialidades", icon: "＋", description: "Adicionar, editar, ativar ou desativar itens desta categoria." },
      { name: "Convênios", icon: "◇", description: "Cadastrar, editar e definir pagamento na Recepção ou faturamento mensal como no Sindi-Asseio." },
      { name: "Tipos de consulta", icon: "▣", description: "Adicionar, editar, ativar ou desativar itens desta categoria." },
      { name: "Modalidades de atendimento", icon: "⌂", description: "Adicionar, editar, ativar ou desativar itens desta categoria." },
      { name: "Como conheceu a clínica?", icon: "◎", description: "Gerencie as opções exibidas no cadastro e usadas nas estatísticas de origem dos pacientes." },
      { name: "Formas de pagamento", icon: "▤", description: "Adicionar, editar, ativar ou desativar itens desta categoria." },
      { name: "Valores e descontos", icon: "R$", description: "Adicionar, editar, ativar ou desativar itens desta categoria." },
      { name: "Taxas financeiras", icon: "%", description: "Adicionar, editar, ativar ou desativar itens desta categoria." },
      { name: "Repasses profissionais", icon: "↗", description: "Adicionar, editar, ativar ou desativar itens desta categoria." },
      { name: "Configuração da auditoria", icon: "◷", description: "Defina as subpastas e os módulos acompanhados pela auditoria administrativa." },
      { name: "Backup do banco de dados", icon: "⇩", description: "Gere e baixe uma cópia completa e confidencial dos dados da clínica." },
    ];
    return <div className="settings-grid">{settingsSections.map(section => <section className={`panel setting${section.name === "Backup do banco de dados" ? " setting-backup" : section.name === "Canal de privacidade" ? " setting-privacy" : section.name === "Estatísticas das consultas" ? " setting-statistics" : section.name === "Manual do Sistema" ? " setting-manual" : ""}`} key={section.name}><span>{section.icon}</span><h2>{section.name}</h2><p>{section.description}</p><button className="secondary" onClick={() => section.name === "Manual do Sistema" ? setView("Manual do Sistema") : setSelectedSetting(section.name)}>{section.name === "Backup do banco de dados" ? "Abrir backup →" : section.name === "Canal de privacidade" ? "Ver solicitações →" : section.name === "Estatísticas das consultas" ? "Abrir painel →" : section.name === "Manual do Sistema" ? "Abrir manual →" : "Gerenciar →"}</button></section>)}</div>;
  }
  if (view === "Auditoria") {
    if (!isAdministrativeRole(currentRole)) return <div className="empty-state">Acesso exclusivo do administrador.</div>;
    const auditFolders = Array.from(new Set([...(configItems["Configuração da auditoria"] || []).filter(item => item.active).map(item => item.name), "Estoque e almoxarifado"]));
    const folderRecords = selectedAuditFolder === "Prontuários"
      ? medicalAudits.map(record => ({ title: record.action, detail: `${record.patient} • ${formatDate(record.consultationDate)} às ${record.consultationTime} • ${record.professionalName}`, user: record.changedBy, when: record.timestamp }))
      : [...(administrativeAudits[selectedAuditFolder] || [])];
    return <section className="panel module-panel audit-module">
      <div className="workflow-rule"><b>Central de auditoria administrativa</b><span>Os registros são organizados por subpastas. A ativação de cada pasta é controlada em Configurações.</span></div>
      <div className="audit-layout"><nav className="audit-folders" aria-label="Subpastas da auditoria">{auditFolders.map(folder => <button className={selectedAuditFolder === folder ? "active" : ""} key={folder} onClick={() => setSelectedAuditFolder(folder)}><span>▤</span><div><b>{folder}</b><small>{folder === "Prontuários" ? medicalAudits.length : (administrativeAudits[folder] || []).length} registro(s)</small></div></button>)}</nav><div className="audit-content"><div className="audit-head"><div><h2>{selectedAuditFolder}</h2><p>Histórico cronológico e não editável das ações deste módulo.</p></div><button className="secondary" onClick={() => flash("Relatório de auditoria preparado para consulta.")}>Gerar relatório</button></div><div className="history-list">{folderRecords.length ? folderRecords.map((record,index) => <article key={`${record.when}-${index}`}><div><b>{record.when} • {record.title}</b><small>{record.detail}</small><small>Responsável: {record.user}</small></div><Status tone="blue">Registrado</Status></article>) : <div className="empty-state">Nenhum registro localizado nesta subpasta.</div>}</div></div></div>
    </section>;
  }
  if (view === "Usuários") {
    const mayManageUsers = isAdministrativeRole(currentRole) || currentRole === "Gerente";
    if (!mayManageUsers) return <div className="empty-state">Seu perfil não possui acesso ao gerenciamento de usuários.</div>;
    const auditUserChange = (title: string, detail: string) => {
      const when = new Date().toLocaleString("pt-BR");
      setAdministrativeAudits(current => ({ ...current, "Usuários e permissões": [{ title, detail: `${detail} • Senha não registrada`, user: currentUser, when }, ...(current["Usuários e permissões"] || [])] }));
    };
    const canSaveUsers = isAdministrativeRole(currentRole);
    const validEmail = (email: string) =>
      /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(email.trim())
      && !email.trim().toLocaleLowerCase("pt-BR").endsWith(".local");
    const updateRemoteAccess = (email: string, changes: { active?: boolean; role?: UserRole }) =>
      fetch("/api/users/access", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, ...changes }),
      }).then(async response => {
        const result = await response.json() as { error?: string };
        if (!response.ok) throw new Error(result.error || "Não foi possível atualizar o usuário.");
        return result;
      });
    const closeUserForm = () => {
      setUserDraft({ name: "", email: "", accessProfile: "Usuário" });
      setEditingUserEmail(null);
      setShowUserForm(false);
    };
    const openNewUser = () => {
      setUserDraft({ name: "", email: "", accessProfile: "Usuário" });
      setEditingUserEmail(null);
      setShowUserForm(true);
    };
    const openEditUser = (user: UserAccount) => {
      setUserDraft({ name: user.name, email: user.email || "", accessProfile: accessProfileForUser(user) });
      setEditingUserEmail(user.email || user.name);
      setShowUserForm(true);
    };
    const saveUser = async () => {
      if (!canSaveUsers) return flash("Somente o Administrador pode salvar usuários.");
      if (userSaveInFlight.current) return;
      if (!userDraft.name.trim()) return flash("Informe o nome do usuário.");
      if (!validEmail(userDraft.email)) return flash("Informe um e-mail válido para o acesso ao sistema.");
      const email = userDraft.email.trim().toLocaleLowerCase("pt-BR");
      const role = roleForAccessProfile(userDraft.accessProfile);
      const clinicFunction = clinicFunctionForAccessProfile(userDraft.accessProfile);
      const method = editingUserEmail ? "PUT" : "POST";
      let result: { error?: string; provisionalPassword?: string };
      const releaseUserSave = () => {
        userSaveInFlight.current = false;
        setUserSaving(false);
      };
      userSaveInFlight.current = true;
      setUserSaving(true);
      try {
        const response = await fetch("/api/users/access", {
          method,
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            originalEmail: editingUserEmail,
            name: userDraft.name.trim(),
            email,
            role,
          }),
        });
        const responseText = await response.text();
        try {
          result = JSON.parse(responseText) as { error?: string; provisionalPassword?: string };
        } catch {
          const sessionExpired = response.status === 401 || response.status === 403 || /entrar|sign.?in|login/i.test(responseText);
          throw new Error(sessionExpired
            ? "Sua sessão de acesso expirou. Atualize a página, entre novamente e repita o cadastro."
            : `O servidor devolveu uma resposta inválida (${response.status}). Atualize a página e tente novamente.`);
        }
        if (!response.ok) {
          releaseUserSave();
          return flash(result.error || "Não foi possível salvar o usuário.");
        }
      } catch (error) {
        releaseUserSave();
        return flash(error instanceof Error ? error.message : "Não foi possível conectar ao servidor para salvar o usuário.");
      }
      const initials = userDraft.name.split(" ").slice(0,2).map(part => part[0]).join("").toUpperCase();
      const nextUsers: UserAccount[] = editingUserEmail
        ? users.map(user => user.email === editingUserEmail || (!user.email && user.name === editingUserEmail)
          ? { ...user, initials, name: userDraft.name.trim(), email, role, clinicFunction }
          : user)
        : [...users, { initials, name: userDraft.name.trim(), email, role, clinicFunction, active: true }];
      setUsers(nextUsers);
      try {
        await persistClinicState({ users: nextUsers });
      } catch (error) {
        releaseUserSave();
        return flash(error instanceof Error ? error.message : "O acesso foi criado, mas não foi possível gravar a função operacional.");
      }
      if (editingUserEmail) {
        auditUserChange("Usuário editado", `Usuário: ${userDraft.name.trim()} • E-mail: ${email} • Perfil: ${userDraft.accessProfile}`);
        flash("Usuário atualizado. O novo e-mail passa a ser o login.");
      } else {
        auditUserChange("Usuário cadastrado", `Usuário: ${userDraft.name.trim()} • E-mail: ${email} • Perfil: ${userDraft.accessProfile} • Situação: Ativo`);
        if (result.provisionalPassword) setGeneratedAccess({ name: userDraft.name.trim(), email, password: result.provisionalPassword, action: "cadastro" });
        flash("Usuário cadastrado. Copie a senha provisória e entregue-a com segurança.");
      }
      closeUserForm();
      releaseUserSave();
    };
    const confirmPasswordReset = async () => {
      if (!resetCandidate) return;
      const user = resetCandidate;
      setResetCandidate(null);
      try {
        const response = await fetch("/api/users/access", {
          method: "PATCH",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: user.email, resetPassword: true }),
        });
        const responseText = await response.text();
        let result: { error?: string; provisionalPassword?: string; login?: string } = {};
        try { result = JSON.parse(responseText) as typeof result; } catch { result = { error: responseText || `Falha do servidor (${response.status}).` }; }
        if (!response.ok || !result.provisionalPassword) return flash(result.error || "Não foi possível redefinir a senha.");
        const confirmedLogin = result.login || user.email;
        setGeneratedAccess({ name: user.name, email: confirmedLogin, password: result.provisionalPassword, action: "reset" });
        auditUserChange("Senha do usuário redefinida", `Usuário: ${user.name} • E-mail: ${confirmedLogin} • Nova senha confirmada pelo banco • Próximo acesso exige troca`);
        flash("Senha redefinida. Copie e entregue a senha provisória ao usuário.");
      } catch (error) {
        flash(error instanceof Error ? `Falha ao redefinir a senha: ${error.message}` : "Não foi possível conectar ao servidor para redefinir a senha.");
      }
    };
    return <section className="panel module-panel">
      <div className="permission-badge"><b>{currentRole}</b><span>{canSaveUsers ? "Pode cadastrar, editar, ativar e inativar usuários" : "Consulta permitida; alterações são exclusivas do Administrador"}</span></div>
      <div className="workflow-rule"><b>Perfis operacionais disponíveis</b><span><b>Auxiliar de Enfermagem:</b> encaminha a guia médica e registra a utilização. <b>Farmácia:</b> recebe e libera pedidos. <b>Almoxarifado:</b> controla estoque, movimentações e mapa-carga.</span></div>
      <div className="filters"><input placeholder="Buscar por nome ou e-mail..." /><select><option>Todos os perfis</option>{userAccessProfiles.map(profile => <option key={profile}>{profile}</option>)}</select>{canSaveUsers && <button className="primary" onClick={openNewUser}>＋ Novo usuário</button>}</div>
      {resetCandidate && <div className="generated-password-backdrop" role="dialog" aria-modal="true" aria-labelledby="reset-password-title"><section className="generated-password-card reset-confirmation-card"><small>REDEFINIÇÃO DE ACESSO</small><h2 id="reset-password-title">Gerar nova senha provisória?</h2><p>Usuário: <b>{resetCandidate.name}</b><br />Login: {resetCandidate.email}</p><div className="reset-warning"><b>Atenção</b><span>As sessões atuais serão encerradas. A senha anterior deixará de funcionar e o usuário deverá trocar a nova senha provisória no próximo acesso.</span></div><div className="form-actions"><button className="secondary" onClick={() => setResetCandidate(null)}>Cancelar</button><button className="primary" onClick={confirmPasswordReset}>Gerar nova senha</button></div></section></div>}
      {generatedAccess && <div className="generated-password-backdrop" role="dialog" aria-modal="true" aria-labelledby="generated-password-title"><section className="generated-password-card"><small>SENHA PROVISÓRIA — EXIBIÇÃO ÚNICA</small><h2 id="generated-password-title">{generatedAccess.action === "reset" ? "Nova senha gerada" : "Usuário cadastrado com sucesso"}</h2><p><b>{generatedAccess.name}</b><br />Login: {generatedAccess.email}</p><div className="generated-password-value"><span>{generatedAccess.password}</span></div><p>Copie agora e entregue com segurança ao usuário. Depois de fechar esta janela, a senha não poderá ser consultada novamente. Se necessário, use <b>Resetar senha</b> para gerar outra.</p><div className="form-actions"><button className="primary" onClick={() => navigator.clipboard.writeText(generatedAccess.password).then(() => flash("Senha provisória copiada."))}>Copiar senha provisória</button><button className="secondary" onClick={() => setGeneratedAccess(null)}>Já copiei — fechar</button></div></section></div>}
      {showUserForm && <div className="inline-patient"><h3>{editingUserEmail ? "Editar perfil de usuário" : "Novo usuário"}</h3><div className="workflow-rule"><b>{editingUserEmail ? "Senha não consultável" : "Primeiro acesso protegido"}</b><span>{editingUserEmail ? "Por segurança, a senha atual não pode ser exibida. Para entregar uma nova senha provisória, feche esta edição e clique em “Resetar senha” na linha do usuário." : "Ao cadastrar, o sistema abrirá uma janela central mostrando a senha provisória. Copie-a antes de fechar; no primeiro acesso, o funcionário será obrigado a criar uma nova senha."}</span></div><div className="form-grid"><label>Nome completo *<input disabled={userSaving} maxLength={120} value={userDraft.name} onChange={e => setUserDraft({...userDraft, name:e.target.value})} /></label><label>E-mail de acesso *<input disabled={userSaving} maxLength={254} type="email" autoComplete="email" value={userDraft.email} onChange={e => setUserDraft({...userDraft, email:e.target.value})} placeholder="nome@dominio.com.br" /></label><label>Perfil de acesso *<select disabled={userSaving} value={userDraft.accessProfile} onChange={e => setUserDraft({...userDraft, accessProfile:e.target.value as UserAccessProfile})}>{userAccessProfiles.map(profile => <option key={profile}>{profile}</option>)}</select></label></div><div className="form-actions"><button disabled={userSaving} className="secondary" onClick={closeUserForm}>Cancelar</button><button disabled={userSaving} className="primary" onClick={saveUser}>{userSaving ? "Salvando..." : editingUserEmail ? "Salvar perfil" : "Cadastrar e gerar senha"}</button></div></div>}
      <div className="user-list">{users.map(u => { const displayedProfile = accessProfileForUser(u); return <div key={u.email || u.name}><span>{u.initials}</span><p><b>{u.name}</b><small>{u.email || "E-mail ainda não cadastrado — edite o usuário"}</small><small>{displayedProfile}</small></p><Status tone={u.active ? "green" : "gray"}>{u.active ? "Ativo" : "Inativo"}</Status>{canSaveUsers && <button className="secondary" onClick={() => openEditUser(u)}>Editar perfil</button>}{canSaveUsers && <button className="secondary" disabled={!u.active || !validEmail(u.email || "")} title={!u.active ? "Ative o usuário antes de redefinir a senha" : !validEmail(u.email || "") ? "Cadastre um e-mail válido antes de redefinir a senha" : undefined} onClick={() => setResetCandidate(u)}>Resetar senha</button>}{canSaveUsers && <button className="action" disabled={!validEmail(u.email || "")} title={!validEmail(u.email || "") ? "Cadastre um e-mail válido antes de alterar o acesso" : undefined} onClick={() => { const nextActive = !u.active; updateRemoteAccess(u.email, { active: nextActive }).then(() => { setUsers(current => current.map(item => item.email === u.email ? {...item, active:nextActive} : item)); auditUserChange("Situação do usuário alterada", `Usuário: ${u.name} • E-mail: ${u.email} • Perfil: ${displayedProfile} • Situação anterior: ${u.active ? "Ativo" : "Inativo"} • Nova situação: ${u.active ? "Inativo" : "Ativo"}`); flash(`Usuário ${u.name} ${u.active ? "inativado" : "ativado"} no servidor.`); }).catch(error => flash(error instanceof Error ? error.message : "Não foi possível alterar o acesso.")); }}>{u.active ? "Inativar" : "Ativar"}</button>}</div>; })}</div>
    </section>;
  }
  const startAppointment = async (appointment: AppointmentRecord) => {
    try {
      await persistAppointmentTransition(appointment, { status: "Em atendimento", tone: "blue" });
      openMedicalRecords(appointment);
      flash(`Atendimento de ${appointment.patient} iniciado por ${currentUser} e confirmado no banco.`);
    } catch (error) {
      flash(error instanceof Error ? error.message : "Não foi possível iniciar o atendimento no banco.");
    }
  };
  if (view === "Fila de Atendimento") {
    const registeredNames = registeredProfessionalNames(professionals);
    const doctorNames = registeredProfessionalNames(professionals.filter(item => item.active && item.isDoctor));
    const selectedDoctor = doctorNames.includes(queueProfessionalFilter) ? queueProfessionalFilter : "";
    const queueBase = appointmentList.filter(item =>
      item.date >= queueStartDate &&
      item.date <= queueEndDate &&
      queueAppointmentMatchesAccess({
        role: currentRole,
        assignedProfessional: professionalFromDetail(item.detail),
        specialty: specialtyFromDetail(item.detail),
        activeProfessionalName: activeProfessional?.name,
        selectedSpecialty: effectiveQueueSpecialtyFilter,
      }) &&
      (!selectedDoctor || registeredProfessionalName(responsibleDoctor(item), registeredNames) === selectedDoctor) &&
      appointmentMatchesPatientSearch(item, queueSearch)
    ).sort((a, b) => queueSort === "Nome do paciente" ? a.patient.localeCompare(b.patient) : queueSort === "Horário decrescente" ? b.date.localeCompare(a.date) || b.time.localeCompare(a.time) : a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
    const markings = queueBase.filter(item => !isAppointmentCanceled(item.status));
    const canceled = queueBase.filter(item => isAppointmentCanceled(item.status));
    const attended = markings.filter(item => item.status === "Finalizada");
    const absent = markings.filter(item => item.status === "Faltou");
    const waitingArrival = markings.filter(item => item.status === "Aguardando Chegar");
    const waiting = markings.filter(item => item.status === "Aguardando Atendimento");
    const inService = markings.filter(item => item.status === "Em atendimento");
    const otherMarkings = markings.filter(item => !["Finalizada", "Faltou", "Aguardando Chegar", "Aguardando Atendimento", "Em atendimento"].includes(item.status));
    const selectQueueStatusFilter = (filter: "Todos" | "Atendido" | "Faltou" | "Aguardando Chegar" | "Aguardando Atendimento" | "Em atendimento") => {
      setQueueStatusFilter(filter);
      setQueueTab("Marcações");
    };
    const row = (appointment: AppointmentRecord) => {
      const assignedProfessional = professionalFromDetail(appointment.detail);
      const mayAttend = professionalMayAttend(activeProfessional, assignedProfessional, currentRole);
      const mayOpenRecord = professionalCanAccessMedicalRecord(activeProfessional, assignedProfessional, currentRole);
      const recordNumber = `${appointment.date.replaceAll("-", "")}${appointment.time.replace(":", "")}`;
      const visibleStatus = appointmentQueueStatusLabel(appointment.status);
      const statusAction = appointment.status === "Aguardando Atendimento"
        ? mayAttend
          ? <button className="queue-start-action" disabled={Boolean(appointmentTransitionBusyKey)} title={`Iniciar atendimento de ${appointment.patient}`} aria-label={`Iniciar atendimento de ${appointment.patient}`} onClick={() => void startAppointment(appointment)}>{appointmentTransitionBusyKey === appointmentKey(appointment) ? "Gravando…" : "▶ Iniciar atendimento"}</button>
          : <><button disabled title={`Somente ${assignedProfessional} pode iniciar este atendimento`}>◷ Aguardando Atendimento</button><small>Somente {assignedProfessional} pode iniciar.</small></>
        : appointment.status === "Em atendimento"
          ? <button disabled={!mayAttend || Boolean(appointmentTransitionBusyKey)} title={mayAttend ? `Finalizar atendimento de ${appointment.patient}` : `Atendimento em curso com ${assignedProfessional}`} onClick={() => void finishAppointment(appointment, new Date())}>{appointmentTransitionBusyKey === appointmentKey(appointment) ? "Finalizando…" : "● Em atendimento"}</button>
          : appointment.status === "Faltou"
            ? <button>♟ Faltou</button>
            : isAppointmentCanceled(appointment.status)
              ? <button>× {appointment.status}</button>
              : appointment.status === "Finalizada"
                ? <button>✓ Atendido</button>
                : <button disabled>◷ {visibleStatus}</button>;
      return <article className={`queue-reference-row queue-row-${appointment.status.toLocaleLowerCase().replaceAll(" ", "-")}`} key={appointmentKey(appointment)}><div className="queue-status-cell">{statusAction}</div><div className="queue-time-cell"><b>● {appointment.time}</b><small>♟ {visibleStatus} / #{recordNumber}</small></div><div className="queue-patient-cell"><b>{appointment.patient}</b><small>{appointment.plan} / {appointment.consultationType}</small></div><div className="queue-clinical-cell">{mayOpenRecord && <button className="queue-record-icon" title="Abrir prontuário desta consulta" aria-label={`Abrir prontuário da consulta de ${appointment.patient}`} onClick={() => openMedicalRecords(appointment)}>▣</button>}<div><b>Área médica: {specialtyFromDetail(appointment.detail)}</b><small>{assignedProfessional} / CONSULTÓRIO 2</small></div></div><div className="queue-row-actions">{appointmentOptions(appointment,
        appointment.status === "Aguardando Atendimento" || (isAdministrativeRole(currentRole) && canCancelAppointment(appointment.status, currentRole))
          ? <>{appointment.status === "Aguardando Atendimento" && <button className="queue-absence-action" disabled={Boolean(appointmentTransitionBusyKey)} title="Marcar que o paciente faltou" onClick={() => void markAppointmentNoShow(appointment)}>{appointmentTransitionBusyKey === appointmentKey(appointment) ? "Gravando…" : "Marcar falta"}</button>}{isAdministrativeRole(currentRole) && canCancelAppointment(appointment.status, currentRole) &&
            <button type="button" className="secondary" disabled={scheduleChangeBusy || Boolean(appointmentTransitionBusyKey)}
              onClick={() => cancelAppointment(appointment)}>Cancelar</button>}</> : undefined)}</div></article>;
    };
    const group = (title: string, items: AppointmentRecord[]) => items.length ? <section className="queue-group"><h3>⊟ {title} <span>{items.length}</span></h3>{items.map(row)}</section> : null;
    const freeSlots = ["08:30", "10:00", "13:30", "15:00"];
    const visibleQueueMarkings = queueStatusFilter === "Atendido"
      ? attended
      : queueStatusFilter === "Faltou"
        ? absent
        : queueStatusFilter === "Aguardando Chegar"
          ? waitingArrival
          : queueStatusFilter === "Aguardando Atendimento"
            ? waiting
            : queueStatusFilter === "Em atendimento"
              ? inService
              : markings;
    const printItems = queueTab === "Cancelados" ? canceled : visibleQueueMarkings;
    const queuePrint = typeof document !== "undefined" && createPortal(
      <section className="queue-print" aria-label="Fila de atendimento para impressão">
        <h1>Fila de Atendimento</h1>
        <p>{formatDate(queueStartDate)}{queueStartDate !== queueEndDate ? ` a ${formatDate(queueEndDate)}` : ""} • {queueTab}</p>
        <p>{selectedDoctor || (isProfessionalProfile ? activeProfessional?.name : "Todos os médicos")}{effectiveQueueSpecialtyFilter ? ` • ${effectiveQueueSpecialtyFilter}` : ""}{queueTab === "Marcações" && queueStatusFilter !== "Todos" ? ` • ${queueStatusFilter}` : ""}</p>
        {queueTab === "Livres" ? <ul>{freeSlots.map(time => <li key={time}>{time} • Horário disponível</li>)}</ul>
          : printItems.length ? <table>
            <thead><tr><th>Data</th><th>Horário</th><th>Paciente</th><th>Especialidade / profissional</th><th>Status</th></tr></thead>
            <tbody>{printItems.map(item => <tr key={appointmentKey(item)}>
              <td>{formatDate(item.date)}</td><td>{item.time}</td><td>{item.patient}</td>
              <td>{appointmentResponsibilityDetail(item)}</td><td>{appointmentQueueStatusLabel(item.status)}</td>
            </tr>)}</tbody>
          </table> : <p>Nenhum registro para os filtros selecionados.</p>}
      </section>, document.body,
    );
    return <section className="panel queue-reference">{queuePrint}{appointmentCancellationDialog}<div className="daily-agenda-head"><div><small>PERÍODO DA FILA</small><h2>{queueStartDate === queueEndDate ? formatDate(queueStartDate) : `${formatDate(queueStartDate)} a ${formatDate(queueEndDate)}`}</h2><p>{isProfessionalProfile ? activeProfessional ? `Agenda exclusiva de ${activeProfessional.name}.` : "Nenhum cadastro profissional ativo está vinculado a este usuário." : canFilterAllQueueSchedules ? "Visualize todas as agendas e filtre por médico ou especialidade." : "Pesquise pacientes por nome, CPF ou telefone."}</p></div><button className={queueStartDate === currentLocalDateKey() && queueEndDate === currentLocalDateKey() ? "today-button active" : "today-button"} onClick={() => { const today = currentLocalDateKey(); setQueueStartDate(today); setQueueEndDate(today); flash(`Fila de hoje (${formatDate(today)}) selecionada.`); }}>HOJE</button></div>{isProfessionalProfile && <div className={activeProfessional ? "queue-scope-banner" : "queue-scope-banner queue-scope-warning"}><div><small>AGENDA VISÍVEL</small><b>{activeProfessional?.name || "Cadastro profissional não vinculado"}</b></div><span>{activeProfessional ? "Somente pacientes agendados para este profissional são exibidos." : "Vincule o e-mail deste usuário a um profissional ativo para liberar a agenda."}</span></div>}{canFilterAllQueueSchedules && <div className="queue-manager-filters"><label>Filtrar por médico<select value={selectedDoctor} onChange={event => setQueueProfessionalFilter(event.target.value)}><option value="">Todos os médicos</option>{doctorNames.map(professional => <option key={professional} value={professional}>{professional}</option>)}</select></label><label>Filtrar por especialidade<select value={queueSpecialtyFilter} onChange={event => setQueueSpecialtyFilter(event.target.value)}><option value="">Todas as especialidades</option>{queueSpecialtyOptions.map(specialty => <option key={specialty} value={specialty}>{specialty}</option>)}</select></label><button className="secondary" disabled={!queueProfessionalFilter && !queueSpecialtyFilter} onClick={() => { setQueueProfessionalFilter(""); setQueueSpecialtyFilter(""); }}>Limpar filtros</button></div>}<div className="queue-period-filters"><label>Buscar paciente<input value={queueSearch} onChange={e => setQueueSearch(e.target.value)} placeholder="Digite nome, CPF ou telefone" /></label><label>Data inicial<input type="date" value={queueStartDate} max={queueEndDate} onChange={e => { setQueueStartDate(e.target.value); if (queueEndDate < e.target.value) setQueueEndDate(e.target.value); }} /></label><label>Data final<input type="date" value={queueEndDate} min={queueStartDate} onChange={e => setQueueEndDate(e.target.value)} /></label><label>Ordenação<select value={queueSort} onChange={e => setQueueSort(e.target.value)}><option>Horário crescente</option><option>Horário decrescente</option><option>Nome do paciente</option></select></label><button className="secondary" onClick={() => flash("Fila atualizada.")}>↻ Atualizar</button><button className="secondary" onClick={() => window.print()}>Imprimir</button></div><div className="queue-tabs"><button className={queueTab === "Marcações" ? "active" : ""} onClick={() => { setQueueTab("Marcações"); setQueueStatusFilter("Todos"); }}>▣ Marcações</button><button className={queueTab === "Livres" ? "active" : ""} onClick={() => setQueueTab("Livres")}>▢ Livres</button><button className={queueTab === "Cancelados" ? "active" : ""} onClick={() => setQueueTab("Cancelados")}>× Cancelados</button></div><div className="queue-counters" aria-label="Filtrar fila por status"><button type="button" className={queueStatusFilter === "Todos" ? "active" : ""} aria-pressed={queueStatusFilter === "Todos"} onClick={() => selectQueueStatusFilter("Todos")}>{markings.length} / Total</button><button type="button" className={queueStatusFilter === "Aguardando Chegar" ? "active" : ""} aria-pressed={queueStatusFilter === "Aguardando Chegar"} onClick={() => selectQueueStatusFilter("Aguardando Chegar")}>{waitingArrival.length} / Aguardando Chegar</button><button type="button" className={queueStatusFilter === "Aguardando Atendimento" ? "active" : ""} aria-pressed={queueStatusFilter === "Aguardando Atendimento"} onClick={() => selectQueueStatusFilter("Aguardando Atendimento")}>{waiting.length} / Aguardando Atendimento</button><button type="button" className={queueStatusFilter === "Em atendimento" ? "active" : ""} aria-pressed={queueStatusFilter === "Em atendimento"} onClick={() => selectQueueStatusFilter("Em atendimento")}>{inService.length} / Em atendimento</button><button type="button" className={queueStatusFilter === "Atendido" ? "active" : ""} aria-pressed={queueStatusFilter === "Atendido"} onClick={() => selectQueueStatusFilter("Atendido")}>{attended.length} / Atendido</button><button type="button" className={queueStatusFilter === "Faltou" ? "active" : ""} aria-pressed={queueStatusFilter === "Faltou"} onClick={() => selectQueueStatusFilter("Faltou")}>{absent.length} / Faltou</button></div>{queueTab === "Marcações" && <div>{(queueStatusFilter === "Todos" || queueStatusFilter === "Aguardando Chegar") && group("Aguardando Chegar", waitingArrival)}{(queueStatusFilter === "Todos" || queueStatusFilter === "Aguardando Atendimento") && group("Aguardando Atendimento", waiting)}{(queueStatusFilter === "Todos" || queueStatusFilter === "Em atendimento") && group("Em atendimento", inService)}{(queueStatusFilter === "Todos" || queueStatusFilter === "Atendido") && group("Atendidos", attended)}{(queueStatusFilter === "Todos" || queueStatusFilter === "Faltou") && group("Faltou", absent)}{queueStatusFilter === "Todos" && group("Outras marcações", otherMarkings)}{!visibleQueueMarkings.length && <div className="empty-state">Nenhuma marcação encontrada para o status e os filtros selecionados.</div>}</div>}{queueTab === "Cancelados" && <div>{group("Cancelados", canceled)}{!canceled.length && <div className="empty-state">Nenhuma consulta cancelada para o período e os filtros selecionados.</div>}</div>}{queueTab === "Livres" && <section className="queue-group"><h3>⊟ Horários livres <span>{freeSlots.length}</span></h3>{freeSlots.map(time => <article className="queue-free-row" key={time}><b>● {time}</b><span>Horário disponível</span><button onClick={() => { setView("Consultas"); flash(`Novo agendamento aberto para ${time}.`); }}>＋ Agendar</button></article>)}</section>}</section>;
  }
  if (view === "Estatísticas do profissional") {
    const scoped = currentRole === "Profissional"
      ? professionals.filter(item => item.id === activeProfessional?.id)
      : professionals.filter(item => item.active);
    const professional = scoped.find(item => item.name === agendaProfessional) ?? scoped[0];
    const period = professional ? appointmentList.filter(item => item.date >= agendaStartDate && item.date <= agendaEndDate &&
      professionalNameMatches(professionalFromDetail(item.detail), professional.name)) : [];
    const attended = period.filter(item => normalizeAppointmentWorkflowStatus(item.status) === "Finalizada");
    const canceled = period.filter(item => isAppointmentCanceled(item.status) &&
      [...(item.scheduleChanges ?? []), ...appointmentScheduleChanges.filter(change => item.id != null && change.appointmentId === item.id)]
        .some(change => change.kind === "Cancelamento" && change.requestedBy === "Clínica" && professionalNameMatches(change.recordedBy, professional?.name || "")));
    const maySeeFinancials = roleCanAccessView("Financeiro", { role: currentRole, active: true, clinicFunction: currentClinicFunction, medicalRecordScope: activeMedicalRecordScope });
    const received = attended.reduce((total, item) => total + (item.managedReceiptReceivedCents ?? item.externalReceipt?.amountCents ??
      (item.paid && !isMonthlyBillingPlan(item.plan) ? Math.round(item.price * 100) : 0)), 0);
    return <section className="panel module-panel agenda-professional-stats">
      <div className="agenda-board-toolbar">
        <button className="secondary" onClick={() => setView("Agenda do Dia")}>← Agenda</button>
        <label>Profissional<select value={professional?.name ?? ""} onChange={event => setAgendaProfessional(event.target.value)}>
          {scoped.map(item => <option key={item.id}>{item.name}</option>)}
        </select></label>
        <label>Data inicial<input type="date" value={agendaStartDate} max={agendaEndDate} onChange={event => setAgendaStartDate(event.target.value)} /></label>
        <label>Data final<input type="date" value={agendaEndDate} min={agendaStartDate} onChange={event => setAgendaEndDate(event.target.value)} /></label>
      </div>
      {professional ? <dl className="agenda-stats-grid">
        <div><dt>Consultas no período</dt><dd>{period.length}</dd></div>
        <div><dt>Consultas realizadas</dt><dd>{attended.length}</dd></div>
        <div><dt>Pacientes atendidos</dt><dd>{new Set(attended.map(item => item.patientId || normalizeLookupValue(item.patient))).size}</dd></div>
        <div><dt>Cancelamentos registrados pelo profissional</dt><dd>{canceled.length}</dd></div>
        <div><dt>Taxa de cancelamento pelo profissional</dt><dd>{period.length ? (canceled.length / period.length).toLocaleString("pt-BR", { style: "percent", maximumFractionDigits: 1 }) : "—"}</dd></div>
        {maySeeFinancials && <>
          <div><dt>Valor das consultas realizadas</dt><dd>{money(attended.reduce((total, item) => total + item.price, 0))}</dd></div>
          <div><dt>Total recebido</dt><dd>{money(received / 100)}</dd></div>
          <div><dt>Receita perdida estimada</dt><dd>{canceled.length ? money(canceled.reduce((total, item) => total + item.price, 0)) : "—"}</dd></div>
        </>}
      </dl> : <p>Nenhum profissional vinculado para consulta.</p>}
    </section>;
  }
  if (view === "Agenda do Dia") {
    const todayDate = currentLocalDateKey();
    const activeAgendaProfessionals = professionals.filter(item => item.active && professionalSpecialties(item).length > 0 &&
      (currentRole !== "Profissional" || item.id === activeProfessional?.id));
    const allAgendaProfessionalsValue = "__todos_profissionais__";
    const selectedAgendaProfessional = canFilterAllQueueSchedules && agendaProfessional === allAgendaProfessionalsValue
      ? allAgendaProfessionalsValue
      : activeAgendaProfessionals.some(item => item.name === agendaProfessional)
      ? agendaProfessional
      : activeProfessional?.name || activeAgendaProfessionals[0]?.name || "";
    const allAgendaProfessionalsSelected = selectedAgendaProfessional === allAgendaProfessionalsValue;
    const selectedAgendaProfessionalLabel = allAgendaProfessionalsSelected ? "Todos os profissionais" : selectedAgendaProfessional;
    const selectedAgendaDate = agendaStartDate || todayDate;
    const selectDailyAgendaDate = (date: string) => {
      setAgendaStartDate(date);
      setAgendaEndDate(date);
      setAgendaCalendarMonth(date.slice(0, 7));
      setAgendaSelectedTimes([]);
    };
    const appointmentsForAgendaDay = (date: string) => appointmentList
      .filter(item =>
        item.date === date &&
        (allAgendaProfessionalsSelected || professionalNameMatches(professionalFromDetail(item.detail), selectedAgendaProfessional)) &&
        appointmentBlocksSchedule(item.status)
      )
      .sort((a, b) => a.time.localeCompare(b.time) || professionalFromDetail(a.detail).localeCompare(professionalFromDetail(b.detail), "pt-BR"));
    const selectedAgendaProfessionalRecord = activeAgendaProfessionals.find(item => item.name === selectedAgendaProfessional);
    const modalityOptions = [...new Set(["Presencial", "Teleconsulta", ...activeModalities, ...appointmentList.map(item => item.modality).filter(Boolean)])];
    // The selected modality is a display filter, never a source of availability.
    const defaultBookingModality = activeModalities.includes("Presencial") ? "Presencial" : activeModalities[0];
    const matchesAgendaModality = (item: AppointmentRecord) => agendaMatchesModality(item.modality, agendaModality);
    const selectedWeekly = sharedWeeklyAvailability(weeklySchedules, selectedAgendaProfessionalRecord?.id);
    const agendaSpecialties = selectedAgendaProfessionalRecord
      ? professionalSpecialties(selectedAgendaProfessionalRecord).filter(specialty => activeSpecialties.includes(specialty))
      : [];
    const blocksForAgendaDay = (date: string) => scheduleBlocks.filter(block =>
      isActiveScheduleBlock(block) &&
      professionalNameMatches(block.professional, selectedAgendaProfessional) &&
      scheduleBlockOccursOn(block, date)
    );
    const dailyAppointments = appointmentsForAgendaDay(selectedAgendaDate);
    const activeBlocksForDay = blocksForAgendaDay(selectedAgendaDate);
    const rowsForAgendaDay = (date: string, dailyAppointments: AppointmentRecord[], activeBlocksForDay: ScheduleBlock[], displayTimes?: readonly string[]) => {
      const weekly = selectedWeekly;
      const configuredAgendaTimes = weekly ? (weeklyDay(weekly, date) ?? []).map(timeFromMinutes)
        : agendaSpecialties.flatMap(specialty => consultationStartTimes(consultationIntervals[specialty]));
      const sequentialAgendaTimes = new Set(dailyAppointments.map(appointment =>
        timeFromMinutes(minutesFromTime(appointment.time) + appointmentDuration(appointment))
      ));
      const appointmentAgendaTimes = dailyAppointments.flatMap(appointment => {
        const duration = appointmentDuration(appointment);
        return [appointment.time, timeFromMinutes(minutesFromTime(appointment.time) + duration)];
      });
      const blockedAgendaTimes = activeBlocksForDay.flatMap(block => {
        return configuredAgendaTimes.filter(time => agendaSpecialties.some(specialty => scheduleBlockCovers(block, selectedAgendaProfessional, date, time, consultationIntervals[specialty].intervalMinutes)));
      });
      const dailySlotTimes = displayTimes ?? Array.from(new Set([...configuredAgendaTimes, ...appointmentAgendaTimes, ...blockedAgendaTimes])).sort();
      return dailySlotTimes.map(time => {
        const slotStart = minutesFromTime(time);
        const appointment = dailyAppointments.find(item => item.time === time) ?? dailyAppointments.find(item => {
          const appointmentStart = minutesFromTime(item.time);
          const appointmentEnd = appointmentStart + appointmentDuration(item);
          return appointmentStart <= slotStart && slotStart < appointmentEnd;
        });
        const appointmentStartsHere = appointment?.time === time;
        const availableSpecialties = agendaSpecialties.filter(specialty => {
          const schedule = consultationIntervals[specialty];
          const candidateDuration = schedule.intervalMinutes;
          const candidateEnd = slotStart + candidateDuration;
          const isConfiguredStart = consultationSlotKind(schedule, time) === "available";
          const isSequentialStart = sequentialAgendaTimes.has(time) &&
            slotStart >= minutesFromTime(schedule.startTime) &&
            candidateEnd <= minutesFromTime(schedule.endTime);
          if (weekly ? !weeklyDay(weekly, date)?.includes(slotStart) : !isConfiguredStart && !isSequentialStart) return false;
          if (slotStart < minutesFromTime(schedule.startTime) || candidateEnd > minutesFromTime(schedule.endTime) ||
              !weeklyWindowAllows(weekly, date, slotStart, candidateDuration)) return false;
          if (matchingScheduleBlock(selectedAgendaProfessional, date, time, candidateDuration)) return false;
          return !dailyAppointments.some(existing => {
            const existingStart = minutesFromTime(existing.time);
            const existingEnd = existingStart + appointmentDuration(existing);
            return slotStart < existingEnd && existingStart < candidateEnd;
          });
        });
        const slotDurations = (availableSpecialties.length ? availableSpecialties : agendaSpecialties).map(specialty => consultationIntervals[specialty].intervalMinutes);
        const slotDuration = slotDurations.length ? Math.min(...slotDurations) : 30;
        const block = appointment ? undefined : scheduleBlocks.find(item => scheduleBlockCovers(item, selectedAgendaProfessional, date, time, slotDuration));
        const fallsWithinConfiguredHours = agendaSpecialties.some(specialty => consultationSlotKind(consultationIntervals[specialty], time) !== "not-working");
        const unavailableLabel = fallsWithinConfiguredHours ? "Intervalo" : "Não atende";
        return { time, appointment, appointmentStartsHere, block, availableSpecialties, unavailableLabel, slotDuration, isConfiguredTime: configuredAgendaTimes.includes(time) };
      });
    };
    const dailyRows = rowsForAgendaDay(selectedAgendaDate, dailyAppointments, activeBlocksForDay);
    const displayedDailyRows = dailyRows.filter(row => {
      if (row.appointment) return row.appointmentStartsHere;
      if (row.block || row.availableSpecialties.length > 0) return true;
      return row.isConfiguredTime;
    });
    const rowsMatchingAgendaSearch = agendaSearch.trim()
      ? displayedDailyRows.filter(row => row.appointmentStartsHere && row.appointment && appointmentMatchesPatientSearch(row.appointment, agendaSearch))
      : displayedDailyRows;
    const visibleDailyRows = rowsMatchingAgendaSearch.filter(row => {
      if (agendaTimelineFilter === "Consultas") return Boolean(row.appointment);
      if (agendaTimelineFilter === "Livres") return !row.appointment && !row.block && row.availableSpecialties.length > 0;
      if (agendaTimelineFilter === "Intervalos bloqueados") return !row.appointment && (Boolean(row.block) || row.availableSpecialties.length === 0);
      if (agendaTimelineFilter === "Bloqueios ativos") return Boolean(row.block);
      return true;
    });
    const freeSlotCount = displayedDailyRows.filter(row => !row.appointment && !row.block && row.availableSpecialties.length > 0).length;
    const blockedSlotCount = displayedDailyRows.filter(row => !row.appointment && (row.block || row.availableSpecialties.length === 0)).length;
    const selectableVisibleRows = visibleDailyRows.filter(row => !row.appointment && (Boolean(row.block) || row.availableSpecialties.length > 0));
    const selectedAgendaRows = displayedDailyRows.filter(row => agendaSelectedTimes.includes(row.time) && !row.appointment && (Boolean(row.block) || row.availableSpecialties.length > 0));
    const selectedBlockedRows = selectedAgendaRows.filter(row => Boolean(row.block));
    const selectedFreeRows = selectedAgendaRows.filter(row => !row.block);
    const allVisibleAgendaRowsSelected = selectableVisibleRows.length > 0 && selectableVisibleRows.every(row => agendaSelectedTimes.includes(row.time));
    const toggleAgendaSlotSelection = (time: string) => setAgendaSelectedTimes(current => current.includes(time) ? current.filter(item => item !== time) : [...current, time]);
    const toggleAllVisibleAgendaSlots = () => setAgendaSelectedTimes(current => {
      const visibleTimes = selectableVisibleRows.map(row => row.time);
      if (visibleTimes.every(time => current.includes(time))) return current.filter(time => !visibleTimes.includes(time));
      return Array.from(new Set([...current, ...visibleTimes]));
    });
    const agendaBulkActionLabel = !selectedAgendaRows.length
      ? "Bloquear/desbloquear agenda"
      : selectedBlockedRows.length === selectedAgendaRows.length
        ? `Desbloquear agenda (${selectedAgendaRows.length})`
        : selectedFreeRows.length === selectedAgendaRows.length
          ? `Bloquear agenda (${selectedAgendaRows.length})`
          : `Bloquear/desbloquear agenda (${selectedAgendaRows.length})`;
    const agendaSlotSelector = (time: string, disabled: boolean, description: string) => <label className="agenda-slot-selector" title={disabled ? description : `Selecionar ${time} — ${description}`}><input type="checkbox" checked={!disabled && agendaSelectedTimes.includes(time)} disabled={disabled || agendaBulkBusy} onChange={() => toggleAgendaSlotSelection(time)} aria-label={disabled ? `${time}: ${description}, não selecionável` : `Selecionar horário ${time}: ${description}`} /><span aria-hidden="true" /></label>;
    const groupConsecutiveAgendaRows = (rows: typeof dailyRows) => [...new Map(rows.map(row => [row.time, row])).values()].sort((a, b) => a.time.localeCompare(b.time)).reduce<Array<{ startTime: string; endTime: string }>>((ranges, row) => {
      const previous = ranges.at(-1);
      const endTime = timeFromMinutes(minutesFromTime(row.time) + row.slotDuration);
      if (previous && previous.endTime === row.time) previous.endTime = endTime;
      else ranges.push({ startTime: row.time, endTime });
      return ranges;
    }, []);
    const applySelectedAgendaBlocks = async () => {
      if (allAgendaProfessionalsSelected) return flash("Selecione um profissional específico para bloquear ou desbloquear horários.");
      if (!selectedAgendaRows.length) return flash("Selecione pelo menos um horário livre ou bloqueado.");
      if (!selectedAgendaProfessional) return flash("Selecione o profissional da agenda.");
      const actionDate = new Date();
      const actionTimestamp = actionDate.getTime();
      const actionAt = actionDate.toLocaleString("pt-BR");
      let nextBlocks = [...scheduleBlocks];
      const selectedBlockedTimesByBlock = selectedBlockedRows.reduce<Map<number, string[]>>((groups, row) => {
        if (!row.block) return groups;
        groups.set(row.block.id, [...(groups.get(row.block.id) || []), row.time]);
        return groups;
      }, new Map());
      let unlockIndex = 0;
      selectedBlockedTimesByBlock.forEach((times, blockId) => groupConsecutiveAgendaRows(selectedBlockedRows.filter(row => row.block?.id === blockId && times.includes(row.time))).forEach(range => {
        const unlockRange: ScheduleUnlockRange = {
          id: actionTimestamp + unlockIndex + 1,
          scope: "Horário específico",
          startDate: selectedAgendaDate,
          endDate: selectedAgendaDate,
          startTime: range.startTime,
          endTime: range.endTime,
          reason: "Desbloqueio selecionado na Agenda do Dia",
          createdBy: currentUser,
          createdAt: actionAt,
        };
        unlockIndex += 1;
        nextBlocks = nextBlocks.map(block => block.id === blockId ? addScheduleBlockUnlockRange(block, unlockRange) : block);
      }));
      groupConsecutiveAgendaRows(selectedFreeRows).forEach((range, index) => {
        const newBlock: ScheduleBlock = {
          id: actionTimestamp + 1_000 + index,
          professional: selectedAgendaProfessional,
          type: "Intervalo de horário",
          startDate: selectedAgendaDate,
          endDate: selectedAgendaDate,
          startTime: range.startTime,
          endTime: range.endTime,
          reason: "Bloqueio selecionado na Agenda do Dia",
          timeZone: "America/Sao_Paulo",
          recurrence: "none",
          createdBy: currentUser,
          createdAt: actionAt,
          status: "Bloqueada",
        };
        nextBlocks = [newBlock, ...nextBlocks];
      });
      const blockedTimes = selectedFreeRows.map(row => row.time).join(", ") || "nenhum";
      const unblockedTimes = selectedBlockedRows.map(row => row.time).join(", ") || "nenhum";
      const nextAudits = { ...administrativeAudits, "Consultas e agenda": [{ title: "Agenda atualizada por seleção múltipla", detail: `${selectedAgendaProfessional} • ${formatDate(selectedAgendaDate)} • Horários bloqueados: ${blockedTimes} • Horários desbloqueados: ${unblockedTimes}`, user: currentUser, when: actionAt }, ...(administrativeAudits["Consultas e agenda"] || [])] };
      setAgendaBulkBusy(true);
      try {
        await persistClinicState({ appointments: appointmentList, patients, professionals, users, scheduleBlocks: nextBlocks, administrativeAudits: nextAudits });
      } catch (error) {
        setAgendaBulkBusy(false);
        return flash(error instanceof Error ? error.message : "Não foi possível atualizar os horários selecionados.");
      }
      setScheduleBlocks(nextBlocks);
      setAdministrativeAudits(nextAudits);
      setAgendaSelectedTimes([]);
      setAgendaBulkBusy(false);
      flash(`${selectedFreeRows.length} horário(s) bloqueado(s) e ${selectedBlockedRows.length} horário(s) desbloqueado(s).`);
    };
    const calendarReference = new Date(`${agendaCalendarMonth}-01T12:00:00`);
    const calendarYear = calendarReference.getFullYear();
    const calendarMonthIndex = calendarReference.getMonth();
    const calendarFirstWeekday = calendarReference.getDay();
    const calendarDayCount = new Date(calendarYear, calendarMonthIndex + 1, 0).getDate();
    const calendarDates = [
      ...Array.from({ length: calendarFirstWeekday }, () => ""),
      ...Array.from({ length: calendarDayCount }, (_, index) => `${agendaCalendarMonth}-${String(index + 1).padStart(2, "0")}`),
    ];
    const agendaStatusOptions = uniqueNormalizedValues([
      "Agendada",
      "Aguardando Chegar",
      "Aguardando Atendimento",
      "Em atendimento",
      "Atendido",
      "Faltou",
      "Desmarcada pelo Paciente",
      "Desmarcada pela Clínica",
      ...appointmentList.map(item => appointmentQueueStatusLabel(item.status)),
    ]);
    const agendaPlanOptions = uniqueNormalizedValues(appointmentList.map(item => item.plan));
    const agendaAppointments = filtered
      .filter(item =>
        matchesAgendaModality(item) &&
        (!agendaStartDate || item.date >= agendaStartDate) &&
        (!agendaEndDate || item.date <= agendaEndDate) &&
        (allAgendaProfessionalsSelected || professionalNameMatches(professionalFromDetail(item.detail), selectedAgendaProfessional)) &&
        appointmentMatchesPatientSearch(item, agendaSearch) &&
        (!agendaStatusFilter || appointmentQueueStatusLabel(item.status) === agendaStatusFilter) &&
        (!agendaPlanFilter || (agendaPlanFilter === "__convenios__" ? normalizeLookupValue(item.plan) !== "particular" : item.plan === agendaPlanFilter))
      )
      .sort((a,b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
    const isTodayPeriod = agendaStartDate === todayDate && agendaEndDate === todayDate;
    const periodTitle = agendaStartDate === agendaEndDate
      ? formatDate(agendaStartDate)
      : `${formatDate(agendaStartDate)} a ${formatDate(agendaEndDate)}`;
    const toggleAgendaTimelineFilter = (filter: "Consultas" | "Livres" | "Intervalos bloqueados" | "Bloqueios ativos") => {
      setAgendaTimelineFilter(current => current === filter ? "Todos" : filter);
      setAgendaSelectedTimes([]);
    };
    const selectedWeekday = new Date(`${selectedAgendaDate}T12:00:00`).getDay();
    const weekStart = addDays(selectedAgendaDate, -((selectedWeekday + 6) % 7));
    const weekDates = Array.from({ length: agendaWeekdaysOnly ? 5 : 7 }, (_, index) => addDays(weekStart, index));
    // All columns use the same chronological rows regardless of the days
    // actually marked as available in the professional's saved schedule.
    // Extra historical off-grid starts are included without opening new slots.
    const regularWeekTimes = agendaWeekDisplayTimes(
      agendaWeekRegularTimes(agendaSpecialties.map(specialty => consultationIntervals[specialty]), selectedWeekly?.minutes),
      selectedWeekly?.days.flatMap(day => day.map(timeFromMinutes)) ?? [],
    );
    const regularWeekTimeSet = new Set(regularWeekTimes);
    const weekAppointments = new Map(agendaMode === "Semana" ? weekDates.map(date => [date, appointmentsForAgendaDay(date)] as const) : []);
    const specialWeekTimes = [...weekAppointments.values()].flatMap(items => items.flatMap(item => {
      if (selectedWeekly) return [item.time];
      const end = minutesFromTime(item.time) + appointmentDuration(item);
      return [item.time, ...(agendaSpecialties.some(specialty => {
        const schedule = consultationIntervals[specialty];
        return end >= minutesFromTime(schedule.startTime) && end + schedule.intervalMinutes <= minutesFromTime(schedule.endTime);
      }) ? [timeFromMinutes(end)] : [])];
    }));
    const weekDisplayTimes = agendaWeekDisplayTimes(regularWeekTimes, specialWeekTimes);
    const agendaDetails = appointmentList.find(item => appointmentKey(item) === agendaDetailsKey &&
      (allAgendaProfessionalsSelected || professionalNameMatches(professionalFromDetail(item.detail), selectedAgendaProfessional)));
    const canBookAgendaSlot = roleCanScheduleAppointments({ role: currentRole, active: true, clinicFunction: currentClinicFunction }) ||
      (canBookExternal && fiscalDoctor && externalDoctorMatches(fiscalDoctor, selectedAgendaProfessional, professionals));
    const agendaAccess = { role: currentRole, active: true, clinicFunction: currentClinicFunction, medicalRecordScope: activeMedicalRecordScope };
    const maySeeRepasse = roleCanAccessView("Financeiro", agendaAccess);
    const detailPatient = agendaDetails && roleCanAccessView("Pacientes", agendaAccess)
      ? accessiblePatients.find(patient => agendaDetails.patientId && patient.id === agendaDetails.patientId)
      : undefined;
    const firstAppointment = (item: AppointmentRecord) => !appointmentList.some(previous =>
      (item.patientId && previous.patientId ? item.patientId === previous.patientId : item.patient === previous.patient) &&
      !isAppointmentAnnulled(previous.status) && `${previous.date}T${previous.time}` < `${item.date}T${item.time}`
    );
    const recordedReceived = (item: AppointmentRecord) =>
      item.managedReceiptReceivedCents ?? item.externalReceipt?.amountCents ?? 0;
    const showAgendaDetails = (item: AppointmentRecord) => setAgendaDetailsKey(appointmentKey(item));
    const canConfigureWeek = isAdministrativeRole(currentRole) && Boolean(selectedAgendaProfessionalRecord);
    if (weeklyDraft) {
      const { value } = weeklyDraft;
      const starts = Array.from({ length: Math.floor(1440 / value.minutes) }, (_, index) => index * value.minutes)
        .filter(start => agendaSpecialties.some(specialty => {
          const interval = consultationIntervals[specialty];
          return start >= minutesFromTime(interval.startTime) && start + value.minutes <= minutesFromTime(interval.endTime);
        }));
      const updateDay = (day: number, hours: number[]) => setWeeklyDraft({
        ...weeklyDraft, value: { ...value, days: value.days.map((current, index) => index === day ? hours : current) },
      });
      const changeWeeklyScope = (professionalId: number) => {
        if (weeklyDraft.original !== JSON.stringify(value) && !window.confirm("Descartar alterações não salvas?")) return;
        const nextValue = sharedWeeklyAvailability(weeklySchedules, professionalId) ?? { minutes: 30, days: Array.from({ length: 7 }, () => []) };
        setAgendaProfessional(activeAgendaProfessionals.find(item => item.id === professionalId)?.name ?? "");
        setWeeklyDraft({ professionalId, value: nextValue, original: JSON.stringify(nextValue) });
      };
      const save = async () => {
        if (!canConfigureWeek || weeklySaving || selectedAgendaProfessionalRecord?.id !== weeklyDraft.professionalId) return;
        setWeeklySaving(true);
        try {
          if (!selectedAgendaProfessionalRecord) return;
          const shared = sharedWeeklyScheduleUpdate(selectedAgendaProfessionalRecord.id, value);
          await persistClinicState({ weeklySchedules: shared });
          setWeeklySchedules(current => ({ ...current, ...shared }));
          setWeeklyDraft(null);
          flash("Disponibilidade compartilhada entre presencial e on-line salva.");
        } catch {
          flash("Falha ao salvar a disponibilidade. Confira a conex\u00e3o e tente novamente.");
        } finally {
          setWeeklySaving(false);
        }
      };
      return <section className="panel daily-agenda-board agenda-week-board agenda-week-config">
        <div className="agenda-board-toolbar">
          <label>Profissional<select disabled={weeklySaving} value={selectedAgendaProfessionalRecord?.id} onChange={event => changeWeeklyScope(Number(event.target.value))}>
            {activeAgendaProfessionals.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          <div className="agenda-week-config-actions">
          <span className="agenda-shared-note">Agenda única do profissional: presencial e on-line</span><label>Intervalo da grade<select disabled={weeklySaving} value={value.minutes} onChange={event => {
            const minutes = Number(event.target.value);
            setWeeklyDraft({ ...weeklyDraft, value: { minutes, days: value.days.map(day => {
              const next: number[] = [];
              for (let start = 0; start + minutes <= 1440; start += minutes) {
                let covered = true;
                for (let cell = Math.floor(start / value.minutes) * value.minutes; cell < start + minutes; cell += value.minutes) {
                  if (!day.includes(cell)) covered = false;
                }
                if (covered) next.push(start);
              }
              return next;
            }) } });
          }}>{weeklyIntervals.map(minutes => <option key={minutes} value={minutes}>{minutes} min</option>)}</select></label>
          <button disabled={weeklySaving} onClick={() => {
            if (weeklyDraft.original === JSON.stringify(value) || window.confirm("Descartar altera\u00e7\u00f5es da agenda?")) setWeeklyDraft(null);
          }}>Voltar</button>
          <button className="primary" disabled={weeklySaving} onClick={() => void save()}>{weeklySaving ? "Salvando..." : "Salvar"}</button>
          </div>
        </div>
        <div className="agenda-week-scroll"><div className="agenda-week-grid">
          {["Domingo", "Segunda", "Ter\u00e7a", "Quarta", "Quinta", "Sexta", "S\u00e1bado"].map((day, index) => <section key={day}>
            <h3>{day}</h3>
            <button disabled={weeklySaving || !starts.length} onClick={() => updateDay(index, value.days[index].length ? [] : starts)}>{value.days[index].length ? "Limpar" : "Dia todo"}</button>
            {starts.map(start => {
              const marked = value.days[index].includes(start);
              return <button key={start} disabled={weeklySaving} aria-pressed={marked}
                className={`agenda-week-cell ${marked ? "primary" : "secondary"}`}
                onClick={() => updateDay(index, marked ? value.days[index].filter(hour => hour !== start) : [...value.days[index], start].sort((a, b) => a - b))}>
                {timeFromMinutes(start)}
              </button>;
            })}
          </section>)}
        </div></div>
      </section>;
    }
    return <section className={`panel daily-agenda-board${agendaMode === "Semana" ? " agenda-week-board" : ""}`}>
      {agendaDetails && <div className="confirmation-backdrop" onMouseDown={() => setAgendaDetailsKey(null)}>
        <section className="agenda-detail-dialog" role="dialog" aria-modal="true" aria-label="Detalhes da consulta" onMouseDown={event => event.stopPropagation()} onKeyDown={event => { if (event.key === "Escape") setAgendaDetailsKey(null); }}>
          <header className="agenda-detail-heading">
            <h2>{appointmentQueueStatusLabel(agendaDetails.status)}</h2>
            <div>{agendaAppointmentActions(agendaDetails)}<button autoFocus type="button" aria-label="Fechar" onClick={() => setAgendaDetailsKey(null)}>×</button></div>
          </header>
          <p className="agenda-detail-date">{formatDate(agendaDetails.date)} às {agendaDetails.time}</p>
          <div className="agenda-detail-fields">
            <dl>
              <dt>Valor da consulta</dt><dd>{money(agendaDetails.price)}</dd>
              <dt>Paciente</dt><dd>{agendaDetails.patient}</dd>
              {detailPatient?.birthDate && <><dt>Idade</dt><dd>{patientAgeLabel(detailPatient.birthDate, todayDate)}</dd></>}
              {detailPatient?.birthDate && <><dt>Data de nascimento</dt><dd>{formatDate(detailPatient.birthDate)}</dd></>}
              <dt>Especialidade ou serviço</dt><dd>{agendaDetails.aestheticService || specialtyFromDetail(agendaDetails.detail)}</dd>
            </dl>
            <dl>
              <dt>Pagamento registrado</dt><dd>{paymentStatus(agendaDetails)}</dd>
              {detailPatient?.phone && <><dt>Telefone</dt><dd>{detailPatient.phone}</dd></>}
              <dt>Modalidade</dt><dd>{agendaDetails.modality}</dd>
              {detailPatient?.email && <><dt>E-mail</dt><dd>{detailPatient.email}</dd></>}
              {(isExternalConsultation(agendaDetails) || isExternalBookingProfessional(professionals, professionalFromDetail(agendaDetails.detail), agendaDetails.professionalId)) &&
                <><dt>Classificação</dt><dd>{isExternalConsultation(agendaDetails) ? "Externa" : "Clínica"}</dd></>}
              <dt>Profissional</dt><dd>{professionalFromDetail(agendaDetails.detail)}</dd>
            </dl>
          </div>
        </section>
      </div>}
      {appointmentWorkflowDialogs}
      {checkInReceiptKey && <div>
        <button className="secondary" onClick={() => setCheckInReceiptKey("")}>Fechar recebimentos</button>
        <ReceiptsPanel key={checkInReceiptKey} checkInAccountKey={checkInReceiptKey} onChanged={() => void refreshReceiptStatus()} />
      </div>}
      <div className="agenda-board-toolbar">
        <div className="agenda-view-tabs"><button className={agendaMode === "Semana" ? "active" : ""} onClick={() => { setAgendaMode("Semana"); if (allAgendaProfessionalsSelected) setAgendaProfessional(""); }}>Agenda</button><button className={agendaMode === "Dia" ? "active" : ""} onClick={() => { setAgendaMode("Dia"); selectDailyAgendaDate(agendaStartDate || todayDate); }}>Dia</button><button className={agendaMode === "Período" ? "active" : ""} onClick={() => { setAgendaMode("Período"); setAgendaSelectedTimes([]); }}>Consultas</button><button type="button" onClick={() => setView("Notificações")}>Notificações</button>{agendaNavigationMenu(selectedAgendaProfessionalRecord?.id)}</div>
      </div>
      <div className="agenda-board-toolbar agenda-week-filters">
        <label>Profissional<select value={selectedAgendaProfessional} onChange={event => { setAgendaProfessional(event.target.value); setAgendaSelectedTimes([]); }}>{canFilterAllQueueSchedules && agendaMode !== "Semana" && <option value={allAgendaProfessionalsValue}>Todos os profissionais</option>}{activeAgendaProfessionals.map(professional => <option key={professional.id} value={professional.name}>{professional.name}</option>)}</select></label>
        <label>Modalidade<select aria-label="Filtrar modalidade da agenda" value={agendaModality} onChange={event => { setAgendaModality(event.target.value); setAgendaSelectedTimes([]); }}>
          <option value="">Todas as modalidades</option>
          {modalityOptions.map(modality => <option key={modality} value={modality}>{agendaModalityLabel(modality)}</option>)}
        </select></label>
        {agendaMode === "Semana" && canConfigureWeek && selectedAgendaProfessionalRecord && <button className="secondary" onClick={() => {
            const value = selectedWeekly ?? { minutes: 30, days: Array.from({ length: 7 }, () => []) };
            setWeeklyDraft({ professionalId: selectedAgendaProfessionalRecord.id, value, original: JSON.stringify(value) });
          }}>Configurar agenda</button>}
        <div className="agenda-toolbar-actions"><button className="secondary" onClick={() => window.print()}>▣ Imprimir</button><button className="secondary agenda-block-action" title={allAgendaProfessionalsSelected ? "Selecione um profissional específico para bloquear ou desbloquear horários" : undefined} disabled={allAgendaProfessionalsSelected || !selectedAgendaProfessional || !selectedAgendaRows.length || agendaBulkBusy} onClick={() => void applySelectedAgendaBlocks()}>{agendaBulkBusy ? "Salvando…" : `⊘ ${agendaBulkActionLabel}`}</button></div>
      </div>
      {agendaMode === "Semana" ? <>
        <div className="agenda-board-toolbar agenda-week-navigation">
            <button className="secondary" type="button" aria-label="Semana anterior" onClick={() => selectDailyAgendaDate(addDays(selectedAgendaDate, -7))}>‹ Anterior</button>
          <div className="agenda-week-calendar">
          <label>Mês<select value={selectedAgendaDate.slice(5, 7)} onChange={event => selectDailyAgendaDate(`${selectedAgendaDate.slice(0, 4)}-${event.target.value}-01`)}>
            {Array.from({ length: 12 }, (_, month) => <option key={month} value={String(month + 1).padStart(2, "0")}>{new Date(2026, month, 1).toLocaleDateString("pt-BR", { month: "long" })}</option>)}
          </select></label>
          <label>Ano<select value={selectedAgendaDate.slice(0, 4)} onChange={event => selectDailyAgendaDate(`${event.target.value}-${selectedAgendaDate.slice(5, 7)}-01`)}>
            {Array.from({ length: 11 }, (_, index) => Number(selectedAgendaDate.slice(0, 4)) - 5 + index).map(year => <option key={year}>{year}</option>)}
          </select></label>
          <button className="secondary" type="button" onClick={() => selectDailyAgendaDate(todayDate)}>Hoje</button>
          <label>Exibir<select value={agendaWeekdaysOnly ? "uteis" : "completa"} onChange={event => setAgendaWeekdaysOnly(event.target.value === "uteis")}>
            <option value="completa">Semana completa</option><option value="uteis">Dias úteis</option>
          </select></label>
          </div>
            <button className="secondary" type="button" aria-label="Próxima semana" onClick={() => selectDailyAgendaDate(addDays(selectedAgendaDate, 7))}>Próxima ›</button>
        </div>
        {agendaModality && <p className="agenda-modality-hint">Consultas de outras modalidades permanecem ocupadas e identificadas no calendário.</p>}
        <ul className="agenda-week-legend" aria-label="Filtros dos horários">
          {[["free", "+ Disponível"], ["booked", "✎ Consulta"], ["blocked", "Bloqueado"], ["past", "Passado"], ["unavailable", "Indisponível"]].map(([status, label]) => <li key={status} className={`agenda-week-${status}`}><button type="button" aria-pressed={agendaWeekFilters.includes(status)} onClick={() => toggleAgendaWeekFilter(status)}>{label}</button></li>)}
        </ul>
        <div className="agenda-week-scroll"><div className={`agenda-week-grid agenda-week-grid-aligned${agendaWeekdaysOnly ? " agenda-week-grid-workdays" : ""}`} style={{ gridTemplateRows: `auto repeat(${Math.max(1, weekDisplayTimes.length)}, minmax(1.75rem, auto))` }}>
          {weekDates.map(date => {
            const dayAppointments = weekAppointments.get(date) ?? [];
            const dayRows = rowsForAgendaDay(date, dayAppointments, blocksForAgendaDay(date), weekDisplayTimes);
            return <section key={date} className={`agenda-week-day${date === todayDate ? " agenda-week-today" : ""}`} style={{ gridRow: `1 / span ${Math.max(1, weekDisplayTimes.length) + 1}` }}>
            <h3 aria-current={date === todayDate ? "date" : undefined}>{new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" })}</h3>
            {!dayRows.length && agendaWeekVisible("unavailable") && <p className="agenda-empty-day">Sem horários configurados</p>}
            {dayRows.map(row => {
              const regularTime = regularWeekTimeSet.has(row.time);
              const renderCell = (content: React.ReactNode) => <div key={row.time} className="agenda-week-row" data-time={row.time}>{content}</div>;
              if (row.appointment) {
                const item = row.appointment;
                if (!row.appointmentStartsHere && !regularTime) return renderCell(null);
                const presentation = agendaOccupiedPresentation(item.modality, agendaModality, row.appointmentStartsHere);
                const startAppointments = row.appointmentStartsHere ? dayAppointments.filter(appointment => appointment.time === row.time) : [item];
                return renderCell(startAppointments.map((appointment, index) => {
                  const display = startAppointments.length === 1 ? presentation : agendaOccupiedPresentation(appointment.modality, agendaModality, true);
                  return <button key={`${row.time}-${appointmentKey(appointment)}-${index}`} className={`agenda-week-entry agenda-week-booked agenda-week-labelled${display.highlighted ? "" : " agenda-booked-other-mode"}`} style={{ visibility: agendaWeekVisible(display.status) ? undefined : "hidden" }} title={`${row.appointmentStartsHere ? "Agendado" : "Ocupado"} · ${display.label}`} aria-label={`${row.time}: ${row.appointmentStartsHere ? "Agendado" : "Ocupado"} · ${display.label}. Abrir detalhes da consulta`} onClick={() => showAgendaDetails(appointment)}>
                    <time>{row.time}</time><span aria-hidden="true">✎</span><span className="agenda-week-modality">{display.label}</span>
                  </button>;
                }));
              }
              // An off-grid time introduced by an appointment on another day
              // is an alignment placeholder, not an additional bookable time.
              if (!regularTime && !row.availableSpecialties.length) return renderCell(null);
              const past = new Date(`${date}T${row.time}:00`).getTime() <= Date.now();
              const status = agendaWeekEmptySlotStatus(Boolean(row.block), past, Boolean(row.availableSpecialties.length && defaultBookingModality));
              if (status !== "free") {
                const label = status === "blocked" ? "Bloqueado" : status === "past" ? "Encerrado" : "Indisponível";
                return renderCell(<div className={`agenda-week-entry agenda-week-${status}`} style={{ visibility: agendaWeekVisible(status) ? undefined : "hidden" }} title={label}><time>{row.time}</time><span className="agenda-week-status">{label}</span></div>);
              }
              return renderCell(<button className="agenda-week-entry agenda-week-free" style={{ visibility: agendaWeekVisible("free") ? undefined : "hidden" }} aria-label={`${canBookAgendaSlot ? "Agendar" : "Disponível"} em ${formatDate(date)} às ${row.time}`} disabled={!canBookAgendaSlot || !selectedAgendaProfessionalRecord} onClick={() => {
                if (selectedAgendaProfessionalRecord) openAgendaBooking(date, row.time, selectedAgendaProfessionalRecord, row.availableSpecialties, defaultBookingModality);
              }}><time>{row.time}</time><span aria-hidden="true">+</span></button>);
            })}
          </section>; })}
        </div></div>
      </> :
      agendaMode === "Dia" ? allAgendaProfessionalsSelected ? <div className="agenda-period-view agenda-all-professionals-view">
        <div className="daily-agenda-head"><div><small>AGENDA CONSOLIDADA</small><h2>{new Date(`${selectedAgendaDate}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}</h2><p>Consultas de todos os profissionais ativos.</p></div><div className="agenda-all-professionals-navigation"><button className="secondary" aria-label="Dia anterior" onClick={() => selectDailyAgendaDate(addDays(selectedAgendaDate, -1))}>‹ Dia anterior</button><button className={isTodayPeriod ? "today-button active" : "today-button"} onClick={() => { selectDailyAgendaDate(todayDate); flash(`Agenda de hoje (${formatDate(todayDate)}) selecionada.`); }}>HOJE</button><button className="secondary" aria-label="Próximo dia" onClick={() => selectDailyAgendaDate(addDays(selectedAgendaDate, 1))}>Próximo dia ›</button></div></div>
        <div className="agenda-filter-grid agenda-all-professionals-filter"><label className="agenda-search-field">Buscar paciente<input value={agendaSearch} onChange={event => setAgendaSearch(event.target.value)} placeholder="Digite nome, CPF ou telefone" /></label>{agendaSearch && <button className="secondary" onClick={() => setAgendaSearch("")}>Limpar busca</button>}</div>
        <div className="history-filter-summary"><b>{dailyAppointments.filter(item => matchesAgendaModality(item) && appointmentMatchesPatientSearch(item, agendaSearch)).length}</b><span>consulta(s) de todos os profissionais no dia selecionado</span></div>
        {dailyAppointments.some(item => matchesAgendaModality(item) && appointmentMatchesPatientSearch(item, agendaSearch)) ? <AppointmentTable items={dailyAppointments.filter(item => matchesAgendaModality(item) && appointmentMatchesPatientSearch(item, agendaSearch))} actions={agendaAppointmentActions} /> : <div className="empty-state">Nenhuma consulta corresponde ao dia e à busca informados.</div>}
        <div className="workflow-rule"><b>Bloqueios por profissional</b><span>Para bloquear, desbloquear ou visualizar horários livres, selecione um profissional específico no campo Profissional.</span></div>
      </div> : <div className="agenda-day-layout">
        <aside className="agenda-calendar-panel">
          <div className="agenda-mini-calendar-head"><button aria-label="Mês anterior" onClick={() => setAgendaCalendarMonth(current => shiftMonth(current, -1))}>‹</button><b>{calendarReference.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</b><button aria-label="Próximo mês" onClick={() => setAgendaCalendarMonth(current => shiftMonth(current, 1))}>›</button></div>
          <div className="agenda-mini-weekdays">{["D", "S", "T", "Q", "Q", "S", "S"].map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}</div>
          <div className="agenda-mini-days">{calendarDates.map((date, index) => date ? <button key={date} className={`${date === selectedAgendaDate ? "selected " : ""}${date === todayDate ? "today " : ""}`} onClick={() => selectDailyAgendaDate(date)}><span>{Number(date.slice(-2))}</span>{appointmentList.some(item => item.date === date && professionalNameMatches(professionalFromDetail(item.detail), selectedAgendaProfessional) && appointmentBlocksSchedule(item.status)) && <i className="has-appointment" />}{scheduleBlocks.some(block => isActiveScheduleBlock(block) && professionalNameMatches(block.professional, selectedAgendaProfessional) && scheduleBlockOccursOn(block, date)) && <i className="has-block" />}</button> : <span key={`empty-${index}`} />)}</div>
          <button className={isTodayPeriod ? "today-button active" : "today-button"} onClick={() => { selectDailyAgendaDate(todayDate); flash(`Agenda de hoje (${formatDate(todayDate)}) selecionada.`); }}>HOJE</button>
          <div className="agenda-calendar-legend"><span><i className="has-appointment" />Com consulta</span><span><i className="has-block" />Com bloqueio</span></div>
        </aside>
        <div className="agenda-timeline-panel">
          <div className="agenda-day-head">
            <button aria-label="Dia anterior" onClick={() => selectDailyAgendaDate(addDays(selectedAgendaDate, -1))}>‹</button>
            <div><small>AGENDA</small><h2>{new Date(`${selectedAgendaDate}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}</h2><p>{selectedAgendaProfessional || "Nenhum profissional ativo"}</p></div>
            <button aria-label="Próximo dia" onClick={() => selectDailyAgendaDate(addDays(selectedAgendaDate, 1))}>›</button>
          </div>
          <div className="agenda-day-search"><label><span>⌕</span><input value={agendaSearch} onChange={event => { setAgendaSearch(event.target.value); setAgendaSelectedTimes([]); }} placeholder="Buscar paciente por nome, CPF ou telefone" /></label>{agendaSearch && <button className="secondary" onClick={() => { setAgendaSearch(""); setAgendaSelectedTimes([]); }}>Limpar</button>}</div>
          <div className="agenda-day-summary" aria-label="Filtrar horários da agenda"><button type="button" className={agendaTimelineFilter === "Consultas" ? "active" : ""} aria-pressed={agendaTimelineFilter === "Consultas"} onClick={() => toggleAgendaTimelineFilter("Consultas")}><b>{dailyAppointments.length}</b> consultas</button><button type="button" className={agendaTimelineFilter === "Livres" ? "active" : ""} aria-pressed={agendaTimelineFilter === "Livres"} onClick={() => toggleAgendaTimelineFilter("Livres")}><b>{freeSlotCount}</b> horários livres</button><button type="button" className={agendaTimelineFilter === "Intervalos bloqueados" ? "active" : ""} aria-pressed={agendaTimelineFilter === "Intervalos bloqueados"} onClick={() => toggleAgendaTimelineFilter("Intervalos bloqueados")}><b>{blockedSlotCount}</b> intervalos bloqueados</button><button type="button" className={agendaTimelineFilter === "Bloqueios ativos" ? "active" : ""} aria-pressed={agendaTimelineFilter === "Bloqueios ativos"} onClick={() => toggleAgendaTimelineFilter("Bloqueios ativos")}><b>{activeBlocksForDay.length}</b> bloqueios ativos</button></div>
          <div className="agenda-bulk-selector"><label><input type="checkbox" checked={allVisibleAgendaRowsSelected} disabled={!selectableVisibleRows.length || agendaBulkBusy} onChange={toggleAllVisibleAgendaSlots} /><span>Selecionar todos os horários visíveis</span></label><div><b>{selectedAgendaRows.length}</b><span>horário(s) selecionado(s)</span><small>{selectedFreeRows.length} para bloquear • {selectedBlockedRows.length} para desbloquear</small></div></div>
          <div className="agenda-timeline" aria-label={`Horários de ${selectedAgendaProfessional} em ${formatDate(selectedAgendaDate)}`}>
            {visibleDailyRows.map(row => {
              if (row.appointment && row.appointmentStartsHere) {
                const specialty = specialtyFromDetail(row.appointment.detail) as Specialty;
                const duration = appointmentDuration(row.appointment);
                return <article className={`agenda-slot agenda-slot-booked${matchesAgendaModality(row.appointment) ? "" : " agenda-booked-other-mode"}`} key={row.time}>
                  {agendaSlotSelector(row.time, true, "Consulta agendada")}
                  <time>{row.time}</time><span className="agenda-slot-marker">●</span>
                  <div className="agenda-slot-patient"><b>{row.appointment.patient}</b><small>{row.appointment.plan} • {row.appointment.consultationType} • {agendaModalityLabel(row.appointment.modality)}</small></div>
                  <div className="agenda-slot-specialty"><b>{(row.appointment.aestheticService || specialty).toLocaleUpperCase("pt-BR")}</b><small>{duration} minutos</small>{row.appointment.responsibleDoctor && <small>Responsável corrigido: {row.appointment.responsibleDoctor}</small>}</div>
                  <Status tone={row.appointment.tone}>{row.appointment.status}</Status>
                  <div className="agenda-slot-actions">{agendaAppointmentActions(row.appointment)}</div>
                </article>;
              }
              if (row.block) return <article className={`agenda-slot agenda-slot-blocked ${agendaSelectedTimes.includes(row.time) ? "agenda-slot-selected" : ""}`} key={row.time}>{agendaSlotSelector(row.time, false, "Horário bloqueado")}<time>{row.time}</time><span className="agenda-slot-marker">🔒</span><div className="agenda-slot-block-detail"><b>Horário bloqueado</b><small>{row.block.reason} • {row.block.type}</small></div><span className="agenda-slot-toggle-hint">Selecionar para desbloquear</span></article>;
              if (!row.availableSpecialties.length) return <article className="agenda-slot agenda-slot-unavailable" key={row.time}>{agendaSlotSelector(row.time, true, row.unavailableLabel)}<time>{row.time}</time><span className="agenda-slot-marker">⊘</span><div><b>{row.unavailableLabel}</b><small>Horário visível apenas para consulta; não é possível agendar neste período.</small></div></article>;
              return <article className={`agenda-slot agenda-slot-free ${agendaSelectedTimes.includes(row.time) ? "agenda-slot-selected" : ""}`} key={row.time}>{agendaSlotSelector(row.time, false, "Horário disponível")}<time>{row.time}</time><span className="agenda-slot-marker">●</span><div><b>Horário disponível</b><small>{row.availableSpecialties.join(" • ")}</small></div><div className="agenda-free-actions"><span className="agenda-slot-toggle-hint">Selecionar para bloquear</span><button className="primary" disabled={!defaultBookingModality || !selectedAgendaProfessionalRecord || !(roleCanScheduleAppointments({ role: currentRole, active: true, clinicFunction: currentClinicFunction }) || (canBookExternal && fiscalDoctor && externalDoctorMatches(fiscalDoctor, selectedAgendaProfessional, professionals)))} onClick={() => { if (selectedAgendaProfessionalRecord) openAgendaBooking(selectedAgendaDate, row.time, selectedAgendaProfessionalRecord, row.availableSpecialties, defaultBookingModality); }}>＋ Agendar</button></div></article>;
            })}
            {!visibleDailyRows.length && <div className="empty-state">Nenhum paciente corresponde à busca nesta agenda.</div>}
          </div>
        </div>
      </div> : <div className="agenda-period-view">
        <div className="daily-agenda-head"><div><small>PERÍODO DA AGENDA</small><h2>{periodTitle}</h2><p>Consultas de {selectedAgendaProfessionalLabel} no período selecionado.</p></div><button className={isTodayPeriod ? "today-button active" : "today-button"} onClick={() => { selectDailyAgendaDate(todayDate); flash(`Agenda de hoje (${formatDate(todayDate)}) selecionada.`); }}>HOJE</button></div>
        <div className="agenda-filter-grid">
          <label className="agenda-search-field">Buscar paciente<input value={agendaSearch} onChange={e => setAgendaSearch(e.target.value)} placeholder="Digite nome, CPF ou telefone" /></label>
          <label>Data inicial<input type="date" value={agendaStartDate} max={agendaEndDate || undefined} onChange={e => { const nextDate = e.target.value; setAgendaStartDate(nextDate); if (agendaEndDate < nextDate) setAgendaEndDate(nextDate); }} /></label>
          <label>Data final<input type="date" value={agendaEndDate} min={agendaStartDate || undefined} onChange={e => setAgendaEndDate(e.target.value)} /></label>
          <label>Status<select aria-label="Filtrar agenda por status" value={agendaStatusFilter} onChange={e => setAgendaStatusFilter(e.target.value)}><option value="">Todos os status</option>{agendaStatusOptions.map(status => <option key={status} value={status}>{status}</option>)}</select></label>
          <label>Atendimento / convênio<select aria-label="Filtrar agenda por atendimento ou convênio" value={agendaPlanFilter} onChange={e => setAgendaPlanFilter(e.target.value)}><option value="">Todos os atendimentos</option><option value="Particular">Particular</option><option value="__convenios__">Todos os convênios</option>{agendaPlanOptions.filter(plan => normalizeLookupValue(plan) !== "particular").map(plan => <option key={plan} value={plan}>{plan}</option>)}</select></label>
          {(agendaSearch || agendaStatusFilter || agendaPlanFilter || agendaModality) && <button className="secondary" onClick={() => { setAgendaSearch(""); setAgendaStatusFilter(""); setAgendaPlanFilter(""); setAgendaModality(""); }}>Limpar filtros</button>}
        </div>
        <div className="history-filter-summary">
          <b>{agendaAppointments.length}</b><span>consulta(s)</span>
          <span>Valor das consultas {money(agendaAppointments.reduce((sum, item) => sum + item.price, 0))}</span>
          <span>Recebimentos registrados {money(agendaAppointments.reduce((sum, item) => sum + recordedReceived(item), 0) / 100)}</span>
        </div>
        {agendaAppointments.length ? <div className="table-wrap"><table>
          <thead><tr><th>Data e horário</th><th>Paciente</th><th>Novo paciente</th><th>Especialidade ou serviço</th><th>Valor</th><th>Atendimento</th><th>Pagamento</th>{maySeeRepasse && <th>Repasse profissional</th>}</tr></thead>
          <tbody>{agendaAppointments.map(item => <tr key={appointmentKey(item)}>
            <td>{formatDate(item.date)} {item.time}</td>
            <td><button className="secondary" onClick={() => showAgendaDetails(item)}>{item.patient}</button></td>
            <td>{firstAppointment(item) ? "Sim" : "Não"}</td>
            <td>{item.aestheticService || specialtyFromDetail(item.detail)}</td>
            <td>{money(item.price)}</td><td>{appointmentQueueStatusLabel(item.status)}</td><td>{paymentStatus(item)}</td>
            {maySeeRepasse && <td>{typeof item.transferAmount === "number" ? money(item.transferAmount) : "?"}</td>}
          </tr>)}</tbody>
        </table></div> : <div className="empty-state">Nenhuma consulta corresponde aos filtros.</div>}
      </div>}
    </section>;
  }
  if (view === "Histórico") {
    const historyProfessionals = uniqueNormalizedValues(appointmentList.map(responsibleDoctor));
    const historySpecialties = uniqueNormalizedValues(appointmentList.map(item => specialtyFromDetail(item.detail)));
    const normalizedHistorySearch = historySearch.trim().toLocaleLowerCase();
    const historyItems = appointmentList.filter(item => {
      const matchesTab = historyTab === "Todos os registros" || item.status === "Finalizada";
      const patient = patients.find(record => record.name === item.patient);
      const matchesSearch = !normalizedHistorySearch || [item.patient, appointmentResponsibilityDetail(item), item.plan, item.consultationType, patient?.phone || "", patient?.cpf || ""].some(value => value.toLocaleLowerCase().includes(normalizedHistorySearch));
      const matchesStart = !historyStartDate || item.date >= historyStartDate;
      const matchesEnd = !historyEndDate || item.date <= historyEndDate;
      const matchesProfessional = !historyProfessional.trim() || responsibleDoctor(item).toLocaleLowerCase().includes(historyProfessional.trim().toLocaleLowerCase());
      const matchesSpecialty = !historySpecialty || normalizeLookupValue(specialtyFromDetail(item.detail)) === normalizeLookupValue(historySpecialty);
      return matchesTab && matchesSearch && matchesStart && matchesEnd && matchesProfessional && matchesSpecialty;
    }).sort((a,b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
    const clearHistoryFilters = () => {
      setHistorySearch("");
      setHistoryStartDate("");
      setHistoryEndDate("");
      setHistoryProfessional("");
      setHistorySpecialty("");
      setHistorySelectedPatientName("");
    };
    const selectedHistoryAppointment = historyItems.find(item => item.patient === historySelectedPatientName);
    return <section className="panel module-panel history-module">{reopenDialog}{doctorCorrectionDialog}{returnCorrectionDialog}<div className="history-tabs"><button className={historyTab === "Consultas realizadas" ? "active" : ""} onClick={() => setHistoryTab("Consultas realizadas")}>Consultas realizadas</button><button className={historyTab === "Todos os registros" ? "active" : ""} onClick={() => setHistoryTab("Todos os registros")}>Todos os registros</button><span>Pendências de pagamento são controladas exclusivamente no Financeiro.</span></div><div className="history-filter-grid"><label className="history-search-field">Buscar no histórico<input value={historySearch} onChange={e => { setHistorySearch(e.target.value); setHistorySelectedPatientName(""); }} placeholder="Nome, CPF, telefone, convênio ou tipo" /></label><label>Data inicial<input type="date" value={historyStartDate} max={historyEndDate || undefined} onChange={e => setHistoryStartDate(e.target.value)} /></label><label>Data final<input type="date" value={historyEndDate} min={historyStartDate || undefined} onChange={e => setHistoryEndDate(e.target.value)} /></label><label>Profissional<input list="history-professionals" value={historyProfessional} onChange={e => setHistoryProfessional(e.target.value)} placeholder="Digite ou selecione" /><datalist id="history-professionals">{historyProfessionals.map(professional => <option key={professional} value={professional} />)}</datalist></label><label>Especialidade<select value={historySpecialty} onChange={e => setHistorySpecialty(e.target.value)}><option value="">Todas as especialidades</option>{historySpecialties.map(specialty => <option key={specialty} value={specialty}>{specialty}</option>)}</select></label><button className="secondary" onClick={clearHistoryFilters}>Limpar filtros</button></div><div className="history-filter-summary history-selection-summary"><b>{historyItems.length}</b><span>{historyTab === "Consultas realizadas" ? "consulta(s) realizada(s)" : "registro(s) encontrado(s)"}</span>{historySelectedPatientName && <strong>Paciente selecionado: {historySelectedPatientName}</strong>}<button className="primary" disabled={!selectedHistoryAppointment} onClick={() => selectedHistoryAppointment && openNewConsultationBooking(selectedHistoryAppointment.patient, selectedHistoryAppointment)}>＋ Nova consulta</button>{(historyStartDate || historyEndDate) && <small>Período: {historyStartDate ? formatDate(historyStartDate) : "início"} até {historyEndDate ? formatDate(historyEndDate) : "hoje"}</small>}</div>{historyItems.length ? <AppointmentTable items={historyItems} showDate actions={item => appointmentOptions(item, <>{canCorrectMistakenFinalization(item) && <button className="secondary" onClick={() => beginAppointmentEdit(item)}>Editar</button>}{correctDoctorAction(item)}{correctReturnAction(item)}<label className="history-patient-selector"><input type="checkbox" checked={historySelectedPatientName === item.patient} onChange={() => setHistorySelectedPatientName(current => current === item.patient ? "" : item.patient)} /><span>Selecionar paciente</span></label></>)} /> : <div className="empty-state">Nenhum atendimento corresponde aos filtros informados.</div>}</section>;
  }
  const workflowBaseItems = view === "Confirmar Presença"
    ? filtered.filter(a => normalizeAppointmentWorkflowStatus(a.status) === "Agendada")
    : filtered.filter(a => normalizeAppointmentWorkflowStatus(a.status) === "Aguardando Chegar");
  const workflowItems = workflowBaseItems
    .filter(item =>
      (currentRole !== "Profissional" || (fiscalDoctor && isExternalConsultation(item) &&
        externalDoctorMatches(fiscalDoctor, responsibleDoctor(item), professionals))) &&
      appointmentMatchesPatientSearch(item, workflowSearch) &&
      (!workflowStartDate || item.date >= workflowStartDate) &&
      (!workflowEndDate || item.date <= workflowEndDate) &&
      (!workflowProfessional || professionalFromDetail(item.detail) === workflowProfessional)
    )
    .sort((a,b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const workflowActions = (a: AppointmentRecord) => {
    const transitionBusy = Boolean(appointmentTransitionBusyKey);
    if (view === "Confirmar Presença") {
      const currentTransitionBusy = appointmentTransitionBusyKey === appointmentKey(a);
      return appointmentOptions(a, <><button className="action" disabled={transitionBusy || scheduleChangeBusy} onClick={() => void confirmPresenceAppointment(a)}>{currentTransitionBusy ? "Gravando…" : "Confirmar presença"}</button><button className="secondary" disabled={transitionBusy || scheduleChangeBusy} onClick={() => cancelAppointment(a)}>Desmarcar consulta</button><button className="secondary" disabled={transitionBusy || scheduleChangeBusy} onClick={() => beginAppointmentReschedule(a)}>Remarcar</button></>);
    }
    if (view === "Check-in") {
      const currentTransitionBusy = appointmentTransitionBusyKey === appointmentKey(a);
      const receiptKey = sharedReceiptKey(a);
      const receiptAction = receiptKey && <button className="action payment-action" disabled={transitionBusy}
        onClick={() => setCheckInReceiptKey(receiptKey)}>{sharedReceiptLabel(a)}</button>;
      if (isExternalConsultation(a)) return <>
        <button className="action" disabled={transitionBusy} onClick={() => void checkInAppointment(a)}>Check-in sem pagamento</button>
        {receiptAction}
      </>;
      return appointmentOptions(a, <>
        <button className="action" disabled={transitionBusy} onClick={() => void checkInAppointment(a)}>
          {currentTransitionBusy ? "Gravando…" : a.paid ? "Confirmar check-in" : "Check-in sem pagamento"}
        </button>
        {receiptAction}
        <button className="action appointment-absence" disabled={transitionBusy} title="Marcar que o paciente faltou"
          onClick={() => void markAppointmentNoShow(a)}>{currentTransitionBusy ? "Gravando…" : "Marcar falta"}</button>
      </>);
    }
    return appointmentOptions(a);
  };
  const workflowToday = currentLocalDateKey();
  return <section className={`panel module-panel workflow-module ${view === "Check-in" ? "checkin-workflow" : ""}`}>
    {appointmentWorkflowDialogs}
    {view === "Check-in" && checkInReceiptKey && <div>
      <button type="button" className="secondary" onClick={() => setCheckInReceiptKey("")}>Fechar recebimento</button>
      <ReceiptsPanel key={checkInReceiptKey} checkInAccountKey={checkInReceiptKey} onChanged={() => {
        setCheckInReceiptKey("");
        void refreshReceiptStatus();
        flash("Recebimento registrado. Confirme o check-in para enviar o paciente à fila.");
      }} />
    </div>}
    <div className="workflow-rule"><b>Fluxo obrigatório</b><span>Confirmação → Check-in → Fila → Finalização pelo profissional responsável</span></div>
    <div className="workflow-filter-grid">
      <label className="workflow-search-field">Buscar paciente<input value={workflowSearch} onChange={e => setWorkflowSearch(e.target.value)} placeholder="Digite nome, CPF ou telefone" /></label>
      <label>Data inicial<input type="date" value={workflowStartDate} max={workflowEndDate || undefined} onChange={e => { const nextDate = e.target.value; setWorkflowStartDate(nextDate); if (workflowEndDate && workflowEndDate < nextDate) setWorkflowEndDate(nextDate); }} /></label>
      <label>Data final<input type="date" value={workflowEndDate} min={workflowStartDate || undefined} onChange={e => setWorkflowEndDate(e.target.value)} /></label>
      <label>Profissional<select value={workflowProfessional} onChange={e => setWorkflowProfessional(e.target.value)}><option value="">Todos os profissionais</option>{appointmentProfessionals.map(professional => <option key={professional}>{professional}</option>)}</select></label>
      <button className="secondary" onClick={() => { setWorkflowStartDate(workflowToday); setWorkflowEndDate(workflowToday); }}>Hoje</button>
      {(workflowSearch || workflowStartDate || workflowEndDate || workflowProfessional) && <button className="secondary" onClick={() => { setWorkflowSearch(""); setWorkflowStartDate(""); setWorkflowEndDate(""); setWorkflowProfessional(""); }}>Limpar filtros</button>}
    </div>
    <div className="history-filter-summary"><b>{workflowItems.length}</b><span>{view === "Confirmar Presença" ? "consulta(s) aguardando confirmação" : "paciente(s) liberado(s) para check-in"}</span></div>
    {workflowItems.length ? <AppointmentTable items={workflowItems} actions={workflowActions} showDate extraColumn={view === "Check-in" ? appointment => {
      const status = paymentStatus(appointment);
      return <Status tone={status === "Sim" ? "green" : status === "Parcial" ? "amber" : "gray"}>{status}</Status>;
    } : undefined} extraColumnHeader={view === "Check-in" ? "PAGAMENTO REGISTRADO" : ""} actionsHeader={view === "Check-in" ? "AÇÕES" : ""} /> : <div className="empty-state">Nenhum paciente corresponde ao período e à busca nesta etapa do fluxo.</div>}
  </section>;
}
