export const portalPhoneRequiredMessage =
  "Atualize seu telefone em Minha área antes de concluir o agendamento.";

export function validPortalPhone(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const phone = value.trim();
  const digitCount = phone.replace(/\D/g, "").length;
  return /^\+?[\d(). -]+$/.test(phone) && phone.length <= 25 &&
    digitCount >= 10 && digitCount <= 15
    ? phone : null;
}
