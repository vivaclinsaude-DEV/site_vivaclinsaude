import {
  medicalRecordAccessScopeForRole,
  professionalCanAccessMedicalRecord,
  professionalMatchesIdentity,
  professionalNameMatches,
  professionalHasRegisteredCrm,
  type ProfessionalAccessRecord,
  type UserIdentity,
} from "./professional-access";
import {
  legacyMedicalRecordStorageKey,
  medicalRecordStorageKey,
  type MedicalRecordAppointmentIdentity,
} from "./medical-record-storage";

type ClinicalState = Record<string, unknown>;
type ClinicalAudit = { consultationKey?: unknown; [key: string]: unknown };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));

const isAppointment = (value: unknown): value is MedicalRecordAppointmentIdentity =>
  Boolean(
    isRecord(value) &&
    typeof value.date === "string" &&
    typeof value.time === "string" &&
    typeof value.patient === "string" &&
    typeof value.detail === "string",
  );

const isProfessional = (value: unknown): value is ProfessionalAccessRecord =>
  Boolean(isRecord(value) && typeof value.name === "string");

const professionalFromDetail = (detail: string) => detail.split("•").pop()?.trim() || detail;

export const activeProfessionalForUser = (state: ClinicalState, user: UserIdentity) => {
  const professionals = Array.isArray(state.professionals)
    ? state.professionals.filter(isProfessional)
    : [];
  return professionals.find(professional =>
    professional.active !== false && professionalMatchesIdentity(professional, user)
  );
};

const allowedClinicalKeys = (
  state: ClinicalState,
  professional: ProfessionalAccessRecord | undefined,
  role: UserIdentity["role"],
) => {
  const appointments = Array.isArray(state.appointments)
    ? state.appointments.filter(isAppointment)
    : [];
  const keys = new Set<string>();
  for (const appointment of appointments) {
    if (!professionalCanAccessMedicalRecord(professional, professionalFromDetail(appointment.detail), role)) continue;
    keys.add(medicalRecordStorageKey(appointment));
    keys.add(legacyMedicalRecordStorageKey(appointment));
  }
  return keys;
};

const filterClinicalEntries = (value: unknown, allowedKeys: Set<string>) => {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(([key]) => allowedKeys.has(key)),
  );
};

const clinicalEntryBelongsTo = (value: unknown, professional: ProfessionalAccessRecord) => {
  if (!isRecord(value)) return false;
  const owner = typeof value.professionalName === "string"
    ? value.professionalName
    : typeof value.changedBy === "string"
      ? value.changedBy
      : "";
  return professionalNameMatches(owner, professional.name);
};

const isBaseNoteAudit = (value: unknown) =>
  isRecord(value) &&
  typeof value.action === "string" &&
  value.action.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").includes("alteracao no prontuario");

const filterOwnedEvolutionEntries = (
  value: unknown,
  allowedKeys: Set<string>,
  professional: ProfessionalAccessRecord,
) => {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key, evolutions]) => allowedKeys.has(key) && Array.isArray(evolutions))
      .map(([key, evolutions]) => [
        key,
        (evolutions as unknown[]).filter(evolution => clinicalEntryBelongsTo(evolution, professional)),
      ])
      .filter(([, evolutions]) => (evolutions as unknown[]).length > 0),
  );
};

const prescriptionWriteKeys = (state: ClinicalState) => {
  const appointments = Array.isArray(state.appointments) ? state.appointments.filter(isAppointment) : [];
  const keys = new Set<string>();
  for (const appointment of appointments) {
    keys.add(medicalRecordStorageKey(appointment));
    keys.add(legacyMedicalRecordStorageKey(appointment));
  }
  return keys;
};

const prescriptionWriteIsAllowed = (
  current: unknown,
  incoming: unknown,
  professional: ProfessionalAccessRecord,
  activeKeys: Set<string>,
) => {
  if (!isRecord(incoming)) return true;
  const currentRecords = isRecord(current) ? current : {};
  return Object.entries(incoming).every(([key, value]) => {
    if (JSON.stringify(currentRecords[key]) === JSON.stringify(value)) return true;
    if (!activeKeys.has(key) || !Array.isArray(value)) return false;
    const previous = Array.isArray(currentRecords[key]) ? currentRecords[key] as unknown[] : [];
    if (!previous.every(record => value.some(candidate => JSON.stringify(candidate) === JSON.stringify(record)))) return false;
    return value.every(record => previous.some(candidate => JSON.stringify(candidate) === JSON.stringify(record)) ||
      (clinicalEntryBelongsTo(record, professional) && isRecord(record) && record.consultationKey === key));
  });
};

