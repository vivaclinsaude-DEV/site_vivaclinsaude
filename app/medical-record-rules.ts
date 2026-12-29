export const mayEditCurrentMedicalEvolution = (appointmentStatus: string) =>
  appointmentStatus === "Em atendimento";

export const mayEditMedicalEvolution = (
  appointmentStatus: string,
  editor: { role?: string; isDoctor?: boolean } = {},
) => editor.role === "Master" || mayEditCurrentMedicalEvolution(appointmentStatus) ||
  (editor.role === "Administrador" && editor.isDoctor === true);

export const mayRegisterNewMedicalEvolution = (appointmentStatus: string) =>
  !mayEditCurrentMedicalEvolution(appointmentStatus);

export const mayFinalizeHistoricalConsultation = (role: string, date: string, status: string) =>
  role === "Master" && /^\d{4}-\d{2}-\d{2}$/.test(date) && date < "2026-11-18" &&
  ["Agendada", "Aguardando Chegar", "Aguardando Atendimento"].includes(status);
