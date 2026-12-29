import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const portalAccessSource = await readFile(new URL("../app/PortalAccessLayout.tsx", import.meta.url), "utf8");
const clinicSource = await readFile(new URL("../app/ClinicSystem.tsx", import.meta.url), "utf8");
const globalsSource = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
const layoutSource = await readFile(new URL("../app/layout.tsx", import.meta.url), "utf8");
const faviconSource = await readFile(new URL("../public/favicon.svg", import.meta.url), "utf8");
const faviconIco = await readFile(new URL("../public/favicon.ico", import.meta.url));
const appleTouchIcon = await readFile(new URL("../public/apple-touch-icon.png", import.meta.url));
const safariPinnedTabSource = await readFile(new URL("../public/safari-pinned-tab.svg", import.meta.url), "utf8");
const browserConfigSource = await readFile(new URL("../public/browserconfig.xml", import.meta.url), "utf8");
const webManifest = JSON.parse(await readFile(new URL("../public/site.webmanifest", import.meta.url), "utf8"));
const vercelConfig = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));
const packageLock = JSON.parse(await readFile(new URL("../package-lock.json", import.meta.url), "utf8"));
const authSource = await readFile(new URL("../app/auth-server.ts", import.meta.url), "utf8");
const marketingStatisticsSource = await readFile(new URL("../app/marketing-statistics.ts", import.meta.url), "utf8");
const supabaseSource = await readFile(new URL("../app/supabase-database.ts", import.meta.url), "utf8");
const loginRoute = await readFile(new URL("../app/api/auth/login/route.ts", import.meta.url), "utf8");
const appointmentManagementRoute = await readFile(new URL("../app/api/appointments/manage/route.ts", import.meta.url), "utf8");
const patientManagementRoute = await readFile(new URL("../app/api/patients/manage/route.ts", import.meta.url), "utf8");
const usersAccessRoute = await readFile(new URL("../app/api/users/access/route.ts", import.meta.url), "utf8");
const clientErrorsRoute = await readFile(new URL("../app/api/client-errors/route.ts", import.meta.url), "utf8");
const manualSource = await readFile(new URL("../app/SystemManual.tsx", import.meta.url), "utf8");
const manualPdfSource = await readFile(new URL("../scripts/create-system-manual-pdf.py", import.meta.url), "utf8");
const medicalPrescriptionPanelSource = await readFile(new URL("../app/MedicalPrescriptionPanel.tsx", import.meta.url), "utf8");
const medicalPrescriptionSource = await readFile(new URL("../app/medical-prescription.ts", import.meta.url), "utf8");
const bookingFlowSource = await readFile(new URL("../app/agendamento/BookingFlow.tsx", import.meta.url), "utf8");
const patientPortalSource = await readFile(new URL("../app/portal-paciente/PatientPortal.tsx", import.meta.url), "utf8");
const previewAccessRoute = await readFile(new URL("../app/api/auth/preview-access/route.ts", import.meta.url), "utf8");
const publicBookingRouteSource = await readFile(new URL("../app/api/public-booking/route.ts", import.meta.url), "utf8");
const inventoryManagementSource = await readFile(new URL("../app/inventory-management.ts", import.meta.url), "utf8");
const careWorkflowSource = await readFile(new URL("../app/care-workflow.ts", import.meta.url), "utf8");
const { APP_RELEASE, APP_REVISION, nextReleaseVersion, releaseVersionSequence } = await import("../app/release-version.ts");
const clinicalAccessSource = await readFile(new URL("../app/clinical-record-access.ts", import.meta.url), "utf8");
const roleAccessSource = await readFile(new URL("../app/role-access.ts", import.meta.url), "utf8");
const { normalizeAuthUsername, passwordCandidates } = await import("../app/auth-credentials.ts");
const {
  appointmentBlocksSchedule,
  canCancelAppointment,
  appointmentQueueStatusLabel,
  appointmentStatusTone,
  deduplicateAppointments,
  isAppointmentCanceled,
  isAppointmentCareLocked,
  normalizeAppointmentForDisplay,
  normalizeAppointmentCancellationStatus,
  normalizeAppointmentWorkflowStatus,
  normalizeLookupValue,
  uniqueNormalizedValues,
} = await import("../app/appointment-normalization.ts");
const {
  appointmentWasRescheduled,
  createAppointmentScheduleChange,
  scheduleChangeStatistics,
} = await import("../app/appointment-schedule-history.ts");
const {
  isEstheticianProfessional,
  isMedicalProfessional,
  isPsychologistProfessional,
  medicalRecordAccessScope,
  medicalRecordAccessScopeForRole,
  professionalCanAccessMedicalRecord,
  professionalHasRegisteredCrm,
  professionalMayAttend,
  professionalMatchesIdentity,
  professionalNameMatches,
  registeredProfessionalNames, registeredProfessionalName,
} = await import("../app/professional-access.ts");
const {
  queueAppointmentMatchesAccess,
  queueRoleCanFilterAllSchedules,
} = await import("../app/queue-access.ts");
const { patientMatchesSearch, searchPatientDirectory } = await import("../app/patient-search.ts");
const { savePatientWithRetry, upsertPatientByName } = await import("../app/patient-persistence.ts");
const { patientAgeAt, patientAgeLabel } = await import("../app/patient-age.ts");
const { appointmentMatchesGlobalSearch } = await import("../app/global-search.ts");
const {
  latestClinicalActivitySortKey,
  medicalTimestampSortKey,
  sortMedicalEvolutionsNewestFirst,
} = await import("../app/medical-history.ts");
const {
  mayEditCurrentMedicalEvolution,
  mayEditMedicalEvolution,
  mayRegisterNewMedicalEvolution,
} = await import("../app/medical-record-rules.ts");
const {
  baseMedicalRecordPrintItemId,
  isMedicalPrintItemSelected,
  medicalEvolutionPrintItemId,
  updateAllMedicalPrintItems,
  updateMedicalPrintItemSelection,
} = await import("../app/medical-record-print.ts");
const {
  addScheduleBlockUnlockRange,
  describeScheduleBlockRecurrence,
  describeScheduleUnlockRange,
  isActiveScheduleBlock,
  markScheduleBlockAsUnblocked,
  scheduleBlockCovers,
  scheduleBlockOccursOn,
  scheduleBlocksOverlap,
} = await import("../app/schedule-blocks.ts");
const {
  mergeAppointmentsWithPersistedState,
  mergePatientsWithPersistedState,
  mergeProfessionalsWithPersistedState,
} = await import("../app/clinic-state-merge.ts");
const {
  clinicStateConfirmsClinicalWrite,
  mergeClinicStatePayload,
} = await import("../app/clinic-state-persistence.ts");
const {
  legacyMedicalRecordStorageKey,
  medicalRecordStorageKey,
  migrateMedicalRecordEntriesToStableKeys,
  readMedicalRecordEntry,
  writeMedicalRecordEntry,
} = await import("../app/medical-record-storage.ts");
const {
  MEDICAL_RECORD_HTML_PREFIX,
  medicalRecordHasContent,
  medicalRecordHtml,
  medicalRecordPlainText,
  normalizeMedicalRecordValue,
  serializeMedicalRecordHtml,
} = await import("../app/medical-record-rich-text.ts");
const { resolveMedicalRecordForFinalization } = await import("../app/medical-record-finalization.ts");
const {
  consultationSlotKind,
  consultationStartTimes,
  normalizeConsultationSchedules,
} = await import("../app/consultation-schedule.ts");
const {
  defaultViewForRole,
  roleCanAccessView,
  roleCanScheduleAppointments,
  roleCanUseGlobalSearch,
} = await import("../app/role-access.ts");
const {
  normalizeInventoryMaterials,
  normalizeInventoryMovements,
  normalizeInventoryPriceAdjustments,
  normalizeInventoryRequests,
  normalizeInventoryClinicFunction,
  normalizeInventorySector,
  inventoryRequestedStatus,
  normalizeLoadMapAssets,
} = await import("../app/inventory-state.ts");
const {
  careOrderInvoiceNumber,
  careOrderMayBeClosed,
  careOrderTotal,
  planBillingMode,
  planUsesMonthlyBilling,
} = await import("../app/care-workflow.ts");
const {
  estimatedStockCoverageDays,
  findInventoryMaterialByCode,
  inventoryMovementValue,
  inventoryPriceAdjustmentSummary,
  inventorySummary,
  materialSaleValue,
  materialWeightedAverageCost,
  materialGrossMarginPercent,
  priceAdjustmentImpact,
  replenishInventoryMaterial,
  suggestedReorderQuantity,
} = await import("../app/inventory-management.ts");

