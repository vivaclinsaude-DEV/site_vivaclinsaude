export type PersistedAppointmentIdentity = {
  id?: number;
  date: string;
  time: string;
  patient: string;
  detail: string;
  status?: string;
};

const normalizeStateValue = (value: string) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .trim()
  .replace(/\s+/g, " ")
  .toLocaleLowerCase("pt-BR");

const appointmentStateKey = (appointment: PersistedAppointmentIdentity) => [
  appointment.date,
  appointment.time.slice(0, 5),
  normalizeStateValue(appointment.patient),
  normalizeStateValue(appointment.detail),
].join("::");

const appointmentStatusPriority = (status: string | undefined) => {
  const value = normalizeStateValue(status || "Agendada");
  if (value.includes("finaliz") || value.includes("realiz") || value === "atendido") return 100;
  if (value.includes("falt") || value.startsWith("cancelad") || value.startsWith("desmarcad")) return 90;
  if (value.includes("em atendimento")) return 80;
  if (value.includes("aguardando atendimento") || value.includes("check-in") || value.includes("check in")) return 60;
  if (value.includes("aguardando chegar") || value.includes("confirmad")) return 40;
  return 20;
};

const deduplicatePersistedAppointments = <T extends PersistedAppointmentIdentity>(items: readonly T[]) => {
  const unique = new Map<string, T>();
  for (const appointment of items) {
    const key = appointmentStateKey(appointment);
    const existing = unique.get(key);
    if (!existing) {
      unique.set(key, appointment);
      continue;
    }
    const candidateIsNewer = Number(appointment.id ?? -1) > Number(existing.id ?? -1);
    const newest = candidateIsNewer ? appointment : existing;
    const oldest = candidateIsNewer ? existing : appointment;
    const statusOwner = appointmentStatusPriority(appointment.status) > appointmentStatusPriority(existing.status) ? appointment : existing;
    unique.set(key, { ...oldest, ...newest, status: statusOwner.status } as T);
  }
  return Array.from(unique.values());
};

export type PatientIdentity = {
  id?: string;
  name: string;
  cpf?: string;
};

const patientIdentityKey = (patient: PatientIdentity) => {
  if (patient.id) return `id:${patient.id}`;
  const normalizedCpf = String(patient.cpf || "").replace(/\D/g, "");
  return normalizedCpf.length >= 11
    ? `cpf:${normalizedCpf}`
    : `nome:${normalizeStateValue(patient.name)}`;
};

export function mergePatientsWithPersistedState<T extends PatientIdentity>(
  structuredPatients: readonly T[],
  persistedPatients: readonly T[],
) {
  const merged = new Map<string, T>();
  const structuredKeysByLegacy = new Map<string, string[]>();
  for (const patient of structuredPatients) {
    const key = patientIdentityKey(patient);
    const legacyKey = patientIdentityKey({ name: patient.name, cpf: patient.cpf });
    merged.set(key, patient);
    const candidates = structuredKeysByLegacy.get(legacyKey) ?? [];
    candidates.push(key);
    structuredKeysByLegacy.set(legacyKey, candidates);
  }
  for (const patient of persistedPatients) {
    const key = patientIdentityKey(patient);
    const legacyKey = patientIdentityKey({ name: patient.name, cpf: patient.cpf });
    const candidates = structuredKeysByLegacy.get(legacyKey) ?? [];
    const structuredKey = merged.has(key) ? key : candidates.length === 1 ? candidates[0] : key;
    const structuredPatient = merged.get(structuredKey);
    if (structuredKey !== key) merged.delete(structuredKey);
    merged.set(key, structuredPatient ? { ...structuredPatient, ...patient, id: patient.id || structuredPatient.id } : patient);
  }
  return Array.from(merged.values()).sort((left, right) => left.name.localeCompare(right.name, "pt-BR"));
}