const prescriptionSpecialtyOwnerKey = (professional: ProfessionalAccessRecord) =>
  `${String(professional.council || "").trim().toLocaleUpperCase("pt-BR")}::${String(professional.registration || "").replace(/\s+/g, "").toLocaleUpperCase("pt-BR")}`;

const prescriptionSpecialtyWriteIsAllowed = (
  current: unknown,
  incoming: unknown,
  professional: ProfessionalAccessRecord,
) => {
  if (!isRecord(incoming)) return true;
  const currentCatalog = isRecord(current) ? current : {};
  const ownerKey = prescriptionSpecialtyOwnerKey(professional);
  return Object.entries(incoming).every(([key, value]) => {
    if (JSON.stringify(currentCatalog[key]) === JSON.stringify(value)) return true;
    return key === ownerKey && Array.isArray(value) && value.length <= 30 && value.every(item =>
      typeof item === "string" && item.trim().length > 0 && item.trim().length <= 160
    );
  });
};

function masterClinicalChangesAreAudited(current: ClinicalState, incoming: ClinicalState, actorName: string) {
  const previousAudits = new Map((Array.isArray(current.medicalAudits) ? current.medicalAudits : [])
    .filter(isRecord).map(audit => [audit.id, audit]));
  const auditKeys = new Set<string>();
  for (const audit of Array.isArray(incoming.medicalAudits) ? incoming.medicalAudits : []) {
    if (!isRecord(audit)) return false;
    const previous = previousAudits.get(audit.id);
    if (previous) {
      if (JSON.stringify(previous) !== JSON.stringify(audit)) return false;
      continue;
    }
    if (typeof audit.id !== "number" || typeof audit.consultationKey !== "string" ||
        audit.changedBy !== actorName || audit.userName !== actorName || typeof audit.action !== "string") return false;
    auditKeys.add(audit.consultationKey);
  }
  for (const field of ["savedMedicalNotes", "medicalEvolutions"] as const) {
    const next = incoming[field];
    if (!isRecord(next)) continue;
    const before = current[field];
    const existing = isRecord(before) ? before : {};
    for (const [key, value] of Object.entries(next)) {
      if (JSON.stringify(existing[key]) === JSON.stringify(value)) continue;
      if (!auditKeys.has(key)) return false;
      if (field === "savedMedicalNotes" && (typeof value !== "string" || !value.trim())) return false;
      const previous = existing[key];
      if (field !== "medicalEvolutions") continue;
      if (!Array.isArray(value) || !value.every(isRecord)) return false;
      if (Array.isArray(previous) && !previous.every((entry, index) => {
        const revised = value[index];
        return isRecord(entry) && isRecord(revised) && revised.professionalName === entry.professionalName &&
          revised.timestamp === entry.timestamp && revised.council === entry.council &&
          revised.registration === entry.registration && revised.specialty === entry.specialty;
      })) return false;
    }
  }
  return true;
}

export function restrictClinicalRecordState(state: ClinicalState, user: UserIdentity) {
  const professional = activeProfessionalForUser(state, user);
  if (user.role === "Master" && !professional) return { ...state, prescriptionSpecialties: {} };
  const scope = medicalRecordAccessScopeForRole(professional, user.role);
  if (scope === "all" && professional) {
    const ownerKey = prescriptionSpecialtyOwnerKey(professional);
    const catalog = isRecord(state.prescriptionSpecialties) && Array.isArray(state.prescriptionSpecialties[ownerKey])
      ? { [ownerKey]: state.prescriptionSpecialties[ownerKey] }
      : {};
    return { ...state, prescriptionSpecialties: catalog };
  }
  if (scope === "none" || !professional) {
    return { ...state, savedMedicalNotes: {}, medicalEvolutions: {}, medicalPrescriptions: {}, prescriptionSpecialties: {}, medicalAudits: [] };
  }

  const allowedKeys = allowedClinicalKeys(state, professional, user.role);
  const ownedAudits = Array.isArray(state.medicalAudits)
    ? state.medicalAudits.filter((audit): audit is ClinicalAudit =>
        isRecord(audit) &&
        typeof audit.consultationKey === "string" &&
        allowedKeys.has(audit.consultationKey) &&
        clinicalEntryBelongsTo(audit, professional)
      )
    : [];
  const ownedBaseNoteKeys = new Set(
    ownedAudits
      .filter(isBaseNoteAudit)
      .map(audit => audit.consultationKey)
      .filter((key): key is string => typeof key === "string"),
  );
  return {
    ...state,
    savedMedicalNotes: filterClinicalEntries(state.savedMedicalNotes, ownedBaseNoteKeys),
    medicalEvolutions: filterOwnedEvolutionEntries(state.medicalEvolutions, allowedKeys, professional),
    medicalPrescriptions: {},
    prescriptionSpecialties: {},
    medicalAudits: ownedAudits,
  };
}

