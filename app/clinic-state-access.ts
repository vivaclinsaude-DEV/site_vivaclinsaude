import { isAdministrativeRole } from "./user-role";
import type { AuthenticatedUser } from "./auth-server";
import { normalizeInventoryClinicFunction } from "./inventory-state";

type ClinicState = Record<string, unknown>;

const operationalKeys = new Set([
  "appointments", "appointmentScheduleChanges", "patients", "scheduleBlocks", "administrativeAudits",
]);
const clinicalKeys = new Set(["appointments", "patients", "savedMedicalNotes", "medicalEvolutions", "medicalPrescriptions", "prescriptionSpecialties", "medicalAudits"]);
const inventoryKeys = new Set(["inventoryMaterials", "inventoryMovements", "inventoryPriceAdjustments", "inventoryRequests", "loadMapAssets", "administrativeAudits"]);
const managementKeys = new Set([
  ...operationalKeys, "professionals", "users", "inventoryMaterials", "inventoryMovements", "inventoryPriceAdjustments", "inventoryRequests", "loadMapAssets",
  "savedMedicalNotes", "medicalEvolutions", "medicalPrescriptions", "prescriptionSpecialties", "medicalAudits",
]);

const changedKeys = (current: ClinicState, incoming: ClinicState) => Object.keys(incoming)
  .filter(key => JSON.stringify(current[key]) !== JSON.stringify(incoming[key]));

const currentUserClinicFunction = (state: ClinicState, user: AuthenticatedUser) => {
  if (!Array.isArray(state.users)) return undefined;
  const account = state.users.find(value => value && typeof value === "object" &&
    String((value as Record<string, unknown>).email || "").toLocaleLowerCase("pt-BR") === user.username.toLocaleLowerCase("pt-BR"));
  return account && typeof account === "object"
    ? normalizeInventoryClinicFunction((account as Record<string, unknown>).clinicFunction || (account as Record<string, unknown>).role)
    : undefined;
};

const administrativeAuditIsAppendOnly = (current: unknown, incoming: unknown) => {
  if (!current || !incoming || typeof current !== "object" || typeof incoming !== "object" || Array.isArray(current) || Array.isArray(incoming)) return true;
  return Object.entries(current as Record<string, unknown>).every(([section, records]) =>
    !Array.isArray(records) || (Array.isArray((incoming as Record<string, unknown>)[section]) && records.every(record =>
      ((incoming as Record<string, unknown>)[section] as unknown[]).some(candidate => JSON.stringify(candidate) === JSON.stringify(record))
    ))
  );
};

export function clinicStateWriteIsAuthorized(current: ClinicState, incoming: ClinicState, user: AuthenticatedUser) {
  if (isAdministrativeRole(user.role)) return true;
  if (user.role === "Marketing") return false;
  const keys = changedKeys(current, incoming);
  const clinicFunction = currentUserClinicFunction(current, user);
  const allowed = user.role === "Gerente"
    ? managementKeys
    : user.role === "Usuário"
      ? operationalKeys
      : clinicFunction
        ? inventoryKeys
        : clinicalKeys;
  if (!keys.every(key => allowed.has(key))) return false;
  return !keys.includes("administrativeAudits") || administrativeAuditIsAppendOnly(current.administrativeAudits, incoming.administrativeAudits);
}
