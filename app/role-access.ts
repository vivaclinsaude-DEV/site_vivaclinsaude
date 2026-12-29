import { normalizeInventoryClinicFunction } from "./inventory-state";

import type { ApplicationRole } from "./user-role";
export type { ApplicationRole } from "./user-role";

export type ApplicationView =
  | "Painel Vivaclin"
  | "Fila de Atendimento"
  | "Prontuários"
  | "Agenda do Dia"
  | "Check-in"
  | "Confirmar Presença"
  | "Retornos"
  | "Histórico"
  | "Consultas"
  | "Pacientes"
  | "Financeiro"
  | "Procedimentos e Exames"
  | "Almoxarifado"
  | "Estoque de Materiais"
  | "Mapa de Carga"
  | "Pendências de Pagamento"
  | "Bloquear Agenda"
  | "Configurações"
  | "Estatísticas de Marketing"
  | "Usuários"
  | "Auditoria"
  | "Manual do Sistema";

export type MedicalRecordScope = "all" | "assigned" | "none";

type RoleAccessContext = {
  role: ApplicationRole;
  active: boolean;
  medicalRecordScope: MedicalRecordScope;
  clinicFunction?: unknown;
  canRegisterExternalConsultations?: boolean;
};

export function roleCanAccessView(
  view: ApplicationView,
  { role, active, medicalRecordScope, clinicFunction, canRegisterExternalConsultations }: RoleAccessContext,
) {
  if (!active) return false;
  if (role === "Master") return true;

  if (role === "Marketing") return view === "Estatísticas de Marketing";
  if (view === "Estatísticas de Marketing") return role === "Administrador" || role === "Gerente";

  const inventoryFunction = normalizeInventoryClinicFunction(clinicFunction);
  if (role === "Profissional" && inventoryFunction) {
    if (view === "Manual do Sistema") return true;
    if (inventoryFunction === "Almoxarifado") {
      return view === "Almoxarifado" || view === "Estoque de Materiais" || view === "Mapa de Carga";
    }
    if (inventoryFunction === "Farmácia") {
      return view === "Procedimentos e Exames" || view === "Estoque de Materiais";
    }
    return view === "Procedimentos e Exames";
  }

  if (role === "Profissional") {
    return view === "Manual do Sistema" ||
      view === "Fila de Atendimento" ||
      ((view === "Consultas" || view === "Financeiro" || view === "Check-in") && canRegisterExternalConsultations === true) ||
      view === "Procedimentos e Exames" ||
      (view === "Prontuários" && medicalRecordScope !== "none") ||
      (view === "Pacientes" && medicalRecordScope === "assigned");
  }

  if (view === "Prontuários") return role !== "Usuário" && medicalRecordScope !== "none";
  if (view === "Financeiro" && role === "Usuário") return false;
  if (view === "Procedimentos e Exames") return true;
  if (view === "Almoxarifado" || view === "Estoque de Materiais" || view === "Mapa de Carga") {
    return role === "Administrador" || role === "Gerente";
  }
  if (view === "Configurações" || view === "Auditoria") return role === "Administrador";
  if (view === "Usuários") return role === "Administrador" || role === "Gerente";
  return true;
}

export function defaultViewForRole({ role, active, clinicFunction }: Pick<RoleAccessContext, "role" | "active" | "clinicFunction">): ApplicationView | null {
  if (!active) return null;
  if (role === "Marketing") return "Estatísticas de Marketing";
  const inventoryFunction = normalizeInventoryClinicFunction(clinicFunction);
  if (role === "Profissional" && inventoryFunction === "Almoxarifado") return "Almoxarifado";
  if (role === "Profissional" && inventoryFunction) return "Procedimentos e Exames";
  return role === "Profissional" ? "Fila de Atendimento" : "Painel Vivaclin";
}

export function roleCanUseGlobalSearch({ role, active, clinicFunction }: Pick<RoleAccessContext, "role" | "active" | "clinicFunction">) {
  if (role === "Master") return active;
  return active && role !== "Profissional" && role !== "Marketing" && !normalizeInventoryClinicFunction(clinicFunction);
}

export function roleCanScheduleAppointments({ role, active, clinicFunction }: Pick<RoleAccessContext, "role" | "active" | "clinicFunction">) {
  if (role === "Master") return active;
  if (!active || normalizeInventoryClinicFunction(clinicFunction)) return false;
  return role === "Administrador" || role === "Gerente" || role === "Usuário";
}