export function clinicalRecordWriteIsAuthorized(
  currentState: ClinicalState,
  incomingState: ClinicalState,
  user: UserIdentity,
) {
  const hasClinicalWrite = isRecord(incomingState.savedMedicalNotes) ||
    isRecord(incomingState.medicalEvolutions) ||
    isRecord(incomingState.medicalPrescriptions) ||
    isRecord(incomingState.prescriptionSpecialties) ||
    Array.isArray(incomingState.medicalAudits);
  if (!hasClinicalWrite) return true;

  const professional = activeProfessionalForUser(currentState, user);
  const scope = medicalRecordAccessScopeForRole(professional, user.role);
  if (scope === "none" || (!professional && user.role !== "Master")) return false;

  const prescriptionAllowed = !isRecord(incomingState.medicalPrescriptions) || (
    professional?.isDoctor === true &&
    professionalHasRegisteredCrm(professional) &&
    prescriptionWriteIsAllowed(
      currentState.medicalPrescriptions,
      incomingState.medicalPrescriptions,
      professional,
      prescriptionWriteKeys(currentState),
    )
  );
  const prescriptionSpecialtiesAllowed = !isRecord(incomingState.prescriptionSpecialties) || (
    professional?.isDoctor === true &&
    professionalHasRegisteredCrm(professional) &&
    prescriptionSpecialtyWriteIsAllowed(
      currentState.prescriptionSpecialties,
      incomingState.prescriptionSpecialties,
      professional,
    )
  );
  if (user.role === "Master") {
    return prescriptionAllowed && prescriptionSpecialtiesAllowed && masterClinicalChangesAreAudited(currentState, incomingState, user.name);
  }
  if (scope === "all") return prescriptionAllowed && prescriptionSpecialtiesAllowed;
  if (!professional) return false;

  const allowedKeys = allowedClinicalKeys(currentState, professional, user.role);
  const auditsAreAllowed = (value: unknown) =>
    !Array.isArray(value) || value.every(audit =>
      isRecord(audit) &&
      typeof audit.consultationKey === "string" &&
      allowedKeys.has(audit.consultationKey) &&
      clinicalEntryBelongsTo(audit, professional)
    );
  const incomingAudits = Array.isArray(incomingState.medicalAudits)
    ? incomingState.medicalAudits
    : [];
  const ownedBaseNoteKeys = new Set(
    incomingAudits
      .filter(audit => clinicalEntryBelongsTo(audit, professional) && isBaseNoteAudit(audit))
      .map(audit => isRecord(audit) ? audit.consultationKey : undefined)
      .filter((key): key is string => typeof key === "string"),
  );
  const notesAreAllowed = (value: unknown) =>
    !isRecord(value) || Object.keys(value).every(key => allowedKeys.has(key) && ownedBaseNoteKeys.has(key));
  const evolutionsAreAllowed = (value: unknown) =>
    !isRecord(value) || Object.entries(value).every(([key, evolutions]) =>
      allowedKeys.has(key) &&
      Array.isArray(evolutions) &&
      evolutions.every(evolution => clinicalEntryBelongsTo(evolution, professional))
    );

  return notesAreAllowed(incomingState.savedMedicalNotes) &&
    evolutionsAreAllowed(incomingState.medicalEvolutions) &&
    prescriptionAllowed &&
    prescriptionSpecialtiesAllowed &&
    auditsAreAllowed(incomingState.medicalAudits);
}