test("every profile is routed only to views allowed by the central access policy", () => {
  const administrator = { role: "Administrador", active: true, medicalRecordScope: "all" };
  const manager = { role: "Gerente", active: true, medicalRecordScope: "none" };
  const receptionist = { role: "Usuário", active: true, medicalRecordScope: "none" };
  const physician = { role: "Profissional", active: true, medicalRecordScope: "all" };
  const esthetician = { role: "Profissional", active: true, medicalRecordScope: "assigned" };
  const unlinkedProfessional = { role: "Profissional", active: true, medicalRecordScope: "none" };
  const marketing = { role: "Marketing", active: true, medicalRecordScope: "none" };

  assert.equal(defaultViewForRole(administrator), "Painel Vivaclin");
  assert.equal(defaultViewForRole(manager), "Painel Vivaclin");
  assert.equal(defaultViewForRole(receptionist), "Painel Vivaclin");
  assert.equal(defaultViewForRole(physician), "Fila de Atendimento");
  assert.equal(defaultViewForRole({ ...physician, clinicFunction: "Auxiliar de Enfermagem" }), "Procedimentos e Exames");
  assert.equal(defaultViewForRole({ ...physician, clinicFunction: "Almoxarifado" }), "Almoxarifado");
  assert.equal(defaultViewForRole(marketing), "Estatísticas de Marketing");

  assert.equal(roleCanAccessView("Configurações", administrator), true);
  assert.equal(roleCanAccessView("Auditoria", administrator), true);
  assert.equal(roleCanAccessView("Configurações", manager), false);
  assert.equal(roleCanAccessView("Usuários", manager), true);
  assert.equal(roleCanAccessView("Financeiro", receptionist), false);
  assert.equal(roleCanAccessView("Procedimentos e Exames", receptionist), true);
  assert.equal(roleCanAccessView("Almoxarifado", receptionist), false);
  assert.equal(roleCanAccessView("Pendências de Pagamento", receptionist), true);
  assert.equal(roleCanAccessView("Prontuários", receptionist), false);

  assert.equal(roleCanAccessView("Fila de Atendimento", physician), true);
  assert.equal(roleCanAccessView("Prontuários", physician), true);
  assert.equal(roleCanAccessView("Pacientes", physician), false);
  assert.equal(roleCanAccessView("Pacientes", esthetician), true);
  assert.equal(roleCanAccessView("Prontuários", unlinkedProfessional), false);
  assert.equal(roleCanAccessView("Consultas", physician), false);
  assert.equal(roleCanAccessView("Procedimentos e Exames", { ...physician, clinicFunction: "Farmácia" }), true);
  assert.equal(roleCanAccessView("Estoque de Materiais", { ...physician, clinicFunction: "Farmácia" }), true);
  assert.equal(roleCanAccessView("Estoque de Materiais", { ...physician, clinicFunction: "Almoxarifado" }), true);
  assert.equal(roleCanAccessView("Mapa de Carga", { ...physician, clinicFunction: "Almoxarifado" }), true);
  assert.equal(roleCanAccessView("Fila de Atendimento", { ...physician, clinicFunction: "Farmácia" }), false);
  assert.equal(roleCanAccessView("Manual do Sistema", { ...physician, clinicFunction: "Almoxarifado" }), true);
  assert.equal(roleCanAccessView("Estatísticas de Marketing", marketing), true);
  assert.equal(roleCanAccessView("Manual do Sistema", marketing), false);
  assert.match(clinicSource, /roleCanAccessView\("Manual do Sistema", accessContext\) && <button/);
  assert.match(clinicSource, /currentRole === "Marketing" \? \[\] : \[\{ icon: "\?", title: `Manual/);
  assert.equal(roleCanAccessView("Pacientes", marketing), false);
  assert.equal(roleCanAccessView("Financeiro", marketing), false);
  assert.equal(roleCanAccessView("Configurações", marketing), false);
  assert.equal(roleCanAccessView("Estatísticas de Marketing", administrator), true);
  assert.equal(roleCanAccessView("Estatísticas de Marketing", manager), true);

  assert.equal(roleCanUseGlobalSearch(administrator), true);
  assert.equal(roleCanUseGlobalSearch(receptionist), true);
  assert.equal(roleCanUseGlobalSearch(physician), false);
  assert.equal(roleCanUseGlobalSearch({ ...physician, clinicFunction: "Auxiliar de Enfermagem" }), false);
  assert.equal(roleCanUseGlobalSearch(marketing), false);
  assert.equal(roleCanScheduleAppointments(administrator), true);
  assert.equal(roleCanScheduleAppointments(manager), true);
  assert.equal(roleCanScheduleAppointments(receptionist), true);
  assert.equal(roleCanAccessView("Consultas", physician), false);
  assert.equal(roleCanAccessView("Consultas", { ...physician, canRegisterExternalConsultations: true }), true);
  assert.equal(roleCanAccessView("Consultas", { ...physician, clinicFunction: "Farmácia", canRegisterExternalConsultations: true }), false);
  assert.equal(roleCanScheduleAppointments(physician), false);
  assert.equal(roleCanScheduleAppointments({ ...physician, clinicFunction: "Farmácia" }), false);
  assert.equal(roleCanScheduleAppointments(marketing), false);
  assert.equal(roleCanScheduleAppointments({ ...receptionist, active: false }), false);
  assert.equal(roleCanAccessView("Manual do Sistema", { ...administrator, active: false }), false);
  assert.equal(defaultViewForRole({ ...administrator, active: false }), null);

  assert.match(clinicSource, /const effectiveView = roleCanAccessView\(requestedView, accessContext\)/);
  assert.match(clinicSource, /<Module key=\{effectiveView\} view=\{effectiveView\}/);
  assert.match(clinicSource, /disabled=\{!canUseGlobalSearch\}/);
});

test("the receptionist can schedule without weakening clinical security", () => {
  const receptionist = { role: "Usuário", active: true, medicalRecordScope: "none" };
  assert.equal(roleCanScheduleAppointments(receptionist), true);
  assert.equal(roleCanAccessView("Consultas", receptionist), true);
  assert.equal(roleCanAccessView("Retornos", receptionist), true);
  assert.doesNotMatch(clinicSource, /const existingSpecialtyAppointment/);
  assert.match(clinicSource, /O status de outro atendimento do paciente não bloqueia uma nova marcação/);
  assert.match(clinicSource, /isAppointmentCareLocked\(appointment\.status\)/);
  assert.match(manualSource, /Consultas em atendimento ou finalizadas permanecem protegidas/);
});

test("patient acquisition sources are configurable by the administrator", () => {
  assert.match(clinicSource, /"Como conheceu a clínica\?"/);
  assert.match(clinicSource, /activeAcquisitionSources/);
  assert.match(clinicSource, /Lista administrada em Configurações › Como conheceu a clínica\?/);
  assert.match(clinicSource, /Gerencie as opções exibidas no cadastro e usadas nas estatísticas de origem dos pacientes/);
  assert.match(manualSource, /Abra Como conheceu a clínica\? para adicionar, editar, ativar ou inativar/);
  assert.match(manualPdfSource, /Abra Como conheceu a clínica\? para adicionar, editar, ativar ou inativar/);
  assert.match(clinicSource, /Estatísticas de Marketing/);
  assert.match(clinicSource, /O perfil Marketing recebe somente totais e percentuais/);
  assert.match(authSource, /user\.role === "Marketing"/);
  assert.match(authSource, /marketingAcquisitionStatistics/);
  assert.match(marketingStatisticsSource, /appointmentSummary/);
  assert.match(marketingStatisticsSource, /specialties/);
  assert.match(marketingStatisticsSource, /totals\[label\] = 0/);
  assert.match(marketingStatisticsSource, /new Map<string, Record<string, unknown>>/);
  assert.match(marketingStatisticsSource, /\[String\(patient\.id\), patient\] as const/);
  assert.match(clinicSource, /Por dia/);
  assert.match(clinicSource, /Por mês/);
  assert.match(clinicSource, /Por ano/);
  assert.match(clinicSource, /Período personalizado/);
  assert.match(clinicSource, /Exportar CSV/);
  assert.match(authSource, /marketingStart/);
  assert.match(authSource, /marketingEnd/);
  assert.match(manualSource, /Todo o histórico, Por dia, Por mês, Por ano ou Período personalizado/);
  assert.match(clinicSource, /Quantidades por especialidade/);
  assert.match(clinicSource, /COMPARECERAM/);
  assert.match(clinicSource, /FALTARAM/);
  assert.match(clinicSource, /DESMARCADAS/);
  assert.match(clinicSource, /Entrar como Administrador/);
  assert.match(clinicSource, /Entrar como Médico Administrador/);
  assert.match(clinicSource, /Entrar como Médico/);
  assert.match(clinicSource, /Ver painel de Marketing/);
  assert.match(authSource, /VIVACLIN_HOMOLOGACAO_LOCAL/);
  assert.match(previewAccessRoute, /payload\?\.role !== "Profissional"/);
  assert.match(previewAccessRoute, /AdministradorMedico/);
  assert.doesNotMatch(previewAccessRoute, /\.chatgpt\.site/);
  assert.match(previewAccessRoute, /localPreviewAvailable/);
  assert.match(authSource, /medico\.preview@vivaclinsaude\.com\.br/);
  assert.match(authSource, /medico\.administrador\.preview@vivaclinsaude\.com\.br/);
  assert.match(authSource, /hostname === "localhost"/);
  assert.doesNotMatch(clinicSource, /mergeProfessionalsWithPersistedState\(initialProfessionals, normalizedProfessionals\)/);
  assert.doesNotMatch(clinicSource, /normalizedAppointments\.length === 0/);
  assert.match(authSource, /name: "Dra\. Danielle Costa"/);
  assert.match(manualSource, /O perfil Marketing não acessa nomes, CPF, telefone, prontuários, agenda individual, financeiro/);
  assert.match(manualPdfSource, /Marketing não acessa nomes, CPF, telefone, agenda individual, prontuários, financeiro/);
});

test("inventory and load map open safely with incomplete legacy records", () => {
  const materials = normalizeInventoryMaterials([{ id: "mat-legacy", name: "Luva", currentStock: "8" }]);
  const movements = normalizeInventoryMovements([{ id: "mov-legacy", quantity: "2", type: "tipo antigo" }]);
  const requests = normalizeInventoryRequests([{ id: "PED-LEGACY", items: null, status: "status antigo" }]);
  const assets = normalizeLoadMapAssets([{ id: "bem-legacy", patrimony: "VC-10", description: "Maca", acquisitionDate: null, value: "1850" }]);

  assert.equal(materials[0].currentStock, 8);
  assert.equal(materials[0].unit, "unidade");
  assert.equal(materials[0].code, "MAT-0001");
  assert.equal(materials[0].purchasePrice, 0);
  assert.equal(materials[0].salePrice, 0);
  assert.equal(materials[0].sector, "Almoxarifado");
  assert.equal(movements[0].type, "Ajuste");
  assert.equal(movements[0].sector, "Almoxarifado");
  assert.equal(movements[0].totalValue, 0);
  assert.deepEqual(requests[0].items, []);
  assert.equal(requests[0].sector, "Almoxarifado");
  assert.equal(requests[0].status, "Solicitado ao Almoxarifado");
  assert.equal(assets[0].acquisitionDate, "");
  assert.equal(assets[0].value, 1850);
  assert.equal(assets[0].status, "Em uso");
  assert.equal(normalizeLookupValue("Auxiliar de Saúde"), "auxiliar de saude");
  assert.equal(normalizeLookupValue({ legacyClinicRole: "Almoxarifado" }), "");
  assert.equal(normalizeLookupValue(null), "");
  assert.equal(normalizeInventoryClinicFunction("Auxiliar de Saúde"), "Auxiliar de Enfermagem");
  assert.equal(normalizeInventoryClinicFunction("farmacia"), "Farmácia");
  assert.equal(normalizeInventoryClinicFunction("Almoxarifado"), "Almoxarifado");
  assert.equal(normalizeInventorySector("farmacia"), "Farmácia");
  assert.equal(normalizeInventorySector("", "Medicamento"), "Farmácia");
  assert.equal(inventoryRequestedStatus("Almoxarifado"), "Solicitado ao Almoxarifado");

  assert.match(clinicSource, /type MaterialsModuleMode = "Procedures" \| "Stock" \| "LoadMap"/);
  assert.match(clinicSource, /const moduleTabs:/);
  assert.match(clinicSource, /\? \["Pedidos"\]/);
  assert.match(clinicSource, /view === "Procedimentos e Exames" \? "Procedures"/);
  assert.match(clinicSource, /item\.acquisitionDate \? formatDate\(item\.acquisitionDate\) : "Não informada"/);
  assert.match(clinicSource, /materials: rawMaterials/);
  assert.match(clinicSource, /normalizeInventoryMaterials\(rawMaterials\)/);
  assert.match(clinicSource, /<ModuleErrorBoundary resetKey=\{effectiveView\}/);
  assert.match(clinicSource, /normalizeApplicationView\(item\.label\)/);
  assert.match(clinicSource, /const currentViewConfig = views\[effectiveView\] \?\? views\["Painel Vivaclin"\]/);
  assert.match(clinicSource, /<button type="button" className=\{effectiveView === item\.label/);
  assert.match(clientErrorsRoute, /const user = await authenticatedUser\(request\)/);
  assert.match(clientErrorsRoute, /Falha de renderização no sistema Vivaclin/);
  assert.match(authSource, /SELECT name FROM sqlite_master WHERE type = 'table'/);
});

test("pharmacy and warehouse inventories stay separated by item, request and profile", () => {
  const [pharmacyMaterial, warehouseMaterial] = normalizeInventoryMaterials([
    { id: "med-1", name: "Dipirona", category: "Medicamento", sector: "Farmácia" },
    { id: "mat-1", name: "Papel A4", category: "Escritório", sector: "Almoxarifado" },
  ]);
  const [clinicalRequest, warehouseRequest] = normalizeInventoryRequests([
    { id: "CLI-1", requestKind: "Medicação/Procedimento", sector: "Almoxarifado", status: "Solicitado", items: [] },
    { id: "ALM-1", requestKind: "Rotina", sector: "Almoxarifado", status: "Solicitado à Farmácia", items: [] },
  ]);

  assert.equal(pharmacyMaterial.sector, "Farmácia");
  assert.equal(warehouseMaterial.sector, "Almoxarifado");
  assert.equal(clinicalRequest.sector, "Farmácia");
  assert.equal(clinicalRequest.status, "Solicitado à Farmácia");
  assert.equal(warehouseRequest.sector, "Almoxarifado");
  assert.equal(warehouseRequest.status, "Solicitado ao Almoxarifado");
  assert.match(clinicSource, /Separação por setor responsável/);
  assert.match(clinicSource, /item\.sector === "Farmácia"/);
  assert.match(clinicSource, /Um pedido interno não pode misturar itens da Farmácia e do Almoxarifado/);
  assert.match(clinicSource, /todos os itens devem pertencer à/);
  assert.match(clinicSource, /Setor responsável por/);
  assert.match(manualSource, /Farmácia e Almoxarifado permanecem separados/);
  assert.match(manualPdfSource, /Farmácia e Almoxarifado permanecem separados/);
});

test("operational inventory profiles are visible, persistent and documented in every release", () => {
  for (const profile of ["Auxiliar de Enfermagem", "Farmácia", "Almoxarifado"]) {
    assert.match(clinicSource, new RegExp(profile));
    assert.match(manualSource, new RegExp(profile));
    assert.match(manualPdfSource, new RegExp(profile));
  }
  assert.match(clinicSource, /Perfil de acesso \*/);
  assert.match(clinicSource, /accessProfileForUser\(u\)/);
  assert.match(clinicSource, /currentClinicFunction=\{currentClinicFunction\}/);
  assert.match(authSource, /persistedUsersByEmail/);
  assert.match(authSource, /clinicFunction/);
  assert.match(manualSource, /Farmácia e Almoxarifado - Estoque de Materiais/);
  assert.match(manualSource, /Almoxarifado - Mapa de Carga/);
  assert.match(manualSource, /APP_REVISION/);
  assert.match(manualSource, /Atualizado na revisão \{APP_REVISION\}, em 11 de dezembro de 2026/);
  assert.match(manualPdfSource, /revisão 338/i);
  assert.match(manualPdfSource, /11 de dezembro de 2026/i);
});

test("administrators can cancel consultations from the waiting queue and during care", () => {
  assert.equal(canCancelAppointment("Aguardando Atendimento", "Administrador"), true);
  assert.equal(canCancelAppointment("Em atendimento", "Administrador"), true);
  assert.equal(canCancelAppointment("Em atendimento", "Gerente"), false);
  assert.equal(canCancelAppointment("Em atendimento", "Profissional"), false);
  assert.equal(canCancelAppointment("Finalizada", "Administrador"), false);
  assert.equal(canCancelAppointment("Desmarcada pela Clínica", "Administrador"), false);
  assert.match(clinicSource, /isAdministrativeRole\(currentRole\) && canCancelAppointment\(appointment.status, currentRole\)/);
  assert.match(authSource, /!canCancelAppointment\(status, user.role\)/);
  assert.match(authSource, /WHERE id = \? AND status = \? RETURNING id/);
});

test("recorded private prices survive scheduling, check-in and historical status normalization", () => {
  const appointment = { date: "2026-01-01", plan: "Particular", consultationType: "Consulta", status: "Finalizada", price: 90 };
  const price = (detail, changes = {}) => normalizeAppointmentForDisplay({ ...appointment, detail, ...changes }).price;
  for (const specialty of ["GASTROENTEROLOGIA", "Reumatologia", "Geriatria"]) {
    assert.equal(price(specialty + " • Médica Teste"), 90);
  }
  assert.equal(price("Clínico Geral", { date: "2026-10-31", status: "Atendido" }), 90);
  assert.equal(price("Geriatria", { date: "2025-12-31" }), 90);
  assert.equal(price("Geriatria", { date: "2026-11-01" }), 90);
  assert.equal(price("Geriatria", { plan: "Convênio Teste" }), 90);
  assert.equal(price("Geriatria", { consultationType: "Retorno", price: 0 }), 0);
  assert.equal(price("Geriatria", { status: "Faltou" }), 90);
  assert.equal(price("Psicologia"), 90);
  for (const status of ["Agendada", "Confirmada", "Aguardando Atendimento"]) {
    assert.equal(price("Geriatria", { date: "2026-10-31", status }), 90);
    assert.equal(price("Geriatria", { date: "2026-11-30", status }), 90);
    assert.equal(price("Clínico Geral", { date: "2026-10-31", status }), 90);
    assert.equal(price("Geriatria", { date: "2026-11-30", status, consultationType: "Retorno", price: 0 }), 0);
    assert.equal(price("Geriatria", { date: "2026-11-30", status, plan: "Convênio Teste" }), 90);
  }
  assert.equal(price("Geriatria", { date: "2026-10-31", price: undefined }), 180);
  assert.match(authSource, /appointment\.price = stored\.price/);
  assert.match(authSource, /resetPayment && !samePrivatePlan/);
});

test("release numbering advances through major transitions", () => {
  assert.equal(APP_RELEASE, "9.7.0");
  assert.equal(APP_REVISION, 970);
  assert.equal(nextReleaseVersion("9.4"), "9.4.1");
  assert.equal(nextReleaseVersion("9.4.0"), "9.4.1");
  assert.equal(nextReleaseVersion("9.4.9"), "9.5.0");
  assert.equal(nextReleaseVersion("9.9.9"), "10.0.0");
  assert.deepEqual(releaseVersionSequence("9.4.8"), ["9.4.8", "9.4.9", "9.5.0", "9.5.1", "9.5.2", "9.5.3"]);
  assert.throws(() => nextReleaseVersion("9.4.10"), /formato principal\.secundária\.correção/);
});

test("login page does not advertise the public privacy channel", () => {
  assert.doesNotMatch(clinicSource, /auth-privacy-link/);
  assert.doesNotMatch(clinicSource, /Canal de privacidade e direitos LGPD/);
  assert.match(clinicSource, /selectedSetting === "Canal de privacidade"/);
});

test("home page exposes both separated Vivaclin portals", () => {
  assert.match(portalAccessSource, /<b aria-current="page">Portal Vivaclin<\/b>/);
  assert.match(portalAccessSource, /href="\/portal-paciente">Portal do Paciente<\/a>/);
  assert.match(portalAccessSource, /href="\/">Portal Vivaclin<\/a>/);
  assert.match(clinicSource, /<PortalAccessLayout portal="admin"/);
  assert.match(patientPortalSource, /<PortalAccessLayout portal="patient"/);
  assert.match(patientPortalSource, /Portal do Paciente/);
});

test("public booking requests an email and sends confirmation after saving", () => {
  assert.match(bookingFlowSource, /E-mail para confirmação/);
  assert.match(portalAccessSource, /Portal do Paciente/);
  assert.match(portalAccessSource, /Portal Vivaclin/);
  assert.match(portalAccessSource, /href="\/portal-paciente"/);
  assert.match(bookingFlowSource, /emailSent/);
  assert.match(publicBookingRouteSource, /sendSystemEmail/);
  assert.match(publicBookingRouteSource, /Confirmação de consulta Vivaclin/);
  assert.match(publicBookingRouteSource, /writePublicBookingAppointment[\s\S]+sendSystemEmail/);
});

test("public booking records particular or an active health plan in every confirmation channel", () => {
  assert.match(bookingFlowSource, /Tipo de atendimento/);
  assert.match(bookingFlowSource, /catalog\.insurancePlans\.map/);
  assert.match(bookingFlowSource, /attendanceType === "Convênio"/);
  assert.match(publicBookingRouteSource, /catalog\.insurancePlans\.includes\(plan\)/);
  assert.match(publicBookingRouteSource, /<b>Tipo de atendimento:<\/b>/);
  assert.match(publicBookingRouteSource, /<b>Convênio:<\/b>/);
  assert.match(authSource, /attendanceType: input\.attendanceType/);
  assert.match(clinicSource, /ATENDIMENTO \/ CONVÊNIO/);
});

test("public portal supports consultation and return pricing without exposing IPSM amounts", () => {
  assert.match(bookingFlowSource, /Classificação do agendamento/);
  assert.match(bookingFlowSource, /desiredAppointmentIsReturn/);
  assert.match(bookingFlowSource, /Pagamento pelo IPSM/);
  assert.match(publicBookingRouteSource, /RETURN_UNAVAILABLE/);
  assert.match(authSource, /publicReturnReference\(state, input\.name, input\.specialty, input\.professional, input\.date, owns\)/);
  assert.match(publicBookingRouteSource, /price\.patientVisible/);
  assert.match(publicBookingRouteSource, /realizado diretamente pelo IPSM/);
  assert.match(authSource, /consultationType: input\.consultationType/);
  assert.match(authSource, /price: price\.amount/);
});

test("the browser tab uses the Vivaclin brand icon in modern and legacy formats", () => {
  assert.match(layoutSource, /url: "\/favicon\.ico\?v=9\.5\.3"/);
  assert.match(layoutSource, /url: "\/favicon\.svg\?v=9\.5\.3"/);
  assert.match(layoutSource, /url: "\/favicon-32x32\.png\?v=9\.5\.3"/);
  assert.match(layoutSource, /url: "\/favicon-16x16\.png\?v=9\.5\.3"/);
  assert.match(layoutSource, /url: "\/apple-touch-icon\.png\?v=9\.5\.3"/);
  assert.match(layoutSource, /rel: "mask-icon"/);
  assert.match(layoutSource, /manifest: "\/site\.webmanifest\?v=9\.5\.3"/);
  assert.match(layoutSource, /"msapplication-config": "\/browserconfig\.xml\?v=9\.5\.3"/);
  assert.match(faviconSource, /fill="#F4511E"/);
  assert.match(faviconSource, /fill="white"/);
  assert.match(safariPinnedTabSource, /fill="#000000"/);
  assert.match(browserConfigSource, /mstile-150x150\.png/);
  assert.equal(webManifest.theme_color, "#F4511E");
  assert.deepEqual(webManifest.icons.map(icon => icon.sizes), ["192x192", "512x512"]);
  assert.ok(faviconIco.length > 100);
  assert.ok(appleTouchIcon.length > 100);
  assert.equal(APP_RELEASE, "9.7.0");
  assert.equal(packageLock.version, "9.7.0");
});

test("application imports stay compatible with the Vercel TypeScript build", () => {
  for (const source of [roleAccessSource, inventoryManagementSource, careWorkflowSource]) {
    assert.doesNotMatch(source, /from\s+["'][^"']+\.tsx?["']/);
  }
});

test("medication and procedure orders follow record, nursing, pharmacy and reception billing", () => {
  const plans = [
    { name: "Particular", active: true, billingMode: "Pagamento na recepção" },
    { name: "Sindi-Asseio", active: true, billingMode: "Faturamento mensal" },
    { name: "Novo Convênio", active: true, billingMode: "Faturamento mensal" },
  ];
  const request = {
    id: "PROC-2026-123456",
    requestKind: "Medicação/Procedimento",
    status: "Concluído",
    billingStatus: "Pendente até a alta",
    careItems: [
      { id: "a", type: "Procedimento", description: "Curativo", quantity: 1, unitPrice: 80 },
      { id: "b", type: "Medicação", description: "Aplicação", quantity: 2, unitPrice: 25 },
    ],
  };
  assert.equal(careOrderTotal(request.careItems), 130);
  assert.equal(careOrderMayBeClosed(request), true);
  assert.equal(planBillingMode(plans, "Novo Convênio"), "Faturamento mensal");
  assert.equal(planUsesMonthlyBilling(plans, "Sindi-Asseio"), true);
  assert.equal(planUsesMonthlyBilling(plans, "Particular"), false);
  assert.equal(planUsesMonthlyBilling(plans, undefined), false);
  assert.match(careOrderInvoiceNumber(request.id, new Date("2026-08-15T12:00:00Z")), /^NF-20260815-/);

  assert.match(clinicSource, /Procedimentos e Exames/);
  assert.match(clinicSource, /status: "Aguardando Enfermagem"/);
  assert.match(clinicSource, /Solicitar à Farmácia/);
  assert.match(clinicSource, /Registrar utilização/);
  assert.match(clinicSource, /Emitir nota e receber/);
  assert.match(clinicSource, /<PlanInvoicePanel/);
  assert.match(clinicSource, /procedimentos, exames e medicações/);
  assert.match(clinicSource, /Pedido médico externo/);
  assert.match(clinicSource, /billingMode: newPlanBillingMode/);
  assert.match(clinicSource, /Faturamento mensal aplica o mesmo fechamento usado pelo Sindi-Asseio/);
  assert.match(manualSource, /ícone P\/E/);
  assert.match(manualSource, /pedido médico externo/);
});

test("materials management values stock, margin, coverage and replenishment", () => {
  const materials = normalizeInventoryMaterials([{
    id: "mat-1",
    code: "MAT-0001",
    name: "Gaze estéril",
    unit: "pacote",
    currentStock: 4,
    minimumStock: 6,
    purchasePrice: 10,
    salePrice: 16,
    expiryDate: "2026-09-15",
    active: true,
  }]);
  const movements = normalizeInventoryMovements([{
    id: "mov-1",
    materialId: "mat-1",
    type: "Saída",
    quantity: 8,
    unitCost: 10,
    date: "2026-08-10T12:00:00.000Z",
  }]);
  const summary = inventorySummary(materials, "2026-08-15", "2026-11-13");
  assert.equal(summary.costValue, 40);
  assert.equal(summary.saleValue, 64);
  assert.equal(summary.potentialGrossMargin, 24);
  assert.equal(summary.lowStockCount, 1);
  assert.equal(summary.expiringCount, 1);
  assert.equal(summary.missingPriceCount, 0);
  assert.equal(materialGrossMarginPercent(materials[0]), 37.5);
  assert.equal(suggestedReorderQuantity(materials[0]), 8);
  assert.equal(estimatedStockCoverageDays(materials[0], movements, "2026-08-15"), 15);
  assert.equal(inventoryMovementValue(8, 10), 80);
  assert.match(clinicSource, /ESTOQUE A CUSTO/);
  assert.match(clinicSource, /VALOR EM ESTOQUE/);
  assert.match(clinicSource, /PLANO DE REPOSIÇÃO/);
  assert.match(globalsSource, /warehouse-module-cards/);
});

test("stock replenishment reuses the material record and controlled deletion is available", () => {
  const material = normalizeInventoryMaterials([{
    id: "mat-1",
    code: "MAT-0001",
    name: "Gaze estéril",
    sector: "Almoxarifado",
    currentStock: 0,
    minimumStock: 5,
    purchasePrice: 10,
    salePrice: 16,
    active: true,
  }])[0];
  assert.equal(findInventoryMaterialByCode([material], " mat-0001 ")?.id, "mat-1");
  assert.equal(materialWeightedAverageCost(material, 12, 11.5), 11.5);
  const replenished = replenishInventoryMaterial(material, 12, 11.5, {
    batch: "LOTE-02",
    supplier: "Fornecedor novo",
    lastPurchaseDate: "2026-10-26",
  });
  assert.equal(replenished.id, material.id);
  assert.equal(replenished.currentStock, 12);
  assert.equal(replenished.purchasePrice, 11.5);
  assert.equal(replenished.batch, "LOTE-02");
  assert.match(clinicSource, /Cadastrar material ou repor item existente/);
  assert.match(clinicSource, /cadastro original preservado/);
  assert.match(clinicSource, /requestMaterialDeletion/);
  assert.match(clinicSource, /requestAssetDeletion/);
  assert.match(clinicSource, /Sim, excluir registro/);
  assert.match(manualSource, /custo médio ponderado/);
  assert.match(manualPdfSource, /custo médio ponderado/);
});

test("pharmacy free medications keep acquisition cost without patient charge", () => {
  const [freeMedication] = normalizeInventoryMaterials([{
    id: "med-gratis-1",
    code: "MED-0001",
    name: "Medicamento de amostra",
    sector: "Farmácia",
    category: "Medicamento",
    currentStock: 10,
    minimumStock: 2,
    purchasePrice: 7.5,
    salePrice: 20,
    freeMedication: true,
    active: true,
  }]);
  const summary = inventorySummary([freeMedication], "2026-11-09", "2027-02-07");
  assert.equal(freeMedication.freeMedication, true);
  assert.equal(materialSaleValue(freeMedication), 0);
  assert.equal(materialGrossMarginPercent(freeMedication), 0);
  assert.equal(summary.costValue, 75);
  assert.equal(summary.saleValue, 0);
  assert.equal(summary.missingPriceCount, 0);
  assert.match(clinicSource, /Medicamento gratuito/);
  assert.match(clinicSource, /GRATUITO AO PACIENTE/);
  assert.match(clinicSource, /Controles separados do estoque da Farmácia/);
  assert.match(clinicSource, /Estoque padrão/);
  assert.match(clinicSource, /DISPONIBILIDADE GRATUITA/);
  assert.match(manualSource, /Medicamentos gratuitos mantêm custo e saldo/);
  assert.match(manualPdfSource, /Medicamentos gratuitos mantêm custo e saldo/);
});

test("prescription waits for render and prints the professional block left aligned", () => {
  assert.match(clinicSource, /requestAnimationFrame\(\(\) => \{/);
  assert.match(clinicSource, /window\.addEventListener\("afterprint", finishPrinting/);
  assert.doesNotMatch(clinicSource, /window\.setTimeout\(\(\) => window\.print\(\), 100\)/);
  assert.match(globalsSource, /body\.printing-prescription \*\{visibility:hidden!important\}/);
  assert.match(globalsSource, /prescription-professional\{align-items:flex-start!important;text-align:left!important\}/);
});

test("doctor can select the prescription date while audit creation time remains immutable", () => {
  assert.match(clinicSource, /Prescrição médica de \$\{record\.prescriptionDate\} gerada em/);
  assert.match(medicalPrescriptionSource, /prescriptionDate: string/);
  assert.match(medicalPrescriptionPanelSource, /Data da prescrição médica/);
  assert.match(medicalPrescriptionPanelSource, /Data da prescrição:/);
  assert.match(manualSource, /data e a hora reais do registro permanecem preservadas para auditoria/);
});

test("doctor can print a saved prescription without displaying its date", () => {
  assert.match(medicalPrescriptionPanelSource, /Imprimir com data/);
  assert.match(medicalPrescriptionPanelSource, /Imprimir sem data/);
  assert.match(medicalPrescriptionPanelSource, /onPrint\(record, \{ hideDate: true \}\)/);
  assert.match(medicalPrescriptionPanelSource, /!hideDate && <span>Data da prescrição:/);
  assert.match(clinicSource, /prescriptionToPrint\.hideDate/);
  assert.match(manualSource, /não modifica o prontuário nem a auditoria/);
});

test("finance provides a medical production report by day month year or custom period", () => {
  assert.match(clinicSource, /Relatório médico de produção/);
  assert.match(clinicSource, /\["Dia", "Mês", "Ano", "Período"\]/);
  assert.match(clinicSource, /ATENDIMENTOS FINALIZADOS/);
  assert.match(clinicSource, /PRODUÇÃO BRUTA/);
  assert.match(clinicSource, /Exportar CSV/);
  assert.match(clinicSource, /printing-medical-production/);
  assert.match(globalsSource, /body\.printing-medical-production/);
  assert.match(manualSource, /relatório de produção médica por dia, mês, ano e período personalizado/i);
});

test("price adjustments preserve financial history and calculate stock impact", () => {
  assert.equal(priceAdjustmentImpact(10, 8, 9.5), 15);
  const [adjustment] = normalizeInventoryPriceAdjustments([{
    id: "preco-1",
    materialId: "mat-1",
    sector: "Farmácia",
    adjustedAt: "2026-10-26T15:00:00.000Z",
    adjustedBy: "Administrador",
    adjustedByEmail: "admin@vivaclin.test",
    reason: "Reajuste do fornecedor",
    stockAtAdjustment: 10,
    previousPurchasePrice: 8,
    newPurchasePrice: 9.5,
    previousSalePrice: 12,
    newSalePrice: 14,
  }]);
  assert.equal(adjustment.purchaseStockImpact, 15);
  assert.equal(adjustment.saleStockImpact, 20);
  assert.deepEqual(inventoryPriceAdjustmentSummary([adjustment]), {
    count: 1,
    purchaseStockImpact: 15,
    saleStockImpact: 20,
  });
  assert.match(clinicSource, /Ajustar preços/);
  assert.match(clinicSource, /Motivo da alteração/);
  assert.match(clinicSource, /IMPACTO NO CUSTO DO SALDO/);
  assert.match(manualSource, /Histórico de ajustes/);
  assert.match(manualPdfSource, /Histórico de ajustes/);
});

test("exam items are preserved in clinical orders", () => {
  const [request] = normalizeInventoryRequests([{
    id: "EX-1",
    requestKind: "Medicação/Procedimento",
    careItems: [{ id: "exam-1", type: "Exame", description: "Eletrocardiograma", quantity: 1, unitPrice: 90 }],
  }]);
  assert.equal(request.careItems[0].type, "Exame");
  assert.equal(careOrderTotal(request.careItems), 90);
  assert.match(manualSource, /Procedimentos e Exames/);
  assert.match(manualPdfSource, /Procedimentos e Exames/);
});

test("Vercel installation uses the lockfile and matches declared dependencies", async () => {
  assert.equal(vercelConfig.installCommand, "npm ci --include=dev --no-audit --no-fund");
  const manifest = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  assert.deepEqual(manifest.dependencies, packageLock.packages[""].dependencies);
  assert.deepEqual(manifest.devDependencies, packageLock.packages[""].devDependencies);
  assert.equal(packageLock.lockfileVersion, 3);
  assert.equal(packageLock.version, "9.7.0");
  assert.equal(packageLock.packages[""].version, "9.7.0");
});

test("medical records support safe rich text without breaking legacy notes", () => {
  assert.match(medicalRecordHtml('mr-html-v1:<div align="justify" onclick="bad()">Texto</div>'), /<div style="text-align:justify">Texto<\/div>/);
  assert.match(medicalRecordHtml('mr-html-v1:<p style="text-align: justify; color: red">Texto</p>'), /<p style="text-align:justify">Texto<\/p>/);
  const legacy = "Linha antiga\nSem perder o conteúdo <original>";
  assert.equal(medicalRecordPlainText(legacy), legacy);
  assert.match(medicalRecordHtml(legacy), /Linha antiga<br>Sem perder o conteúdo &lt;original&gt;/);

  const formatted = serializeMedicalRecordHtml('<b onclick="alert(1)">Importante</b><u>Sublinhado</u><font face="Georgia" size="4">Fonte</font><script>alert(2)</script>');
  assert.ok(formatted.startsWith(MEDICAL_RECORD_HTML_PREFIX));
  assert.match(formatted, /<b>Importante<\/b>/);
  assert.match(formatted, /<u>Sublinhado<\/u>/);
  assert.match(formatted, /<font face="Georgia" size="4">Fonte<\/font>/);
  assert.doesNotMatch(formatted, /onclick|<script/i);
  assert.equal(medicalRecordPlainText(formatted), "ImportanteSublinhadoFontealert(2)");
  assert.equal(medicalRecordHasContent(formatted), true);
  assert.equal(medicalRecordHasContent(""), false);
  assert.equal(normalizeMedicalRecordValue(legacy), `${MEDICAL_RECORD_HTML_PREFIX}Linha antiga<br>Sem perder o conteúdo &lt;original&gt;`);
  assert.match(clinicSource, /MedicalRecordRichTextEditor/);
  assert.match(clinicSource, /MedicalRecordContent/);
});

test("returns use live eligibility instead of fixed dashboard examples", () => {
  assert.match(clinicSource, /eligibleReturnReferences\(appointmentList, todayQueueDate\)/);
  assert.match(clinicSource, /Somente retornos elegíveis/);
  assert.doesNotMatch(clinicSource, /Maria Oliveira|Paulo Mendes|Sônia Lima/);
});

test("return professional filters use registered names and resolve only unambiguous historical aliases", () => {
  const registered = registeredProfessionalNames([
    { name: "Dra. Juliana Coimbra de Mendonça" },
    { name: "JULIANA COIMBRA DE MENDONÇA" },
    { name: "Dra. Danielle Lima da Costa" },
    { name: "Profissional não informado" },
  ]);
  assert.deepEqual(registered, ["Dra. Danielle Lima da Costa", "Dra. Juliana Coimbra de Mendonça"]);
  assert.equal(registeredProfessionalName("Dra. Danielle Costa", registered), registered[0]);
  assert.equal(registeredProfessionalName("Dra. Juliana Coimbra Mendonça", registered), registered[1]);
  assert.equal(registeredProfessionalName("Dra. Juliana Coimbra", [...registered, "Juliana Coimbra Ferreira"]), undefined);
});

test("history lets the selected patient start a new consultation", () => {
  assert.match(clinicSource, /historySelectedPatientName/);
  assert.match(clinicSource, /Selecionar paciente/);
  assert.match(clinicSource, /openNewConsultationBooking\(selectedHistoryAppointment\.patient/);
});

test("provisional password opens mandatory password change without email code", () => {
  assert.match(authSource, /return createSessionForUser\(request, user\)/);
  assert.doesNotMatch(authSource, /requestFirstAccessCode|verifyFirstAccessCode/);
  assert.doesNotMatch(loginRoute, /requiresVerification|verificationId/);
  assert.match(clinicSource, /<PasswordChangeScreen/);
});

test("login normalizes the reported Gmail address and preserves the provisional password", () => {
  assert.equal(normalizeAuthUsername(" DanielleLimaDCosta@gmail "), "daniellelimadcosta@gmail.com");
  assert.equal(normalizeAuthUsername("daniellelimadcosta@gmail.com"), "daniellelimadcosta@gmail.com");
  assert.deepEqual(passwordCandidates(" A1-b2_C3 ", false), [" A1-b2_C3 "]);
  assert.deepEqual(passwordCandidates(" A1-b2_C3 ", true), [" A1-b2_C3 ", "A1-b2_C3"]);
  assert.match(authSource, /passwordCandidates\(password, Boolean\(user\.must_change_password\)\)/);
});

test("password reset is confirmed in the database before the credential is delivered", () => {
  assert.match(authSource, /const updatedTarget = await userByUsername\(target\.username\)/);
  assert.match(authSource, /RESET_NOT_APPLIED/);
  assert.match(authSource, /login: updatedTarget\.username/);
  assert.match(usersAccessRoute, /O banco não confirmou a nova senha/);
  assert.match(clinicSource, /Nova senha confirmada pelo banco/);
});

test("forgotten passwords are reset only by an administrator", async () => {
  assert.match(clinicSource, /Solicite ao Administrador/);
  assert.doesNotMatch(clinicSource, /PasswordRecovery|Esqueci minha senha/);
  assert.match(authSource, /!isAdministrativeRole\(actor\.role\)/);
  assert.match(clinicSource, /Resetar senha/);
  await assert.rejects(
    readFile(new URL("../app/api/auth/request-recovery/route.ts", import.meta.url), "utf8"),
    { code: "ENOENT" },
  );
});

test("user access uses an administrator-delivered provisional password without email", () => {
  const createUserBlock = authSource.slice(authSource.indexOf("export async function createUserAccount"), authSource.indexOf("export async function resetUserPassword"));
  const resetPasswordBlock = authSource.slice(authSource.indexOf("export async function resetUserPassword"), authSource.indexOf("export async function editUserAccount"));
  assert.match(clinicSource, /const \[userSaving, setUserSaving\] = useState\(false\)/);
  assert.match(clinicSource, /const userSaveInFlight = useRef\(false\)/);
  assert.match(clinicSource, /if \(userSaveInFlight\.current\) return/);
  assert.match(clinicSource, /userSaveInFlight\.current = true/);
  assert.match(clinicSource, /disabled=\{userSaving\}/);
  assert.match(clinicSource, /Sua sessão de acesso expirou/);
  assert.match(authSource, /if \(await userByUsername\(email\)\) return \{ updated: false, error: "EMAIL_IN_USE" \}/);
  assert.match(createUserBlock, /return \{ updated: true, provisionalPassword \}/);
  assert.match(resetPasswordBlock, /return \{ updated: true, provisionalPassword, login: updatedTarget\.username \}/);
  assert.doesNotMatch(createUserBlock, /sendSystemEmail|emailSent/);
  assert.doesNotMatch(resetPasswordBlock, /sendSystemEmail|emailSent/);
  assert.doesNotMatch(clinicSource, /senha provisória foram enviados por e-mail|Senha redefinida e enviada por e-mail/);
  assert.match(clinicSource, /Copie a senha provisória e entregue-a com segurança/);
  assert.match(manualSource, /não envia a senha por e-mail/);
  assert.match(usersAccessRoute, /Protocolo: \$\{requestId\}/);
  assert.match(usersAccessRoute, /SUPABASE_PERMISSION_DENIED/);
  assert.match(usersAccessRoute, /SUPABASE_ROLE_CONSTRAINT/);
  assert.match(usersAccessRoute, /DB-08/);
  assert.match(usersAccessRoute, /MIGRACAO_GRANTS_SERVICE_ROLE_V32\.sql/);
  assert.match(supabaseSource, /detail\.includes\("23514"\)[\s\S]*auth_users_role_check/);
});

test("server synchronization status stays hidden from the header", () => {
  assert.doesNotMatch(clinicSource, /data-sync|Dados salvos no servidor|Dados sincronizados com o servidor/);
});

test("duplicate consultations are consolidated using the newest database record", () => {
  const base = {
    date: "2026-05-20",
    time: "17:00",
    patient: "Raquel Leandro Soares Nunes",
    detail: "Clínico Geral • Dra. Danielle Lima da Costa",
  };
  const result = deduplicateAppointments([
    { ...base, id: 17, modality: "Consulta on-line" },
    { ...base, id: 28, modality: "Presencial" },
    { ...base, id: 29, time: "17:30", modality: "Presencial" },
  ]);
  assert.equal(result.length, 2);
  assert.equal(result[0].id, 28);
  assert.equal(result[0].modality, "Presencial");
});

test("a finalized duplicate always wins over a newer stale workflow record", () => {
  const base = { date: "2026-11-05", time: "10:00", patient: "Paciente Finalizado", detail: "Clínico Geral • Dra. Danielle" };
  const result = deduplicateAppointments([
    { ...base, id: 10, status: "Finalizada", tone: "green" },
    { ...base, id: 99, status: "Aguardando Chegar", tone: "amber" },
  ]);
  assert.equal(result.length, 1);
  assert.equal(result[0].id, 99);
  assert.equal(result[0].status, "Finalizada");
  assert.equal(normalizeAppointmentForDisplay(result[0]).tone, "green");
  assert.match(clinicSource, /normalizeAppointmentWorkflowStatus\(a\.status\) === "Agendada"/);
  assert.match(clinicSource, /normalizeAppointmentWorkflowStatus\(a\.status\) === "Aguardando Chegar"/);
});

test("specialty filters ignore differences in accents, case and spacing", () => {
  const result = uniqueNormalizedValues([
    "Clínico Geral",
    " clinico   geral ",
    "REUMATOLOGIA",
    "Reumatologia",
  ]);
  assert.equal(result.length, 2);
  assert.ok(result.includes("Clínico Geral"));
  assert.ok(result.includes("REUMATOLOGIA"));
});

test("legacy appointments remain available when recent display fields are missing", () => {
  const appointment = normalizeAppointmentForDisplay({
    date: "2026-10-30",
    time: "09:00:00",
    patient: "Paciente Antigo",
    detail: "Clínico Geral • Dra. Danielle",
    status: "Finalizada",
  });
  assert.equal(appointment.plan, "Particular");
  assert.equal(appointment.consultationType, "Consulta");
  assert.equal(appointment.modality, "Presencial");
  assert.equal(appointment.price, 0);
  assert.equal(appointment.paid, false);
  assert.equal(appointment.time, "09:00");
  assert.deepEqual(uniqueNormalizedValues([undefined, null, " Particular "]), ["Particular"]);
});

test("scheduled consultations can be edited, canceled or deleted before medical care", () => {
  assert.match(clinicSource, /appointmentManagementActions/);
  assert.match(clinicSource, />Editar<\/button>/);
  assert.match(clinicSource, />Cancelar<\/button>/);
  assert.match(clinicSource, />Excluir<\/button>/);
  assert.match(clinicSource, /Desmarcada pelo Paciente/);
  assert.match(appointmentManagementRoute, /deleteScheduledAppointment/);
  assert.match(clinicSource, /scheduledConsultationSearch/);
  assert.match(clinicSource, /Buscar paciente por nome, CPF ou telefone/);
  assert.match(clinicSource, /appointmentMatchesPatientSearch\(appointment, scheduledConsultationSearch\)/);
  assert.match(clinicSource, /<AppointmentTable items=\{scheduledConsultations\} actions=\{appointmentManagementActions\} showDate \/>/);
  assert.match(clinicSource, /date: appointment\.date/);
  assert.match(clinicSource, /detail: appointment\.detail/);
  assert.match(authSource, /const persistedMatches = persistedAppointments\.filter\(matchesTarget\)/);
  assert.match(authSource, /statePayload\.appointments = persistedAppointments\.filter/);
  assert.match(clinicSource, /appointmentPendingDeletion/);
  assert.match(clinicSource, /Sim, excluir consulta/);
  assert.doesNotMatch(clinicSource, /window\.confirm\(`Excluir definitivamente/);
  assert.match(authSource, /UPDATE consultas SET status = \?, updated_at = \? WHERE id = \?/);
  assert.match(authSource, /savePatientSnapshot\(db, JSON.stringify\(statePayload\), stateRow\?\.updated_at \?\? null, user.id\)/);
  assert.match(authSource, /startsWith\("exclu"\)/);
});

test("check-in and daily agenda record absences without offering deletion", () => {
  assert.match(clinicSource, /const markAppointmentNoShow = async/);
  assert.match(clinicSource, /status: "Faltou",[\s\S]*tone: "gray"/);
  const checkInActions = clinicSource.slice(clinicSource.indexOf("const workflowActions"), clinicSource.indexOf("const workflowToday"));
  assert.match(checkInActions, /view === "Check-in"[\s\S]*setCheckInReceiptKey[\s\S]*Registrar recebimento[\s\S]*Marcar falta/);
  assert.match(clinicSource, /agendaAppointmentActions/);
  assert.match(clinicSource, /agenda-slot-actions">\{agendaAppointmentActions\(row\.appointment\)\}/);
  assert.match(clinicSource, /<AppointmentTable items=\{agendaAppointments\} actions=\{agendaAppointmentActions\} showDate \/>/);
  assert.match(clinicSource, /appointment\.status === "Aguardando Atendimento"[\s\S]*markAppointmentNoShow\(appointment\)/);
  assert.doesNotMatch(checkInActions, /\{deleteButton\}/);
  assert.doesNotMatch(clinicSource, /agenda-slot-actions">\{appointmentManagementActions\(row\.appointment\)\}/);
});

test("absences and cancellations release the schedule while preserving their records", () => {
  assert.equal(appointmentBlocksSchedule("Agendada"), true);
  assert.equal(appointmentBlocksSchedule("Aguardando Chegar"), true);
  assert.equal(appointmentBlocksSchedule("Aguardando Atendimento"), true);
  assert.equal(appointmentBlocksSchedule("Faltou"), false);
  assert.equal(appointmentBlocksSchedule("Desmarcada pelo Paciente"), false);
  assert.equal(appointmentBlocksSchedule("Desmarcada pela Clínica"), false);
  assert.match(clinicSource, /professionalAppointmentAtTime[\s\S]*!appointmentBlocksSchedule\(item\.status\)/);
  assert.match(clinicSource, /const patientConflict[\s\S]*appointmentBlocksSchedule\(item\.status\)/);
  assert.match(clinicSource, /const professionalConflict[\s\S]*appointmentBlocksSchedule\(item\.status\)/);
  assert.match(clinicSource, /const dailyAppointments[\s\S]*appointmentBlocksSchedule\(item\.status\)/);
});

test("presence confirmation offers descheduling or rescheduling instead of deletion", () => {
  assert.match(clinicSource, /view === "Confirmar Presença"[\s\S]*Desmarcar consulta[\s\S]*Remarcar/);
  assert.match(clinicSource, /const beginAppointmentReschedule/);
  assert.match(clinicSource, /Quem solicitou a desmarcação\?/);
  assert.match(clinicSource, /A pedido do paciente/);
  assert.match(clinicSource, /A pedido da clínica/);
  assert.doesNotMatch(clinicSource, /view === "Confirmar Presença"[\s\S]*appointment-delete[\s\S]*Excluir/);
});

test("check-in is confirmed in the database before the patient enters the care queue", () => {
  assert.match(clinicSource, /await persistClinicState\(\{ appointments: nextAppointments \}\);[\s\S]*setAppointmentList\(nextAppointments\)/);
  assert.match(clinicSource, /status: "Aguardando Atendimento"/);
  assert.match(clinicSource, /Paciente enviado para a Fila de Atendimento/);
  assert.match(clinicSource, /setCheckins\(current => \(\{ \.\.\.current/);
});

test("presence confirmation and check-in keep each waiting stage distinct", () => {
  assert.equal(normalizeAppointmentWorkflowStatus("Consulta confirmada"), "Aguardando Chegar");
  assert.equal(normalizeAppointmentWorkflowStatus("Aguardando Chegar"), "Aguardando Chegar");
  assert.equal(normalizeAppointmentWorkflowStatus("Check-in realizado"), "Aguardando Atendimento");
  assert.equal(appointmentStatusTone("Aguardando Chegar"), "amber");
  assert.match(clinicSource, /const confirmPresenceAppointment = async/);
  assert.match(clinicSource, /status: "Aguardando Chegar"/);
  assert.match(clinicSource, /filtered\.filter\(a => normalizeAppointmentWorkflowStatus\(a\.status\) === "Aguardando Chegar"\)/);
});

test("the queue only labels medically finalized consultations as attended", () => {
  assert.equal(appointmentQueueStatusLabel("Agendada"), "Agendada");
  assert.equal(appointmentQueueStatusLabel("Aguardando Chegar"), "Aguardando Chegar");
  assert.equal(appointmentQueueStatusLabel("Aguardando Atendimento"), "Aguardando Atendimento");
  assert.equal(appointmentQueueStatusLabel("Em atendimento"), "Em atendimento");
  assert.equal(appointmentQueueStatusLabel("Finalizada"), "Atendido");
  assert.match(clinicSource, /appointment\.status === "Finalizada"[\s\S]*<button>✓ Atendido<\/button>/);
  assert.match(clinicSource, /<button disabled>◷ \{visibleStatus\}<\/button>/);
});

test("cancellations identify whether the clinic or the patient requested them", () => {
  assert.equal(isAppointmentCanceled("Desmarcada pelo Paciente"), true);
  assert.equal(isAppointmentCanceled("Desmarcada pela Clínica"), true);
  assert.equal(isAppointmentCanceled("Cancelada pelo usuário"), true);
  assert.equal(isAppointmentCanceled("Agendada"), false);
  assert.equal(normalizeAppointmentCancellationStatus("Desmarcado pelo Paciente"), "Desmarcada pelo Paciente");
  assert.match(clinicSource, /"Desmarcada pelo Paciente" : "Desmarcada pela Clínica"/);
  assert.match(clinicSource, /Quem solicitou a desmarcação\?/);
  assert.match(clinicSource, /confirmAppointmentCancellation\("Paciente"\)/);
  assert.match(clinicSource, /confirmAppointmentCancellation\("Clínica"\)/);
  assert.match(clinicSource, /isAppointmentCanceled\(appointment\.status\)/);
});

test("reschedules preserve origin, previous schedule and the responsible attendant", () => {
  const previous = { id: 42, patient: "Ana Maria", date: "2026-08-10", time: "08:00", detail: "Geriatria • Dra. Juliana" };
  const next = { date: "2026-08-11", time: "09:30", detail: "Geriatria • Dra. Juliana" };
  assert.equal(appointmentWasRescheduled(previous, next), true);
  const change = createAppointmentScheduleChange(
    "Remarcação",
    "Paciente",
    previous,
    next,
    "Recepção Vivaclin",
    new Date("2026-08-10T15:00:00.000Z"),
  );
  assert.equal(change.previousDate, "2026-08-10");
  assert.equal(change.appointmentId, 42);
  assert.equal(change.patient, "Ana Maria");
  assert.equal(change.nextTime, "09:30");
  assert.equal(change.recordedBy, "Recepção Vivaclin");
  assert.deepEqual(scheduleChangeStatistics([{ scheduleChanges: [change] }]), {
    cancellationsByClinic: 0,
    cancellationsByPatient: 0,
    reschedulesByClinic: 0,
    reschedulesByPatient: 1,
  });
  assert.match(clinicSource, /Quem solicitou a remarcação\?/);
  assert.match(clinicSource, /scheduleChanges: \[\.\.\.\(editingAppointment\?\.scheduleChanges \|\| \[\]\), scheduleChange\]/);
  assert.match(clinicSource, /appointmentScheduleChanges: nextScheduleChanges/);
  assert.match(clinicSource, /scheduleChangeStatistics\(\[\{ scheduleChanges: appointmentScheduleChanges \}\]\)/);
});

test("consultations in care or finalized remain protected", () => {
  assert.equal(isAppointmentCareLocked("Agendada"), false);
  assert.equal(isAppointmentCareLocked("Consulta confirmada"), false);
  assert.equal(isAppointmentCareLocked("Aguardando Chegar"), false);
  assert.equal(isAppointmentCareLocked("Em atendimento"), true);
  assert.equal(isAppointmentCareLocked("Finalizada"), true);
  assert.equal(isAppointmentCareLocked("Atendido"), true);
  assert.match(authSource, /isAppointmentCareLocked\(currentStatusValue\)/);
  assert.match(appointmentManagementRoute, /result\.error === "LOCKED"/);
});

test("booking time selector shows unavailable periods without allowing selection", () => {
  assert.match(clinicSource, /const bookingCandidateTimes = Array\.from\(new Set\(\[\s*\.\.\.consultationStartTimes\(aestheticService \? consultationIntervals\[booking\.specialty\] : bookingSchedule\),\s*\.\.\.sequentialStartTimes, \.\.\.\(originalTime \? \[originalTime\] : \[\]\)/);
  assert.match(clinicSource, /const sequentialStartTimes = new Set/);
  assert.match(clinicSource, /minutesFromTime\(item\.time\) \+ appointmentDuration\(item\)/);
  assert.match(clinicSource, /disabled=\{!option\.available\}/);
  assert.match(clinicSource, /Não atende/);
  assert.doesNotMatch(clinicSource, /consultationBookingTimelineTimes\(bookingSchedule\)/);
  assert.match(clinicSource, /Indisponível: consulta agendada/);
  assert.match(clinicSource, /disabled=\{appointmentSaving \|\| scheduleChangeBusy \|\| agendaSpecialtyPending \|\| \(aesthetics && !historicAesthetic && \(!aestheticService \|\| !Number\.isFinite\(bookingPricing\.amount\)\)\) \|\| !booking\.professional \|\| !booking\.time \|\| !availableConsultationTimeOptions\.includes\(booking\.time\) \|\| \(!bookingPlans\.length && !originalBooking\?\.plan && !dedicatedReturn\) \|\| \(booking\.isReturn && !effectiveReturn\)\}/);
});

test("consultations and returns use their configured durations without overlap", () => {
  assert.match(clinicSource, /item\.consultationType === "Retorno"/);
  assert.match(clinicSource, /schedule\?\.returnIntervalMinutes \|\| 20/);
  assert.match(clinicSource, /const selectedDuration = bookingSchedule\.intervalMinutes/);
  assert.match(clinicSource, /const bookingSchedule = .*intervalMinutes: \(aestheticService \? aestheticService\.minutes : undefined\) \?\? \(booking\.isReturn/);
  assert.match(clinicSource, /consultationIntervals\[booking\.specialty\]\.returnIntervalMinutes/);
  assert.match(clinicSource, /const existingDuration = appointmentDuration\(item\)/);
  assert.match(clinicSource, /const duration = appointmentDuration\(row\.appointment\)/);
  assert.match(clinicSource, /minutesFromTime\(appointment\.time\) \+ appointmentDuration\(appointment\)/);
  assert.match(clinicSource, /Não comporta a duração do atendimento/);
});

test("configured consultation hours support free durations and 20-minute returns", () => {
  const schedule = { startTime: "08:00", endTime: "12:00", intervalMinutes: 30, returnIntervalMinutes: 20 };
  assert.deepEqual(consultationStartTimes(schedule), ["08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30"]);
  assert.equal(consultationSlotKind({ ...schedule, intervalMinutes: 60 }, "08:30"), "interval");
  assert.equal(consultationSlotKind(schedule, "12:00"), "not-working");
  assert.deepEqual(consultationStartTimes({ ...schedule, intervalMinutes: 40 }), ["08:00", "08:40", "09:20", "10:00", "10:40", "11:20"]);
  assert.deepEqual(consultationStartTimes({ ...schedule, intervalMinutes: schedule.returnIntervalMinutes }), ["08:00", "08:20", "08:40", "09:00", "09:20", "09:40", "10:00", "10:20", "10:40", "11:00", "11:20", "11:40"]);
  const defaults = { "Clínico Geral": { startTime: "08:00", endTime: "19:00", intervalMinutes: 30, returnIntervalMinutes: 20 } };
  assert.deepEqual(normalizeConsultationSchedules(defaults, { "Clínico Geral": 60 }), {
    "Clínico Geral": { startTime: "08:00", endTime: "19:00", intervalMinutes: 60, returnIntervalMinutes: 20 },
  });
  assert.match(clinicSource, /type="time" step="300"/);
  assert.match(clinicSource, /Duração livre para consulta e retorno/);
  assert.match(clinicSource, /configuredAgendaTimes = agendaSpecialties\.flatMap\(specialty => consultationStartTimes/);
  assert.doesNotMatch(clinicSource, /const dailySlotTimes = Array\.from\(\{ length: 20 \}/);
});

test("configured plans, prices and professional transfers feed new consultations", () => {
  assert.match(clinicSource, /const configuredPlans = configItems\["Convênios"\]/);
  assert.match(clinicSource, /const activePlans = configuredPlans\.filter/);
  assert.match(clinicSource, /activePlans\.map\(plan => <option key=\{plan\}>/);
  assert.match(clinicSource, /consultationPriceQuote\(pricingRules, specialty, plan, consultationType, date, professional, patientCreatedAt\)/);
  assert.doesNotMatch(clinicSource, /plan === "Particular" \|\| !rule\.privateAdjustment/);
  assert.doesNotMatch(clinicSource, /applyScheduledPrivatePrices/);
  assert.match(clinicSource, /Consultas a partir de/);
  assert.match(clinicSource, /Cadastro original a partir de/);
  assert.match(clinicSource, /const bookingPricing = aestheticService \? \{\s*amount: historicAesthetic\?\.aestheticService \? historicAesthetic\.price : aestheticServicePrice\([^\n]+\),\s*label: aestheticService\.name,\s*\} : consultationPricing\(booking\.specialty, selectedBookingPlan, effectiveReturn, booking\.consultationType, booking\.date, booking\.professional, selectedDiscountPatient\?\.createdAt\)/);
  assert.match(clinicSource, /REPASSE PROFISSIONAL PREVISTO/);
  assert.match(clinicSource, /transferAmount: bookingTransfer\.amount/);
  assert.match(clinicSource, /pricingRules, transferRules/);
});

test("medical-record access recognizes the linked doctor despite name variations", () => {
  const doctor = {
    name: "Dra. Danielle Costa",
    email: "daniellelimadcosta@gmail.com",
    active: true,
    isDoctor: true,
    council: "CRM/MG",
  };
  assert.equal(professionalMatchesIdentity(doctor, {
    name: "Danielle Lima da Costa",
    email: "daniellelimadcosta@gmail.com",
  }), true);
  assert.equal(professionalNameMatches("Dra. Danielle Costa", "Danielle Lima da Costa"), true);
  assert.equal(isMedicalProfessional(doctor), true);
  assert.equal(isMedicalProfessional({ ...doctor, isDoctor: false, council: "CRP/MG" }), false);
  assert.equal(isMedicalProfessional({ ...doctor, isDoctor: false, council: "CRM/MG" }), false);
  assert.equal(medicalRecordAccessScope(doctor), "all");
  assert.match(clinicSource, /currentMedicalRecordScope = medicalRecordAccessScopeForRole\(currentProfessional, currentRole\)/);
  assert.match(clinicSource, /currentUserEmail=\{authenticatedUser\.username\}/);
});

test("a doctor needs a registered CRM number before writing any evolution", () => {
  const doctor = { name: "Dra. Danielle Costa", active: true, isDoctor: true, council: "CRM/MG" };
  assert.equal(professionalHasRegisteredCrm({ ...doctor, registration: "12345" }), true);
  assert.equal(professionalHasRegisteredCrm({ ...doctor, registration: "CRM 12345" }), true);
  assert.equal(professionalHasRegisteredCrm({ ...doctor, registration: "" }), false);
  assert.equal(professionalHasRegisteredCrm({ ...doctor, registration: "não informado" }), false);
  assert.equal(professionalHasRegisteredCrm({ ...doctor, isDoctor: false, registration: "12345" }), false);
  assert.match(clinicSource, /const requireRegisteredCrmForEvolution = \(\) =>/);
  assert.equal(clinicSource.match(/if \(!requireRegisteredCrmForEvolution\(\)\) return;/g)?.length, 4);
  assert.match(clinicSource, /Número do CRM \*/);
  assert.match(clinicSource, /CRM obrigatório para evoluir/);
  assert.match(clinicSource, /professionalForm\.isDoctor && !professionalHasRegisteredCrm\(professionalForm\)/);
  assert.match(manualSource, /número do CRM é obrigatório no cadastro profissional/);
  assert.match(manualPdfSource, /número do CRM é obrigatório no cadastro profissional/);
});

test("doctors and psychologists see every record while estheticians see only their own patients", () => {
  const psychologist = {
    name: "Dra. Camila Rocha",
    email: "camila@vivaclinsaude.com.br",
    active: true,
    council: "CRP/MG",
    specialty: "Psicologia",
  };
  const esthetician = {
    name: "Ana Estética",
    email: "ana@vivaclinsaude.com.br",
    active: true,
    isDoctor: false,
    clinicRole: "Esteticista",
    specialty: "Esteticista",
  };
  const nonMedicalProfessional = {
    name: "Carla Recepção",
    email: "carla@vivaclinsaude.com.br",
    active: true,
    isDoctor: false,
    clinicRole: "Recepcionista",
    serviceProvided: "Apoio à psicologia e estética",
    specialty: "Nutrição",
  };
  assert.equal(isPsychologistProfessional(psychologist), true);
  assert.equal(isEstheticianProfessional(esthetician), true);
  assert.equal(medicalRecordAccessScope(psychologist), "all");
  assert.equal(medicalRecordAccessScope(esthetician), "assigned");
  assert.equal(medicalRecordAccessScope(nonMedicalProfessional), "none");
  assert.equal(medicalRecordAccessScopeForRole(esthetician, "Profissional"), "assigned");
  assert.equal(medicalRecordAccessScopeForRole(esthetician, "Administrador"), "none");
  assert.equal(medicalRecordAccessScopeForRole(psychologist, "Administrador"), "all");
  assert.equal(medicalRecordAccessScopeForRole(psychologist, "Usuário"), "none");
  assert.equal(professionalCanAccessMedicalRecord(psychologist, "Dra. Danielle Costa"), true);
  assert.equal(professionalCanAccessMedicalRecord(esthetician, "Ana Estética"), true);
  assert.equal(professionalCanAccessMedicalRecord(esthetician, "Dra. Danielle Costa"), false);
  assert.equal(professionalCanAccessMedicalRecord(esthetician, "Ana Estética", "Administrador"), false);
  assert.equal(professionalCanAccessMedicalRecord(esthetician, "Ana Estética", "Profissional"), true);

  assert.match(authSource, /restrictClinicalRecordState\(savedPayload/);
  assert.match(authSource, /clinicalRecordWriteIsAuthorized\(currentPayload, incomingPayload/);
  assert.match(clinicalAccessSource, /savedMedicalNotes: filterClinicalEntries\(state\.savedMedicalNotes, ownedBaseNoteKeys\)/);
  assert.match(clinicalAccessSource, /medicalEvolutions: filterOwnedEvolutionEntries\(state\.medicalEvolutions, allowedKeys, professional\)/);
  assert.match(clinicalAccessSource, /medicalPrescriptions: \{\}/);
  assert.match(clinicalAccessSource, /clinicalEntryBelongsTo\(audit, professional\)/);
  assert.match(clinicalAccessSource, /ownedBaseNoteKeys\.has\(key\)/);
  assert.match(clinicalAccessSource, /evolutions\.every\(evolution => clinicalEntryBelongsTo\(evolution, professional\)\)/);
  assert.match(clinicalAccessSource, /scope === "none" \|\| \(!professional && user\.role !== "Master"\)\) return false/);
  assert.doesNotMatch(clinicalAccessSource, /from "\.\/[^\"]+\.ts"/);
  assert.match(clinicSource, /const selectedAppointment = accessibleRecordAppointments\.find/);
  assert.match(clinicSource, /const patientHistory = accessibleRecordAppointments/);
  assert.match(clinicSource, /professionalCanAccessMedicalRecord\(activeProfessional, assignedProfessional, currentRole\)/);
  assert.match(roleAccessSource, /view === "Pacientes" && medicalRecordScope === "assigned"/);
  assert.match(roleAccessSource, /view === "Prontuários"\) return role !== "Usuário"/);
  assert.match(clinicSource, /registeredByProfessional: existingPatient\?\.registeredByProfessional \|\| estheticianOwner/);
  assert.match(clinicSource, /Abrir prontuário/);
});

test("dedicated return keeps the reference through navigation and saves without a payment balance", () => {
  assert.match(clinicSource, /setNavigation\(\{ view: "Consultas", selectedMedicalAppointmentKey: null, returnBookingReference: reference \}\)/);
  assert.match(clinicSource, /returnIsAvailable\(appointmentList, item, booking.date, editingAppointmentKey\)/);
  assert.match(clinicSource, /min=\{selectedReturnWindow\?\.firstDate\}/);
  assert.match(clinicSource, /if \(lateReturnReference && !justification && canApprovePortalReturn\(currentRole\)\) \{\s*setLateReturnConfirmation/);
  assert.match(clinicSource, /Sim, confirmar retorno/);
  assert.match(authSource, /throw new Error\("LATE_RETURN_CONFIRMATION_REQUIRED"\)/);
  assert.match(clinicSource, /paymentMethod: externalBooking \|\| effectiveReturn \? undefined/);
  assert.match(clinicSource, /paid: effectiveReturn, status: "Agendada"/);
});

test("late returns require staff confirmation or a recorded doctor authorization", async () => {
  const patientAppointments = await readFile(new URL("../app/patient-appointment-management.ts", import.meta.url), "utf8");
  assert.match(clinicSource, /const lateReturnReference = !aesthetics && booking\.isReturn && booking\.date/);
  assert.match(authSource, /!roleCanScheduleAppointments\(\{ role: user\.role[\s\S]*?throw new Error\("LATE_RETURN_CONFIRMATION_REQUIRED"\)/);
  assert.doesNotMatch(authSource, /PORTAL_RETURN_OUTSIDE_WINDOW/);
  assert.match(patientAppointments, /if \(!origin \|\| \(!isInReturnWindow\(origin\.date, date\) && !authorized\)\) \{\s*return \{ status: 409/);
});

test("editing from the agenda initializes the consultation form with the selected record", () => {
  assert.match(clinicSource, /setNavigation\(\{ view: "Consultas", selectedMedicalAppointmentKey: null, appointmentToEdit: appointment \}\)/);
  assert.match(clinicSource, /if \(view !== "Consultas"\) \{\s+openAppointmentEditor\(appointment\)/);
  assert.match(clinicSource, /if \(appointmentToEdit\) return bookingFromAppointment\(appointmentToEdit\);[\s\S]*?if \(!returnBookingReference\) \{\s*const draft = newBooking\(\)/);
  assert.match(clinicSource, /appointmentToEdit \? appointmentKey\(appointmentToEdit\) : null/);
});

test("changing modules discards the previous medical-record screen", () => {
  assert.match(clinicSource, /<Module key=\{effectiveView\} view=\{effectiveView\}/);
  assert.match(clinicSource, /setView = \(nextView: View, appointmentKey: string \| null = null\) =>/);
  assert.match(clinicSource, /setNavigation\(\{ view: nextView, selectedMedicalAppointmentKey: appointmentKey \}\)/);
  assert.match(clinicSource, /<Module key=\{effectiveView\}[^>]+selectedMedicalAppointmentKey=\{selectedMedicalAppointmentKey\}/);
  assert.match(clinicSource, /const openMedicalRecords =[\s\S]*?setView\("Prontuários", appointmentKey\(appointment\)\)/);
  assert.match(clinicSource, /onClick=\{\(\) => openMedicalRecords\(appointment\)\}/);
  assert.match(clinicSource, /Prontuário exclusivo do paciente selecionado/);
  assert.match(clinicSource, /medico\.administrador\.preview@vivaclinsaude\.com\.br/);
  assert.match(clinicSource, /currentRole === "Profissional" \|\| isPreviewMedicalAdministrator/);
  assert.match(manualSource, /cada módulo é aberto em uma tela isolada/);
  assert.match(clinicSource, /<small>PACIENTE<\/small><h2>\{selectedPatient\.name\}<\/h2>/);
  assert.match(clinicSource, /key=\{`medical-record-\$\{key\}`\}/);
  assert.match(clinicSource, /key="medical-record-list"/);
  assert.doesNotMatch(clinicSource, /<small>PERFIL<\/small><h2>\{selectedPatient\.name\}<\/h2>/);
});

test("medical prescription can be created by a doctor in any status without changing previous records", () => {
  assert.match(clinicSource, /toggleRecordTool\("Prescrição médica"\)\}>Rx<\/button>/);
  assert.match(clinicSource, /const canCreatePrescription = Boolean\(/);
  assert.doesNotMatch(clinicSource, /canCreatePrescription[\s\S]{0,400}activeDoctorOwnsAppointmentEvolution/);
  assert.doesNotMatch(clinicSource, /canCreatePrescription[\s\S]{0,400}mayEditCurrentMedicalEvolution/);
  assert.match(clinicSource, /persistClinicState\(\{ medicalPrescriptions: nextMedicalPrescriptions, medicalAudits: nextMedicalAudits \}\)/);
  assert.match(clinicSource, /PrintableMedicalPrescription/);
  assert.match(clinicalAccessSource, /professionalHasRegisteredCrm\(professional\)/);
  assert.match(clinicalAccessSource, /prescriptionWriteKeys/);
  assert.match(clinicalAccessSource, /previous\.every/);
  assert.match(manualSource, /ícone Rx da barra de ferramentas/);
  assert.match(manualPdfSource, /ícone Rx da barra de ferramentas/);
  assert.match(clinicSource, /aria-label="Abrir prescrição médica"/);
  assert.doesNotMatch(clinicSource, /prescription-entry-bar/);
  assert.doesNotMatch(clinicSource, /TESTE-\$\{String\(professional\.id\)\.padStart\(4, "0"\)\}/);
  assert.match(medicalPrescriptionPanelSource, /Adicionar outro medicamento à mesma prescrição/);
  assert.match(medicalPrescriptionPanelSource, /Todos serão gravados e impressos no mesmo documento/);
  assert.match(medicalPrescriptionPanelSource, /Selecione pelo menos duas prescrições para reuni-las/);
  assert.match(medicalPrescriptionPanelSource, /Reunir em nova receita/);
  assert.match(medicalPrescriptionPanelSource, /As prescrições originais foram preservadas/);
  assert.match(medicalPrescriptionPanelSource, /Usar na nova prescrição/);
  assert.match(medicalPrescriptionPanelSource, /não podem ser apagadas/);
  assert.match(clinicSource, /historyRecords=\{patientPrescriptionHistory\}/);
  assert.match(manualSource, /preserva as receitas originais/);
  assert.match(medicalPrescriptionPanelSource, /className="prescription-professional"/);
  assert.match(medicalPrescriptionPanelSource, /<PrintableClinicMark \/>/);
  assert.match(medicalPrescriptionPanelSource, /Data da prescrição:/);
  assert.match(medicalPrescriptionPanelSource, /Especialidade no cabeçalho \*/);
  assert.match(medicalPrescriptionPanelSource, /Cadastrar especialidade/);
  assert.match(medicalPrescriptionPanelSource, /Medicamento controlado/);
  assert.match(medicalPrescriptionPanelSource, /Endereço obrigatório no receituário controlado/);
  assert.match(medicalPrescriptionPanelSource, /className="prescription-patient-address"/);
  assert.match(medicalPrescriptionPanelSource, /record\.prescriptionCategory === "Medicamento controlado"/);
  assert.match(clinicSource, /patientAddress: selectedPatientAddress/);
  assert.match(clinicSource, /prescriptionSpecialtyOwnerKey/);
  assert.match(clinicSource, /prescriptionSpecialties: \{ \[activePrescriptionSpecialtyKey\]: nextList \}/);
  assert.match(clinicSource, /specialty: record\.specialty/);
  assert.match(clinicalAccessSource, /incomingState\.prescriptionSpecialties/);
  assert.match(medicalPrescriptionPanelSource, /Vivaclin Saúde • \(31\) 92009-0831/);
  assert.match(medicalPrescriptionPanelSource, /Rua Sete de Setembro, n\. 863, CX1, Nacional - Vivaclin Saúde/);
  assert.doesNotMatch(medicalPrescriptionPanelSource, /className="prescription-signature"/);
  assert.match(globalsSource, /prescription-print-header/);
  assert.match(manualSource, /Medicamento controlado/);
});

test("check-in payment selection is enabled and actions do not overlap", () => {
  assert.match(clinicSource, /className="payment-method-field"/);
  assert.match(clinicSource, /value=\{selectedPaymentMethod\} disabled=\{Boolean\(appointmentTransitionBusyKey\)\} onChange=/);
  assert.doesNotMatch(clinicSource, /disabled=\{appointment\.plan === "Sindi-Asseio"\}/);
  assert.match(clinicSource, /paymentRequiresInvoice = isMonthlyBillingPlan\(a\.plan\)/);
  assert.match(clinicSource, /extraColumnHeader=\{view === "Check-in" \? "FORMA DE PAGAMENTO"/);
  assert.match(clinicSource, /extraColumn=\{view === "Check-in" \? appointment => isExternalConsultation\(appointment\) \? <Status tone="blue">Controle fiscal<\/Status> : paymentMethodEditor\(appointment, false\)/);
  assert.match(globalsSource, /checkin-actions\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(globalsSource, /th:nth-child\(8\),\.checkin-workflow td:nth-child\(8\)\{width:135px\}/);
  assert.match(globalsSource, /th:nth-child\(9\),\.checkin-workflow td:nth-child\(9\)\{width:255px\}/);
  assert.match(globalsSource, /payment-method-field\{display:block;width:100%;min-width:0\}/);
});

test("patient data shows the current age without timezone-dependent parsing", () => {
  assert.equal(patientAgeAt("2000-08-06", "2026-08-06"), 26);
  assert.equal(patientAgeAt("2000-08-07", "2026-08-06"), 25);
  assert.equal(patientAgeAt("2030-01-01", "2026-08-06"), null);
  assert.equal(patientAgeLabel("", "2026-08-06"), "Idade não informada");
  assert.match(clinicSource, /Idade atual/);
  assert.match(clinicSource, /patientAgeLabel\(p\.birthDate, currentLocalDateKey\(\)\)/);
});

test("the sidebar queue badge counts only today's visible active queue", () => {
  assert.match(clinicSource, /const todayQueueDate = currentLocalDateKey\(\)/);
  assert.match(clinicSource, /item\.date === todayQueueDate && isInQueue/);
  assert.match(clinicSource, /queueAppointmentMatchesAccess\(\{/);
  assert.match(clinicSource, /Pacientes aguardando ou em atendimento hoje/);
});

test("Esteticista is available in professional and specialty configuration", () => {
  assert.match(clinicSource, /"Esteticista": \{ duration: 60, particular: 0 \}/);
  assert.match(clinicSource, /Esteticista — 60 min/);
  assert.match(clinicSource, /mergeSpecialtyConfiguration\(state\.configItems\)/);
  assert.match(clinicSource, /<option>Não Médico<\/option>/);
  assert.match(clinicSource, /"Especialidades", "Convênios"/);
});

test("only the responsible doctor can start care from the waiting queue", () => {
  const juliana = {
    name: "Dra. Juliana Coimbra Mendonça",
    email: "juliana@vivaclinsaude.com.br",
    active: true,
    isDoctor: true,
    council: "CRM/MG",
  };
  assert.equal(professionalNameMatches("Dra. Juliana Coimbra", juliana.name), true);
  assert.equal(professionalMayAttend(juliana, "Dra. Juliana Coimbra"), true);
  assert.equal(professionalMayAttend(juliana, "Dra. Danielle Costa"), false);
  assert.equal(professionalMayAttend({ ...juliana, isDoctor: false, council: "CRP/MG", specialty: "Psicologia" }, "Dra. Juliana Coimbra"), true);
  assert.equal(professionalMayAttend({ ...juliana, isDoctor: false, council: "", specialty: "Esteticista" }, "Dra. Juliana Coimbra", "Profissional"), true);
  assert.equal(professionalMayAttend({ ...juliana, isDoctor: false, council: "", specialty: "Esteticista" }, "Dra. Juliana Coimbra", "Administrador"), false);
  assert.match(clinicSource, /▶ Iniciar atendimento/);
  assert.match(clinicSource, /Somente \{assignedProfessional\} pode iniciar/);
  assert.match(clinicSource, /await persistAppointmentTransition\(appointment, \{ status: "Em atendimento", tone: "blue" \}\)/);
  assert.match(clinicSource, /await persistAppointmentTransition\(appointment, \{ status: "Em atendimento", tone: "blue" \}\);\s+openMedicalRecords\(appointment\)/);
  assert.match(clinicSource, /registration: matchedActiveProfessional\.registration \|\| "000000 - HOMOLOGAÇÃO"/);
});

test("waiting queue visibility follows the signed-in profile and management filters", () => {
  assert.equal(queueRoleCanFilterAllSchedules("Administrador"), true);
  assert.equal(queueRoleCanFilterAllSchedules("Gerente"), true);
  assert.equal(queueRoleCanFilterAllSchedules("Usuário"), true);
  assert.equal(queueRoleCanFilterAllSchedules("Profissional"), false);

  const danielleQueue = {
    role: "Profissional",
    specialty: "Gastroenterologia",
    activeProfessionalName: "Danielle Lima da Costa",
  };
  assert.equal(queueAppointmentMatchesAccess({
    ...danielleQueue,
    assignedProfessional: "Dra. Danielle Costa",
  }), true);
  assert.equal(queueAppointmentMatchesAccess({
    ...danielleQueue,
    assignedProfessional: "Dra. Juliana Coimbra",
  }), false);
  assert.equal(queueAppointmentMatchesAccess({
    role: "Profissional",
    assignedProfessional: "Dra. Danielle Costa",
    specialty: "Gastroenterologia",
  }), false);
  assert.equal(queueAppointmentMatchesAccess({
    role: "Administrador",
    assignedProfessional: "Dra. Juliana Coimbra",
    specialty: "Reumatologia",
    selectedProfessional: "Juliana Coimbra Mendonça",
    selectedSpecialty: "reumatologia",
  }), true);
  assert.equal(queueAppointmentMatchesAccess({
    role: "Gerente",
    assignedProfessional: "Dra. Danielle Costa",
    specialty: "Gastroenterologia",
    selectedSpecialty: "Reumatologia",
  }), false);
  assert.equal(queueAppointmentMatchesAccess({
    role: "Usuário",
    assignedProfessional: "Dra. Danielle Costa",
    specialty: "Gastroenterologia",
    selectedProfessional: "Dra. Danielle Costa",
    selectedSpecialty: "Gastroenterologia",
  }), true);
  assert.equal(queueAppointmentMatchesAccess({
    role: "Usuário",
    assignedProfessional: "Dra. Juliana Coimbra",
    specialty: "Reumatologia",
    selectedProfessional: "Dra. Danielle Costa",
  }), false);
  assert.match(clinicSource, /Filtrar por médico/);
  assert.match(clinicSource, /Filtrar por especialidade/);
  assert.match(clinicSource, /queueSpecialtyOptions = uniqueNormalizedValues\(activeSpecialties\)/);
  assert.match(clinicSource, /queueSpecialtyOptions\.map\(specialty/);
  assert.match(clinicSource, /Agenda exclusiva de/);
});

test("saved professionals are merged without dropping newly registered records", () => {
  const result = mergeProfessionalsWithPersistedState(
    [{ id: 1, name: "Dra. Danielle Costa", email: "danielle@vivaclin.com", isDoctor: false, specialty: "Clínico Geral • Gastroenterologia" }],
    [{ id: 1, name: "Dra. Danielle Costa", email: "danielle@vivaclin.com", isDoctor: true, specialty: "Clínico Geral" }, { id: 1770000000000, name: "Dra. Nova Médica", email: "nova@vivaclin.com", isDoctor: true, specialty: "Geriatria" }],
  );
  assert.equal(result.length, 2);
  assert.equal(result.find(professional => professional.id === 1)?.isDoctor, true);
  assert.equal(result.find(professional => professional.id === 1)?.specialty, "Clínico Geral • Gastroenterologia");
  assert.equal(result.find(professional => professional.name === "Dra. Nova Médica")?.email, "nova@vivaclin.com");
  assert.match(authSource, /mergeProfessionalsWithPersistedState/);
});

test("booking lists every active professional linked to the selected specialty", () => {
  assert.match(clinicSource, /professionalServesSpecialty\(professional, booking\.specialty\)/);
  assert.match(clinicSource, /Nenhum profissional ativo nesta especialidade/);
  assert.match(clinicSource, /professionalServesSpecialty/);
  assert.match(clinicSource, /Selecione uma ou mais especialidades atendidas por este profissional/);
});

test("medical notes and later evolutions are persisted before success is reported", () => {
  assert.match(clinicSource, /savedMedicalNotes: Record<string, string>/);
  assert.match(clinicSource, /medicalEvolutions: Record<string, MedicalEvolutionRecord\[\]>/);
  assert.match(clinicSource, /mode: "save-evolution", key, evolution: currentNotes, previousEvolution: savedNotes/);
  assert.match(clinicSource, /await persistClinicState\(\{ medicalEvolutions: nextMedicalEvolutions, medicalAudits: nextMedicalAudits \}\)/);
  assert.match(authSource, /mergeClinicStatePayload\(currentPayload, incomingPayload\)/);
  assert.match(authSource, /clinicStateConfirmsClinicalWrite\(confirmedPayload, incomingPayload\)/);
  assert.match(clinicSource, /const current = \{ appointments: appointmentList, appointmentScheduleChanges, professionals, users, scheduleBlocks, administrativeAudits, configItems, consultationIntervals, pricingRules, transferRules,/);
  assert.match(clinicSource, /persistClinicState\(current, true\)/);
});

test("the first medical-record draft can be saved and finalized in one action", () => {
  const appointment = { id: 88, date: "2026-10-07", time: "14:00", patient: "Paciente Teste", detail: "Clínico Geral • Dra. Danielle Costa" };
  const storageKey = medicalRecordStorageKey(appointment);
  const firstDraft = resolveMedicalRecordForFinalization({}, { [storageKey]: "Primeira evolução clínica" }, appointment);
  assert.equal(firstDraft.hasContent, true);
  assert.equal(firstDraft.hasUnsavedChanges, true);
  assert.equal(medicalRecordPlainText(firstDraft.evolution), "Primeira evolução clínica");

  const alreadySaved = resolveMedicalRecordForFinalization({ [storageKey]: firstDraft.evolution }, {}, appointment);
  assert.equal(alreadySaved.hasContent, true);
  assert.equal(alreadySaved.hasUnsavedChanges, false);
  assert.match(clinicSource, /Salvar e finalizar atendimento/);
  assert.match(clinicSource, /await persistClinicState\(finalizationPayload\)/);
  assert.match(clinicSource, /await persistAppointmentTransition\(appointment, \{ status: "Em atendimento", tone: "blue" \}\)/);
  assert.match(manualSource, /Não é necessário sair, reabrir ou editar novamente o prontuário/);
  assert.match(manualPdfSource, /Não é necessário sair, reabrir ou editar novamente o prontuário/);
});

test("clinical autosave cannot overwrite saved records with an older snapshot", () => {
  const merged = mergeClinicStatePayload(
    {
      savedMedicalNotes: { "consulta-id::12": "Registro anterior" },
      medicalEvolutions: { "consulta-id::12": [{ text: "Evolução anterior" }] },
      medicalAudits: [{ id: 1, action: "Registro anterior" }],
    },
    {
      savedMedicalNotes: { "consulta-id::18": "Novo registro" },
      medicalEvolutions: { "consulta-id::18": [{ text: "Nova evolução" }] },
      medicalAudits: [{ id: 2, action: "Nova evolução" }],
    },
  );
  assert.deepEqual(merged.savedMedicalNotes, {
    "consulta-id::12": "Registro anterior",
    "consulta-id::18": "Novo registro",
  });
  assert.deepEqual(Object.keys(merged.medicalEvolutions), ["consulta-id::12", "consulta-id::18"]);
  assert.deepEqual((merged.medicalAudits).map(item => item.id), [2, 1]);
  assert.equal(clinicStateConfirmsClinicalWrite(merged, {
    savedMedicalNotes: { "consulta-id::18": "Novo registro" },
    medicalEvolutions: { "consulta-id::18": [{ text: "Nova evolução" }] },
    medicalAudits: [{ id: 2, action: "Nova evolução" }],
  }), true);
});

test("a partial appointment transition preserves the saved patient registration", () => {
  const savedPatients = [{ name: "Ana Maria", cpf: "123.457.589-00", email: "ana@example.com" }];
  const nextAppointments = [{ id: 42, patient: "Ana Maria", status: "Aguardando Atendimento" }];
  const merged = mergeClinicStatePayload(
    { patients: savedPatients, appointments: [{ id: 42, patient: "Ana Maria", status: "Consulta confirmada" }] },
    { appointments: nextAppointments },
  );
  assert.deepEqual(merged.patients, savedPatients);
  assert.deepEqual(merged.appointments, nextAppointments);
  assert.equal(clinicStateConfirmsClinicalWrite(merged, { appointments: nextAppointments }), true);
  assert.equal(clinicStateConfirmsClinicalWrite(
    { ...merged, appointments: [{ ...nextAppointments[0], status: "Consulta confirmada" }] },
    { appointments: nextAppointments },
  ), false);
});

test("schedule statistics remain append-only when another session saves older state", () => {
  const previousChange = { id: 1, kind: "Cancelamento", requestedBy: "Paciente" };
  const newChange = { id: 2, kind: "Remarcação", requestedBy: "Clínica" };
  const merged = mergeClinicStatePayload(
    { appointmentScheduleChanges: [previousChange] },
    { appointmentScheduleChanges: [newChange] },
  );
  assert.deepEqual(merged.appointmentScheduleChanges, [newChange, previousChange]);
  assert.equal(clinicStateConfirmsClinicalWrite(merged, { appointmentScheduleChanges: [newChange] }), true);
});

test("medical records keep a stable database identity after names are reloaded", () => {
  const beforeReload = { id: 42, date: "2026-08-04", time: "09:00", patient: "Ana", detail: "Gastroenterologia • Dra. Danielle Costa" };
  const afterReload = { ...beforeReload, patient: "Ana Maria", detail: "Gastroenterologia • Dra. Danielle Lima da Costa" };
  assert.notEqual(legacyMedicalRecordStorageKey(beforeReload), legacyMedicalRecordStorageKey(afterReload));
  assert.equal(medicalRecordStorageKey(beforeReload), medicalRecordStorageKey(afterReload));
  const saved = writeMedicalRecordEntry({}, beforeReload, "Evolução persistida");
  assert.equal(readMedicalRecordEntry(saved, afterReload), "Evolução persistida");
  const legacySaved = { [legacyMedicalRecordStorageKey(beforeReload)]: "Registro da versão 134" };
  const migrated = migrateMedicalRecordEntriesToStableKeys(legacySaved, [beforeReload]);
  assert.equal(readMedicalRecordEntry(migrated, afterReload), "Registro da versão 134");
  assert.match(authSource, /migrateMedicalRecordEntriesToStableKeys/);
});

test("medical history keeps the newest evolution at the top", () => {
  const evolutions = [
    { text: "Primeira", timestamp: "03/08/2026, 21:10:00" },
    { text: "Mais recente", timestamp: "03/08/2026, 22:51:33" },
    { text: "Intermediária", timestamp: "03/08/2026, 22:00:00" },
  ];
  assert.ok(medicalTimestampSortKey(evolutions[1].timestamp) > medicalTimestampSortKey(evolutions[0].timestamp));
  assert.deepEqual(
    sortMedicalEvolutionsNewestFirst(evolutions).map(item => item.evolution.text),
    ["Mais recente", "Intermediária", "Primeira"],
  );
  assert.ok(
    latestClinicalActivitySortKey("2026-08-03", "08:00", evolutions) >
      latestClinicalActivitySortKey("2026-08-03", "20:00", []),
  );
  assert.match(clinicSource, /record-new-evolution record-new-evolution-top/);
  assert.match(clinicSource, /sortMedicalEvolutionsNewestFirst/);
});

test("the current evolution is editable only while the patient is in care", () => {
  assert.equal(mayEditCurrentMedicalEvolution("Em atendimento"), true);
  for (const status of ["Agendada", "Consulta confirmada", "Aguardando Atendimento", "Finalizada", "Atendido", "Faltou"]) {
    assert.equal(mayEditCurrentMedicalEvolution(status), false);
    assert.equal(mayRegisterNewMedicalEvolution(status), true);
  }
  assert.equal(mayRegisterNewMedicalEvolution("Em atendimento"), false);
  assert.match(clinicSource, /mayRegisterNewMedicalEvolution\(selectedAppointment\.status\)/);
  assert.match(clinicSource, /O paciente não está em atendimento/);
  assert.match(clinicSource, /Evolução protegida — paciente fora de atendimento/);
});

test("an administrator doctor can edit a medical evolution at any time", () => {
  assert.equal(mayEditMedicalEvolution("Finalizada", { role: "Administrador", isDoctor: true }), true);
  assert.equal(mayEditMedicalEvolution("Faltou", { role: "Administrador", isDoctor: true }), true);
  assert.equal(mayEditMedicalEvolution("Finalizada", { role: "Administrador", isDoctor: false }), false);
  assert.equal(mayEditMedicalEvolution("Finalizada", { role: "Gerente", isDoctor: true }), false);
  assert.equal(mayEditMedicalEvolution("Em atendimento", { role: "Profissional", isDoctor: true }), true);
  assert.match(clinicSource, /Alteração no prontuário por médico Administrador fora do atendimento/);
  assert.match(clinicSource, /const saveExistingMedicalEvolution = async/);
  assert.match(clinicSource, /Alteração na evolução complementar E\$\{originalIndex \+ 1\} por \$\{isMaster \? "Master" : "médico Administrador"\}/);
  assert.match(clinicSource, /existingMedicalEvolutionDrafts\[evolutionPrintItemId\] \?\? evolution\.text/);
  assert.match(clinicSource, /Salvar alteração desta evolução/);
  assert.match(clinicSource, /professionalNameMatches\(savedEvolution\.professionalName, activeProfessional\.name\)/);
  assert.match(clinicSource, /canEditStoredMedicalEvolutions && \(isMaster \|\| ownsStoredEvolution\)/);
  assert.match(clinicSource, /Evolução registrada por \$\{evolution\.professionalName\} — somente leitura/);
  assert.doesNotMatch(manualSource, /médico com perfil Administrador pode editar/i);
  assert.doesNotMatch(manualPdfSource, /médico com perfil Administrador (?:pode|continua podendo) editar/i);
});

test("medical-record toolbar actions are active and accessible", () => {
  assert.match(clinicSource, /aria-label="Ferramentas do prontuário"/);
  assert.match(clinicSource, /toggleRecordTool\("Informações clínicas"\)/);
  assert.match(clinicSource, /toggleRecordTool\("Financeiro"\)/);
  assert.match(clinicSource, /toggleRecordTool\("Convênios"\)/);
  assert.match(clinicSource, /toggleRecordTool\("Medicações"\)/);
  assert.match(clinicSource, /toggleRecordTool\("Resumo"\)/);
  assert.match(clinicSource, /toggleRecordTool\("Anexos"\)/);
  assert.match(clinicSource, /setRecordExpanded\(current => !current\)/);
  assert.match(clinicSource, /focusNewEvolution/);
});

test("medical records provide a visible print and PDF action", () => {
  assert.match(clinicSource, /medical-record-print/);
  assert.match(clinicSource, /Imprimir \/ salvar PDF/);
  assert.match(clinicSource, /aria-label="Imprimir evoluções selecionadas ou salvar em PDF"/);
});

test("the doctor can print one evolution or select the complete record", () => {
  const baseId = baseMedicalRecordPrintItemId("consulta-1");
  const evolutionId = medicalEvolutionPrintItemId("consulta-1", 0);
  let excluded = updateMedicalPrintItemSelection([], baseId, false);
  assert.equal(isMedicalPrintItemSelected(excluded, baseId), false);
  assert.equal(isMedicalPrintItemSelected(excluded, evolutionId), true);
  excluded = updateAllMedicalPrintItems(excluded, [baseId, evolutionId], false);
  assert.equal(isMedicalPrintItemSelected(excluded, evolutionId), false);
  excluded = updateAllMedicalPrintItems(excluded, [baseId, evolutionId], true);
  assert.deepEqual(excluded, []);
  assert.match(clinicSource, /Selecionar todas as evoluções/);
  assert.match(clinicSource, /record-print-item-toggle/);
  assert.match(clinicSource, /Imprimir selecionadas \/ salvar PDF/);
  assert.match(clinicSource, /Selecione pelo menos uma evolução/);
});

test("patient search returns only records that match every typed term", () => {
  const joyce = { name: "Joyce Grazielle Nonata de Mora", phone: "31999990000", cpf: "Não informado" };
  const raquel = { name: "Raquel Leandro Soares Nunes", phone: "3198390818", cpf: "032.908.236-19" };
  assert.equal(patientMatchesSearch(joyce, "Joy"), true);
  assert.equal(patientMatchesSearch(joyce, "joyce mora"), true);
  assert.equal(patientMatchesSearch(raquel, "Joy"), false);
  assert.match(clinicSource, /setSelectedPatientKey\(patientDirectoryKey\(patient\)\)/);
  assert.match(clinicSource, /setSelectedPatientKey\(""\)/);
});

test("patient registration preserves email and birth date", () => {
  assert.match(clinicSource, /Data de nascimento<input type="date"/);
  assert.match(clinicSource, /E-mail<input type="email"/);
  assert.match(clinicSource, /email: normalizedEmail/);
  assert.match(clinicSource, /birthDate: patientForm\.birthDate/);
  assert.match(authSource, /email, data_nascimento/);
  assert.match(authSource, /email: patient\.email/);
  assert.match(authSource, /birthDate: patient\.data_nascimento/);
  assert.match(supabaseSource, /email,data_nascimento/);
});

test("new patients and consultations survive structured database reloads", () => {
  const structuredPatients = [{ name: "Raquel Leandro Soares Nunes", cpf: "032.908.236-19" }];
  const persistedPatients = [{ name: "Joyce Grazielle Nonata de Mora", cpf: "Não informado" }];
  assert.deepEqual(
    mergePatientsWithPersistedState(structuredPatients, persistedPatients).map(patient => patient.name),
    ["Joyce Grazielle Nonata de Mora", "Raquel Leandro Soares Nunes"],
  );

  const persistedConsultation = {
    date: "2026-07-22",
    time: "09:00",
    patient: "Joyce Grazielle Nonata de Mora",
    detail: "Clínico Geral • Dra. Danielle Costa",
  };
  assert.deepEqual(mergeAppointmentsWithPersistedState([], [persistedConsultation]), [persistedConsultation]);
  assert.match(authSource, /mergePatientsWithPersistedState/);
  assert.match(authSource, /mergeAppointmentsWithPersistedState/);
  assert.match(clinicSource, /Paciente cadastrado e confirmado no banco/);
  assert.match(clinicSource, /Consulta de \$\{savedAppointment\.patient\} agendada e gravada no banco/);
});

test("finalized structured consultations cannot return to check-in from a stale snapshot", () => {
  const structuredConsultation = {
    id: 77,
    date: "2026-10-07",
    time: "09:00",
    patient: "Paciente Teste",
    detail: "Clínico Geral • Dra. Danielle Costa",
    paid: true,
    paymentMethod: "Pix",
    status: "Finalizada",
    tone: "green",
  };
  const staleSnapshot = {
    ...structuredConsultation,
    paid: false,
    paymentMethod: "Não informada",
    status: "Aguardando Chegar",
    tone: "amber",
    scheduleChanges: [{ fromDate: "2026-10-06", toDate: "2026-10-07" }],
  };

  const [merged] = mergeAppointmentsWithPersistedState([structuredConsultation], [staleSnapshot]);
  assert.equal(merged.status, "Finalizada");
  assert.equal(merged.tone, "green");
  assert.equal(merged.paid, true);
  assert.equal(merged.paymentMethod, "Pix");
  assert.deepEqual(merged.scheduleChanges, staleSnapshot.scheduleChanges);
  assert.match(manualSource, /não retorna indevidamente para o Check-in/);
  assert.match(manualPdfSource, /não retorna ao Check-in/);
});

test("patient registration is idempotent and retries only the small dedicated request", async () => {
  const current = [{ name: "Ana Martins", phone: "111" }];
  const saved = { name: "Ana Martins", phone: "222" };
  assert.deepEqual(upsertPatientByName(current, saved), [saved]);
  assert.deepEqual(upsertPatientByName(current, { ...saved, id: "nova-identidade" }), [{ ...saved, id: "nova-identidade" }]);
  assert.deepEqual(upsertPatientByName(current, { name: "Ana Souza", phone: "333" }, "Ana Martins"), [{ name: "Ana Souza", phone: "333" }]);

  const requests = [];
  const fetcher = async (_url, init) => {
    requests.push(JSON.parse(init.body));
    if (requests.length === 1) throw new TypeError("Failed to fetch");
    return new Response(JSON.stringify({ saved: true, patient: requests.at(-1).patient }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  const profile = { ...saved, sex: "Feminino", maritalStatus: "Casado(a)", preferredPlan: "Sindi-Asseio" };
  const result = await savePatientWithRetry({ patient: profile, fetcher, sleep: async () => undefined });
  assert.deepEqual(requests[0].patient, profile);
  assert.deepEqual(result, profile);
  assert.equal(requests.length, 2);
  assert.deepEqual(Object.keys(requests[0]), ["patient"]);
  assert.equal("appointments" in requests[0], false);
  assert.equal("professionals" in requests[0], false);

  assert.match(patientManagementRoute, /upsertClinicPatient/);
  assert.match(patientManagementRoute, /Os dados continuam no formulário/);
  assert.match(clinicSource, /savePatientWithRetry/);
  assert.match(clinicSource, /persistPatient=\{persistPatient\}/);
  assert.doesNotMatch(clinicSource, /persistClinicState\(\{ appointments: appointmentList, appointmentScheduleChanges, patients,/);
  assert.match(clinicSource, /disabled=\{patientSaveBusy\}/);
  assert.doesNotMatch(clinicSource, /return flash\(error instanceof Error \? error\.message : "Não foi possível gravar o paciente no banco\."\)/);
});

test("expired patient sessions are reported without repeated requests", async () => {
  let calls = 0;
  await assert.rejects(
    savePatientWithRetry({
      patient: { name: "Paciente Teste" },
      fetcher: async () => {
        calls += 1;
        return new Response(JSON.stringify({ error: "Sessão não autenticada." }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      },
      sleep: async () => undefined,
    }),
    /Sua sessão expirou/,
  );
  assert.equal(calls, 1);
});

test("schedule blocks persist, prevent booking and can be audited as unblocked", () => {
  const block = {
    id: 10,
    professional: "Dra. Danielle Costa",
    type: "Intervalo de horário",
    startDate: "2026-08-01",
    endDate: "2026-08-01",
    startTime: "09:00",
    endTime: "10:00",
    reason: "Reunião",
    createdBy: "Júber Rodrigues",
    createdAt: "01/08/2026 08:00:00",
    status: "Bloqueada",
  };
  assert.equal(isActiveScheduleBlock(block), true);
  assert.equal(scheduleBlockCovers(block, "Dra. Danielle Costa", "2026-08-01", "09:30", 30), true);
  assert.equal(scheduleBlockCovers({ ...block, professional: "Danielle Lima da Costa" }, "Dra; Danielle Lima da Costa", "2026-08-01", "09:30", 30), true);
  const unblocked = markScheduleBlockAsUnblocked(block, "Júber Rodrigues", "01/08/2026 08:30:00", "Agenda liberada");
  assert.equal(isActiveScheduleBlock(unblocked), false);
  assert.equal(scheduleBlockCovers(unblocked, "Dra. Danielle Costa", "2026-08-01", "09:30", 30), false);
  assert.equal(unblocked.unblockReason, "Agenda liberada");
  assert.equal(scheduleBlocksOverlap(block, { ...block, id: 11, startTime: "09:30", endTime: "10:30" }), true);
  assert.equal(scheduleBlocksOverlap({ ...block, professional: "Danielle Lima da Costa" }, { ...block, id: 13, professional: "Dra. Danielle Lima da Costa" }), true);
  assert.equal(scheduleBlocksOverlap(block, { ...block, id: 12, startTime: "10:00", endTime: "11:00" }), false);
  assert.match(clinicSource, /scheduleBlocks, administrativeAudits/);
  assert.match(clinicSource, /Agenda desbloqueada/);
  assert.match(clinicSource, /Horário disponível/);
  assert.match(clinicSource, /PRÉVIA NA AGENDA/);
  assert.match(clinicSource, /Já existe um bloqueio ativo sobreposto/);
});

test("schedule blocks can selectively unlock a period, day or specific time", () => {
  const baseBlock = {
    id: 20,
    professional: "Dra. Danielle Lima da Costa",
    type: "Período",
    startDate: "2026-08-10",
    endDate: "2026-08-20",
    startTime: "",
    endTime: "",
    reason: "Férias",
    createdBy: "Administrador",
    createdAt: "10/08/2026 08:00:00",
    status: "Bloqueada",
  };
  const commonUnlock = {
    id: 21,
    reason: "Abertura excepcional",
    createdBy: "Administrador",
    createdAt: "11/08/2026 09:00:00",
  };
  const withPeriod = addScheduleBlockUnlockRange(baseBlock, {
    ...commonUnlock,
    scope: "Período",
    startDate: "2026-08-12",
    endDate: "2026-08-14",
    startTime: "",
    endTime: "",
  });
  assert.equal(scheduleBlockCovers(withPeriod, baseBlock.professional, "2026-08-13", "09:00", 30), false);
  assert.equal(scheduleBlockCovers(withPeriod, baseBlock.professional, "2026-08-15", "09:00", 30), true);

  const withDay = addScheduleBlockUnlockRange(baseBlock, {
    ...commonUnlock,
    id: 22,
    scope: "Dia específico",
    startDate: "2026-08-16",
    endDate: "2026-08-16",
    startTime: "",
    endTime: "",
  });
  assert.equal(scheduleBlockCovers(withDay, baseBlock.professional, "2026-08-16", "11:00", 30), false);
  assert.equal(scheduleBlockCovers(withDay, baseBlock.professional, "2026-08-17", "11:00", 30), true);

  const withTime = addScheduleBlockUnlockRange(baseBlock, {
    ...commonUnlock,
    id: 23,
    scope: "Horário específico",
    startDate: "2026-08-18",
    endDate: "2026-08-18",
    startTime: "09:00",
    endTime: "10:00",
  });
  assert.equal(scheduleBlockCovers(withTime, baseBlock.professional, "2026-08-18", "09:00", 30), false);
  assert.equal(scheduleBlockCovers(withTime, baseBlock.professional, "2026-08-18", "09:30", 60), true);
  assert.equal(scheduleBlockCovers(withTime, baseBlock.professional, "2026-08-18", "10:00", 30), true);
  assert.match(describeScheduleUnlockRange(withTime.unlockedRanges[0]), /18\/08\/2026.*09:00 às 10:00/);
  assert.match(clinicSource, /Agenda desbloqueada parcialmente/);
  assert.match(clinicSource, /Desbloquear período\/horário/);
  assert.match(clinicSource, /Confirmar desbloqueio seletivo/);
  assert.match(clinicSource, /Desbloqueio seletivo gravado no banco/);
});

test("recurring schedule blocks cover automatic and customized repetitions", () => {
  const weekly = {
    professional: "Dra. Juliana Coimbra",
    type: "Intervalo de horário",
    startDate: "2026-09-03",
    endDate: "2026-09-03",
    startTime: "19:30",
    endTime: "20:30",
    recurrence: "weekly",
  };
  assert.equal(scheduleBlockOccursOn(weekly, "2026-09-10"), true);
  assert.equal(scheduleBlockOccursOn(weekly, "2026-09-11"), false);
  assert.match(describeScheduleBlockRecurrence(weekly), /Semanal/);

  const weekdays = { ...weekly, recurrence: "weekdays", startDate: "2026-09-07", endDate: "2026-09-07" };
  assert.equal(scheduleBlockOccursOn(weekdays, "2026-09-11"), true);
  assert.equal(scheduleBlockOccursOn(weekdays, "2026-09-12"), false);

  const custom = { ...weekly, recurrence: "custom", startDate: "2026-09-07", endDate: "2026-09-07", recurrenceInterval: 2, recurrenceUnit: "week", recurrenceWeekdays: [1, 3] };
  assert.equal(scheduleBlockOccursOn(custom, "2026-09-09"), true);
  assert.equal(scheduleBlockOccursOn(custom, "2026-09-16"), false);
  assert.equal(scheduleBlockOccursOn(custom, "2026-09-21"), true);
  assert.equal(scheduleBlocksOverlap(weekly, { ...weekly, recurrence: "none", startDate: "2026-09-10", endDate: "2026-09-10" }), true);
  assert.match(clinicSource, /Todos os dias da semana \(segunda a sexta-feira\)/);
  assert.match(clinicSource, /Fuso horário/);
  assert.match(clinicSource, /Termina em \(opcional\)/);
});

test("global search finds patients and consultations and opens the matching module", () => {
  const patient = { name: "Joyce Grazielle Nonata de Mora", phone: "31999990000", cpf: "Não informado" };
  const appointment = {
    patient: patient.name,
    detail: "Clínico Geral • Dra. Danielle Costa",
    plan: "Particular",
    consultationType: "Consulta",
    modality: "Presencial",
    status: "Agendada",
    date: "2026-08-01",
    time: "09:00",
  };
  assert.equal(appointmentMatchesGlobalSearch(appointment, patient, "Joyce"), true);
  assert.equal(appointmentMatchesGlobalSearch(appointment, patient, "Danielle agendada"), true);
  assert.equal(appointmentMatchesGlobalSearch(appointment, patient, "Raquel"), false);
  assert.match(clinicSource, /global-search-results/);
  assert.match(clinicSource, /openGlobalPatient/);
  assert.match(clinicSource, /globalPatientSelection: \{ name: patient\.name, key: patientDirectoryKey\(patient\) \}/);
  assert.match(clinicSource, /setSelectedPatientKey\(globalPatientSelection\.key\)/);
  assert.match(clinicSource, /openGlobalAppointment/);
});

test("patient registration requires only the patient's name", () => {
  assert.match(clinicSource, /if \(!patientForm\.name\.trim\(\)\) return flash\("Informe o nome do paciente\."\)/);
  assert.doesNotMatch(clinicSource, /!patientForm\.phone\.trim\(\)/);
  assert.match(clinicSource, /Nome completo <span className="required-field-mark"[^>]*>\*<\/span><input required aria-required="true"/);
  assert.doesNotMatch(clinicSource, /Telefone\/WhatsApp <span className="required-field-mark"/);
});

test("daily agenda and waiting queue counters work as status filters", () => {
  assert.match(clinicSource, /setQueueStatusFilter\(filter\)/);
  assert.match(clinicSource, /aria-pressed=\{queueStatusFilter === "Aguardando Chegar"\}/);
  assert.match(clinicSource, /aria-pressed=\{queueStatusFilter === "Aguardando Atendimento"\}/);
  assert.match(clinicSource, /toggleAgendaTimelineFilter\("Consultas"\)/);
  assert.match(clinicSource, /aria-pressed=\{agendaTimelineFilter === "Bloqueios ativos"\}/);
  assert.match(clinicSource, /agendaTimelineFilter === "Livres"/);
});

test("period agenda filters consultations by status and attendance or health plan", () => {
  assert.match(clinicSource, /const \[agendaStatusFilter, setAgendaStatusFilter\] = useState\(""\)/);
  assert.match(clinicSource, /const \[agendaPlanFilter, setAgendaPlanFilter\] = useState\(""\)/);
  assert.match(clinicSource, /appointmentQueueStatusLabel\(item\.status\) === agendaStatusFilter/);
  assert.match(clinicSource, /agendaPlanFilter === "__convenios__"/);
  assert.match(clinicSource, /Filtrar agenda por status/);
  assert.match(clinicSource, /Filtrar agenda por atendimento ou convênio/);
  assert.match(clinicSource, /Todos os convênios/);
  assert.match(clinicSource, /Limpar filtros/);
  assert.match(manualSource, /Atendimento \/ Convênio/);
  assert.match(manualPdfSource, /Atendimento \/ Convênio/);
});

test("agenda can consolidate every active professional without weakening individual blocking", () => {
  assert.match(clinicSource, /allAgendaProfessionalsValue = "__todos_profissionais__"/);
  assert.match(clinicSource, />Todos os profissionais<\/option>/);
  assert.match(clinicSource, /allAgendaProfessionalsSelected \|\| professionalNameMatches/);
  assert.match(clinicSource, /AGENDA CONSOLIDADA/);
  assert.match(clinicSource, /Selecione um profissional específico para bloquear ou desbloquear horários/);
  assert.match(clinicSource, /disabled=\{allAgendaProfessionalsSelected \|\|/);
  assert.match(manualSource, /Todos os profissionais/);
  assert.match(manualPdfSource, /Todos os profissionais/);
});

test("daily agenda toggles multiple selected free and blocked slots", () => {
  assert.match(clinicSource, /const \[agendaSelectedTimes, setAgendaSelectedTimes\] = useState<string\[\]>\(\[\]\)/);
  assert.match(clinicSource, /Selecionar todos os horários visíveis/);
  assert.match(clinicSource, /Bloquear\/desbloquear agenda/);
  assert.match(clinicSource, /selectedBlockedTimesByBlock\.forEach/);
  assert.match(clinicSource, /addScheduleBlockUnlockRange\(block, unlockRange\)/);
  assert.match(clinicSource, /groupConsecutiveAgendaRows\(selectedFreeRows\)\.forEach/);
  assert.match(clinicSource, /configuredAgendaTimes = agendaSpecialties\.flatMap\(specialty => consultationStartTimes/);
  assert.match(clinicSource, /horário\(s\) configurado\(s\) afetado\(s\)/);
  assert.match(clinicSource, /const slotDuration = slotDurations\.length \? Math\.min/);
  assert.match(clinicSource, /reason: "Bloqueio selecionado na Agenda do Dia"/);
  assert.match(clinicSource, /Agenda atualizada por seleção múltipla/);
  assert.match(clinicSource, /await persistClinicState\(\{ appointments: appointmentList, patients, professionals, users, scheduleBlocks: nextBlocks, administrativeAudits: nextAudits \}\)/);
  assert.doesNotMatch(clinicSource, /openScheduleBlockFromAgenda/);
  assert.match(clinicSource, /const displayedDailyRows = dailyRows\.filter/);
  assert.doesNotMatch(clinicSource, /Horário reservado pela consulta anterior/);
  assert.match(globalsSource, /agenda-bulk-selector\{display:flex/);
  assert.match(globalsSource, /agenda-slot-selected\{background:#fff3ed/);
});

test("configuration provides filtered consultation statistics for administrators", () => {
  assert.match(clinicSource, /selectedSetting === "Estatísticas das consultas"/);
  assert.match(clinicSource, /const \[statisticsStartDate, setStatisticsStartDate\] = useState\(""\)/);
  assert.match(clinicSource, /const \[statisticsProfessional, setStatisticsProfessional\] = useState\(""\)/);
  assert.match(clinicSource, /const statisticalAppointments = appointmentList\.filter/);
  assert.match(clinicSource, /normalizeAppointmentWorkflowStatus\(appointment\.status\) === "Finalizada"/);
  assert.match(clinicSource, /const attendanceRate = attendanceDenominator/);
  assert.match(clinicSource, /const cancellationRate = statisticalAppointments\.length/);
  assert.match(clinicSource, /scheduleChangeStatistics\(\[\{ scheduleChanges: statisticalScheduleChanges \}\]\)/);
  assert.match(clinicSource, /Consultas por status/);
  assert.match(clinicSource, /Consultas por especialidade/);
  assert.match(clinicSource, /Consultas por profissional/);
  assert.match(clinicSource, /Consultas por convênio/);
  assert.match(clinicSource, /PENDENTE DE RECEBIMENTO/);
  assert.match(clinicSource, /Últimos 30 dias/);
  assert.match(clinicSource, /Imprimir relatório/);
  assert.match(globalsSource, /setting-statistics\{border-color/);
  assert.match(globalsSource, /consultation-statistics-metrics\{display:grid/);
  assert.match(globalsSource, /consultation-statistics-breakdown/);
});

test("both patient directories prefer exact names and group only matching identities", () => {
  const patient = { id: "1", name: "Lívia Rosa Campos", cpf: "032.908.236-19", phone: "" };
  const copy = { ...patient, id: "2", cpf: "03290823619" };
  const other = { ...patient, id: "3", name: "Lívia Rosa Campos Silva", cpf: "" };
  const homonym = { ...patient, id: "4", cpf: "527.518.340-86" };
  assert.deepEqual(searchPatientDirectory([other, patient, copy], "  LIVIA Rosa Campos "), [patient]);
  assert.deepEqual(searchPatientDirectory([patient, copy, homonym], "Lívia Rosa Campos"), [patient, homonym]);
  assert.deepEqual(searchPatientDirectory([other, patient, copy], "032.908.236-19"), [patient]);
  assert.deepEqual(searchPatientDirectory([other, patient, copy], "Livia Inexistente"), []);
});


test("new appointments rehydrate the selected patient from navigation", () => {
  assert.match(clinicSource, /view: "Consultas", selectedMedicalAppointmentKey: null, bookingPatient: patient/);
  assert.match(clinicSource, /openPatientBooking\(selectedPatient\)/);
  assert.match(clinicSource, /patient: bookingPatient\.name,\s*patientId: bookingPatient\.id,\s*plan: bookingPatient\.preferredPlan \|\| draft\.plan/);
  assert.match(clinicSource, /patientId: .*\?\? booking\.patientId/);
});


test("clinical contact fields format Brazilian phone numbers and CPF without changing foreign numbers", async () => {
  const { formatPatientPhone, formatPatientCpf } = await import("../app/patient-contact-format.ts");
  assert.equal(formatPatientPhone("31993005532"), "(31) 99300-5532");
  assert.equal(formatPatientPhone("3132223333"), "(31) 3222-3333");
  assert.equal(formatPatientPhone("+55 31 993005532"), "+55 31 993005532");
  assert.equal(formatPatientCpf("99988877766"), "999.888.777-66");
});

test("the clinic records a pending justification before granting a portal exception", async () => {
  const route = await readFile(new URL("../app/api/appointments/manage/route.ts", import.meta.url), "utf8");
  assert.match(route, /requesting && \(!reason \|\| reason.length > 1000\)/);
  assert.match(authSource, /if \(approving && !canApprovePortalReturn\(user.role\)\)/);
  assert.match(authSource, /if \(!existing \|\| !matchesOrigin\) return \{ status: 409/);
  assert.match(authSource, /doctorReturnAuthorizations: audit \? \{ \.\.\.authorizations, \[originKey\]: audit \} : authorizations/);
  assert.match(authSource, /delete incomingPayload\.portalReturnRequests/);
  assert.match(clinicSource, /aguardando autorização[\s\S]*destination: "Retornos"/);
});

test("closed return authorization dialogs stay hidden in the appointment table", async () => {
  const styles = await readFile(new URL("../app/test-flow.css", import.meta.url), "utf8");
  assert.match(styles, /\.portal-return-dialog:not\(\[open\]\)\s*\{\s*display:\s*none;/);
});

test("appointment row actions share a popover and the request dialog opens outside it", async () => {
  const menu = await readFile(new URL("../app/AppointmentActionsMenu.tsx", import.meta.url), "utf8");
  const request = await readFile(new URL("../app/PortalReturnApproval.tsx", import.meta.url), "utf8");
  assert.match(clinicSource, /return appointmentOptions\(appointment, <>[\s\S]*?Editar<\/button>[\s\S]*?Cancelar<\/button>[\s\S]*?Excluir<\/button>[\s\S]*?<\/>\);/);
  assert.match(menu, /popoverTarget=\{id\}/);
  assert.match(menu, /popover="auto"/);
  assert.match(request, /createPortal\(<dialog[\s\S]*?<\/dialog>, document.body\)/);
});

test("authorized return status is displayed inside the consultation actions", () => {
  assert.equal((clinicSource.match(/Retorno autorizado pela clínica/g) || []).length, 1);
  assert.match(clinicSource, /const requestReturn = !authorizedReturn && mayRequestLateReturn\(appointment\)/);
  assert.match(clinicSource, /<AppointmentActionsMenu[^\n]+>\s*\{authorizedReturn && <div[^>]+><Status tone="green">Retorno autorizado pela clínica/);
});


test("patient-made bookings show their origin only inside the consultation menu", () => {
  assert.equal((clinicSource.match(/Agendado pelo Paciente/g) || []).length, 1);
  assert.match(clinicSource, /const patientBooking = appointment.publicBooking === true/);
  assert.match(clinicSource, /\{patientBooking && <div[^>]+><Status tone="blue">Agendado pelo Paciente/);
  assert.match(clinicSource, /if \(!patientBooking && !authorizedReturn && !requestReturn && !actions\) return null/);
});

test("return review keeps the justification in a dialog and review actions in the row menu", async () => {
  const source = await readFile(new URL("../app/PortalReturnApproval.tsx", import.meta.url), "utf8");
  const review = source.slice(source.indexOf("export function PortalReturnReview"));
  assert.match(review, /<AppointmentActionsMenu[^\n]+>\s*<button[^\n]+>Ver justificativa<\/button>[\s\S]*?Autorizar retorno[\s\S]*?<\/AppointmentActionsMenu>/);
  assert.match(review, /<dialog ref=\{reasonDialog\}[\s\S]+\{selectedReason.reason\}/);
  assert.doesNotMatch(review, /\{item.reason\}/);
});

test("return justification uses a dedicated centered dialog with a scrollable reading area", async () => {
  const source = await readFile(new URL("../app/PortalReturnApproval.tsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../app/test-flow.css", import.meta.url), "utf8");
  assert.match(source, /ref=\{reasonDialog\} className="portal-return-dialog portal-return-reason-dialog"/);
  assert.match(styles, /\.portal-return-reason-dialog \{\s*position: fixed;\s*inset: 0;\s*margin: auto;/);
  assert.match(styles, /\.portal-return-reason-dialog\[open\] \{\s*display: flex;\s*flex-direction: column;/);
  assert.match(styles, /\.portal-return-reason \{\s*min-height: 0;\s*overflow: auto;/);
});