export function mergeAppointmentsWithPersistedState<T extends PersistedAppointmentIdentity>(
  structuredAppointments: readonly T[],
  persistedAppointments: readonly T[],
) {
  const persistedById = new Map(
    persistedAppointments
      .filter(appointment => Number.isFinite(Number(appointment.id)))
      .map(appointment => [Number(appointment.id), appointment] as const),
  );
  const structuredWithSavedChanges = structuredAppointments.map(appointment => {
    if (!Number.isFinite(Number(appointment.id))) return appointment;
    const persistedAppointment = persistedById.get(Number(appointment.id));
    if (!persistedAppointment) return appointment;

    // The structured consultation row owns the operational workflow. Keep
    // snapshot-only metadata, but never let a stale snapshot restore an older
    // status (for example, move a finalized consultation back to check-in).
    return { ...persistedAppointment, ...appointment } as T;
  });
  const structuredIds = new Set(
    structuredAppointments
      .filter(appointment => Number.isFinite(Number(appointment.id)))
      .map(appointment => Number(appointment.id)),
  );
  const persistedOnly = persistedAppointments.filter(appointment =>
    !Number.isFinite(Number(appointment.id)) || !structuredIds.has(Number(appointment.id)),
  );
  return deduplicatePersistedAppointments([...structuredWithSavedChanges, ...persistedOnly]);
}

export type ProfessionalIdentity = { id?: number; name?: string; email?: string; specialty?: string; council?: string; registration?: string; isDoctor?: boolean };

export function mergeProfessionalSpecialties(...values: Array<string | null | undefined>) {
  const specialties = new Map<string, string>();
  for (const value of values) {
    for (const specialty of String(value || "").split(/\s*(?:,|•|\be\b)\s*/iu)) {
      const label = specialty.trim();
      if (label) specialties.set(normalizeStateValue(label), label);
    }
  }
  return Array.from(specialties.values()).join(" • ");
}

const professionalIdentityKeys = (professional: ProfessionalIdentity) => {
  const keys: string[] = [];
  if (Number.isFinite(Number(professional.id))) keys.push(`id:${Number(professional.id)}`);
  if (professional.email?.trim()) keys.push(`email:${normalizeStateValue(professional.email)}`);
  if (professional.name?.trim()) keys.push(`nome:${normalizeStateValue(professional.name)}`);
  return keys;
};

export function mergeProfessionalsWithPersistedState<T extends ProfessionalIdentity>(structuredProfessionals: readonly T[], persistedProfessionals: readonly T[]) {
  const persistedByIdentity = new Map<string, T>();
  for (const professional of persistedProfessionals) {
    for (const key of professionalIdentityKeys(professional)) persistedByIdentity.set(key, professional);
  }
  const consumed = new Set<T>();
  const mergedStructured = structuredProfessionals.map(structuredProfessional => {
    const persistedProfessional = professionalIdentityKeys(structuredProfessional)
      .map(key => persistedByIdentity.get(key))
      .find((professional): professional is T => Boolean(professional));
    if (!persistedProfessional) return structuredProfessional;
    consumed.add(persistedProfessional);
    const linked = (structuredProfessional.id != null && structuredProfessional.id === persistedProfessional.id) ||
      Boolean(structuredProfessional.email && persistedProfessional.email &&
        normalizeStateValue(structuredProfessional.email) === normalizeStateValue(persistedProfessional.email));
    return {
      ...structuredProfessional,
      ...persistedProfessional,
      id: structuredProfessional.id,
      name: persistedProfessional.name || structuredProfessional.name,
      email: structuredProfessional.email?.trim() || (linked ? persistedProfessional.email : ""),
      council: structuredProfessional.council?.trim() || (linked ? persistedProfessional.council : ""),
      registration: structuredProfessional.registration?.trim() || (linked ? persistedProfessional.registration : ""),
      isDoctor: structuredProfessional.isDoctor || (linked ? persistedProfessional.isDoctor : false),
      specialty: mergeProfessionalSpecialties(structuredProfessional.specialty, persistedProfessional.specialty),
    } as T;
  });
  return [...mergedStructured, ...persistedProfessionals.filter(professional => !consumed.has(professional))]
    .sort((left, right) => String(left.name || "").localeCompare(String(right.name || ""), "pt-BR"));
}
