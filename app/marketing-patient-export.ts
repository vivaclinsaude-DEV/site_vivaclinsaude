import { normalizeLookupValue } from "./appointment-normalization";
import { buildClinicWorkbook } from "./database-backup-xlsx";
import { patientAgeAt } from "./patient-age";

export const canExportMarketingPatients = (role: string) =>
  ["Master", "Administrador", "Marketing"].includes(role);

export function marketingExportFilters(params: URLSearchParams) {
  const region = (params.get("region") ?? "").trim();
  const city = (params.get("city") ?? "").trim();
  const authorization = params.get("authorization") ?? "authorized";
  const min = params.get("min") || "";
  const max = params.get("max") || "";
  if (region.length > 100 || city.length > 100 || !["authorized", "unauthorized", "all"].includes(authorization) ||
      [min, max].some(value => value !== "" && (!/^\d{1,3}$/.test(value) || Number(value) > 130)) ||
      (min !== "" && max !== "" && Number(min) > Number(max))) return;
  return { region, city, authorization, min, max };
}

export function marketingPatientWorkbook(
  patients: readonly Record<string, unknown>[], filters: NonNullable<ReturnType<typeof marketingExportFilters>>,
  date: string, timestamp: string,
) {
  const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
  const rows = patients.flatMap(patient => {
    const name = text(patient.name);
    const region = text(patient.neighborhood);
    const city = text(patient.city);
    const age = patientAgeAt(text(patient.birthDate), date);
    const authorized = patient.marketingCampaignContact === true;
    if (!name || patient.active === false ||
        (filters.region && !normalizeLookupValue(region).includes(normalizeLookupValue(filters.region))) ||
        (filters.city && !normalizeLookupValue(city).includes(normalizeLookupValue(filters.city))) ||
        (filters.authorization !== "all" && (filters.authorization === "authorized") !== authorized) ||
        (filters.min !== "" && (age === null || age < Number(filters.min))) ||
        (filters.max !== "" && (age === null || age > Number(filters.max)))) return [];
    return [[name, authorized ? text(patient.phone) : "", region, city, age ?? "",
      authorized ? "Autorizado" : "Sem autorização"]];
  });
  return {
    count: rows.length,
    bytes: buildClinicWorkbook([{ name: "Pacientes", title: "Exportação de pacientes",
      headers: ["Nome completo", "Telefone", "Bairro ou região", "Município", "Idade", "Autorização de contato"], rows }],
    { title: "Exportação de pacientes", creator: "Vivaclin", createdAt: timestamp, description: "Contatos de marketing autorizados" }),
  };
}
