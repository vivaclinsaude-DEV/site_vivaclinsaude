const defaultClinicText = {
  name: "Vivaclin Saúde",
  legalName: "",
  cnpj: "",
  address: "Rua Sete de Setembro, nº 863, CX1, Nacional — Contagem/MG",
  city: "Contagem",
  postalCode: "",
  phone: "(31) 92009-0831",
  email: "",
};

export const defaultClinicDetails = { ...defaultClinicText, portalAppointmentNoticeHours: 12, portalBookingWindowDays: 30 };
export const isPortalAppointmentNoticeHours = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

export function readPortalAppointmentNoticeHours(value: unknown) {
  const hours = value && typeof value === "object" && "portalAppointmentNoticeHours" in value
    ? value.portalAppointmentNoticeHours : undefined;
  return isPortalAppointmentNoticeHours(hours) ? hours : defaultClinicDetails.portalAppointmentNoticeHours;
}

export const isPortalBookingWindowDays = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 365;

export function readPortalBookingWindowDays(value: unknown) {
  const days = value && typeof value === "object" && "portalBookingWindowDays" in value
    ? value.portalBookingWindowDays : undefined;
  return isPortalBookingWindowDays(days) ? days : defaultClinicDetails.portalBookingWindowDays;
}

export type ClinicDetails = typeof defaultClinicDetails;

export function normalizeClinicDetails(value: unknown): ClinicDetails {
  const fields = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const details = { ...defaultClinicDetails, portalAppointmentNoticeHours: readPortalAppointmentNoticeHours(fields), portalBookingWindowDays: readPortalBookingWindowDays(fields) };
  for (const key of Object.keys(defaultClinicText) as (keyof typeof defaultClinicText)[]) {
    const field = fields[key];
    if (typeof field === "string") details[key] = field.trim().slice(0, key === "address" ? 300 : 160);
  }
  const cnpj = details.cnpj.toUpperCase().replace(/[.\/\s-]/g, "");
  if (/^[A-Z0-9]{12}\d{2}$/.test(cnpj)) {
    details.cnpj = cnpj.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, "$1.$2.$3/$4-$5");
  }
  return details;
}

export function clinicDetailsError(details: ClinicDetails) {
  if (!details.name) return "Informe o nome da clínica.";
  if (details.cnpj && !/^[A-Z0-9]{2}\.[A-Z0-9]{3}\.[A-Z0-9]{3}\/[A-Z0-9]{4}-\d{2}$/.test(details.cnpj)) {
    return "Informe um CNPJ com 14 caracteres no formato 00.000.000/0000-00.";
  }
  return "";
}
