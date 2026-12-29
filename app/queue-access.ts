import { isAdministrativeRole, type ApplicationRole } from "./user-role";

export type QueueAccessRole = ApplicationRole;

const normalizeQueueValue = (value = "") => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLocaleLowerCase("pt-BR")
  .replace(/[^a-z0-9]+/g, " ")
  .trim()
  .replace(/\s+/g, " ");

const normalizeQueueProfessionalName = (value = "") => normalizeQueueValue(value)
  .replace(/\b(?:dr|dra|doutor|doutora)\b/g, " ")
  .trim()
  .replace(/\s+/g, " ");

const queueProfessionalNamesMatch = (left: string, right: string) => {
  const leftName = normalizeQueueProfessionalName(left);
  const rightName = normalizeQueueProfessionalName(right);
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

export const queueRoleCanFilterAllSchedules = (role: QueueAccessRole) =>
  isAdministrativeRole(role) || role === "Gerente" || role === "Usuário";

export function queueAppointmentMatchesAccess({
  role,
  assignedProfessional,
  specialty,
  activeProfessionalName,
  selectedProfessional,
  selectedSpecialty,
}: {
  role: QueueAccessRole;
  assignedProfessional: string;
  specialty: string;
  activeProfessionalName?: string;
  selectedProfessional?: string;
  selectedSpecialty?: string;
}) {
  if (role === "Profissional") {
    return Boolean(
      activeProfessionalName &&
      queueProfessionalNamesMatch(assignedProfessional, activeProfessionalName),
    );
  }

  if (!queueRoleCanFilterAllSchedules(role)) return false;

  const matchesProfessional = !selectedProfessional ||
    queueProfessionalNamesMatch(assignedProfessional, selectedProfessional);
  const matchesSpecialty = !selectedSpecialty ||
    normalizeQueueValue(specialty) === normalizeQueueValue(selectedSpecialty);
  return matchesProfessional && matchesSpecialty;
}
