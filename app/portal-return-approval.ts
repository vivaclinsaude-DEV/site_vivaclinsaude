import type { ApplicationRole } from "./user-role";

export const portalReturnApprovalTitle = "Retorno fora do prazo autorizado pela gestão";

export const canApprovePortalReturn = (role: ApplicationRole) =>
  role === "Gerente" || role === "Master" || role === "Administrador";

export const canRequestPortalReturn = (role: ApplicationRole) => role === "Usuário";

export type PortalReturnRequest = {
  key: string;
  patient: string;
  detail: string;
  date: string;
  time: string;
  reason: string;
  requestedBy: string;
  requestedAt: string;
  rescheduleKey?: string;
  rescheduleDate?: string;
  rescheduleTime?: string;
};
