import type { ApplicationRole } from "./user-role";

export type ProfessionalAccessRecord = {
  name: string;
  email?: string;
  active?: boolean;
  isDoctor?: boolean;
  clinicRole?: string;
  serviceProvided?: string;
  council?: string;
  registration?: string;
  specialty?: string;
};

export type UserIdentity = {
  name: string;
  email?: string;
  role?: ApplicationRole;
};

export const normalizeEmail = (value = "") => value.trim().toLocaleLowerCase("pt-BR");

export const normalizePersonName = (value = "") => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLocaleLowerCase("pt-BR")
  .replace(/\b(?:dr|dra|doutor|doutora)\.?\b/g, " ")
  .replace(/[^a-z0-9]+/g, " ")
  .trim()
  .replace(/\s+/g, " ");

export const professionalNameMatches = (left: string, right: string) => {
  const leftName = normalizePersonName(left);
  const rightName = normalizePersonName(right);
  if (!leftName || !rightName) return false;
  if (leftName === rightName) return true;

  const leftParts = leftName.split(" ");
  const rightParts = rightName.split(" ");
  if (leftParts.length < 2 || rightParts.length < 2 || leftParts[0] !== rightParts[0]) return false;

  const [shorter, longer] = leftParts.length <= rightParts.length
    ? [leftParts, rightParts]
    : [rightParts, leftParts];
  let nextLongerIndex = 0;
  return shorter.every(part => {
    const matchingIndex = longer.indexOf(part, nextLongerIndex);
    if (matchingIndex < 0) return false;
    nextLongerIndex = matchingIndex + 1;
    return true;
  });
};

export function registeredProfessionalNames(professionals: readonly ProfessionalAccessRecord[]) {
  const names = new Map<string, string>();
  for (const { name } of professionals) {
    const key = normalizePersonName(name);
    if (key && key !== "profissional nao informado" && !names.has(key)) names.set(key, name.trim());
  }
  return [...names.values()].sort((left, right) => left.localeCompare(right, "pt-BR"));
}

export function registeredProfessionalName(name: string, registeredNames: readonly string[]) {
  const normalized = normalizePersonName(name);
  const exact = registeredNames.find(candidate => normalizePersonName(candidate) === normalized);
  if (exact) return exact;
  const matches = registeredNames.filter(candidate => professionalNameMatches(name, candidate));
  return matches.length === 1 ? matches[0] : undefined;
}

export const professionalMatchesIdentity = (
  professional: ProfessionalAccessRecord,
  user: UserIdentity,
) => {
  const professionalEmail = normalizeEmail(professional.email);
  const userEmail = normalizeEmail(user.email);
  return Boolean(professionalEmail && userEmail && professionalEmail === userEmail) ||
    professionalNameMatches(professional.name, user.name);
};

export const isMedicalProfessional = (professional?: ProfessionalAccessRecord | null) =>
  Boolean(
    professional?.active !== false &&
    professional?.isDoctor === true,
  );

export const professionalHasRegisteredCrm = (professional?: ProfessionalAccessRecord | null) =>
  Boolean(
    isMedicalProfessional(professional) &&
    /\d/.test(professional?.registration || ""),
  );

const normalizedSpecialty = (professional?: ProfessionalAccessRecord | null) =>
  (professional?.specialty || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");

export const isPsychologistProfessional = (professional?: ProfessionalAccessRecord | null) =>
  Boolean(
    professional?.active !== false &&
    (/\bCRP(?:\b|\/)/i.test(professional?.council || "") || /\bpsicolog/.test(normalizedSpecialty(professional))),
  );

export const isEstheticianProfessional = (professional?: ProfessionalAccessRecord | null) =>
  Boolean(
    professional?.active !== false &&
    professional?.isDoctor !== true &&
    /\bestetic/.test(normalizedSpecialty(professional)),
  );

export type MedicalRecordAccessScope = "all" | "assigned" | "none";

export const medicalRecordAccessScope = (
  professional?: ProfessionalAccessRecord | null,
): MedicalRecordAccessScope => {
  if (isMedicalProfessional(professional) || isPsychologistProfessional(professional)) return "all";
  if (isEstheticianProfessional(professional)) return "assigned";
  return "none";
};

export const medicalRecordAccessScopeForRole = (
  professional: ProfessionalAccessRecord | null | undefined,
  role: UserIdentity["role"],
): MedicalRecordAccessScope => {
  if (role === "Master") return "all";
  if (role === "Usuário" || role === "Marketing") return "none";
  const scope = medicalRecordAccessScope(professional);
  if (scope !== "assigned") return scope;
  return role === "Profissional" ? "assigned" : "none";
};

export const professionalCanAccessMedicalRecord = (
  professional: ProfessionalAccessRecord | null | undefined,
  assignedProfessionalName: string,
  role?: UserIdentity["role"],
) => {
  const scope = role
    ? medicalRecordAccessScopeForRole(professional, role)
    : medicalRecordAccessScope(professional);
  if (scope === "all") return true;
  return Boolean(
    scope === "assigned" &&
    professional &&
    professionalNameMatches(assignedProfessionalName, professional.name),
  );
};

export const professionalMayAttend = (
  professional: ProfessionalAccessRecord | null | undefined,
  assignedProfessionalName: string,
  role?: UserIdentity["role"],
) => role === "Master" || Boolean(
  (role
    ? medicalRecordAccessScopeForRole(professional, role)
    : medicalRecordAccessScope(professional)) !== "none" &&
  professional &&
  professionalNameMatches(assignedProfessionalName, professional.name),
);
