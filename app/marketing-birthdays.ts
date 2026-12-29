import { isReceiptDate } from "./receipts-ledger";

const dayMs = 86_400_000;

export function birthdayPeriod(start: string, end: string) {
  return isReceiptDate(start) && isReceiptDate(end) && end >= start &&
    Date.parse(end) - Date.parse(start) < 366 * dayMs;
}

export function birthdayWeek(today: string, next = false) {
  const date = new Date(today);
  const monday = Date.parse(today) - ((date.getUTCDay() + 6) % 7) * dayMs + (next ? 7 * dayMs : 0);
  return { start: new Date(monday).toISOString().slice(0, 10), end: new Date(monday + 6 * dayMs).toISOString().slice(0, 10) };
}

export function marketingBirthdays(patients: readonly Record<string, unknown>[], start: string, end: string, sent: ReadonlySet<string>) {
  if (!birthdayPeriod(start, end)) return [];
  return patients.flatMap(patient => {
    if (patient.marketingBirthdayContact !== true || patient.active === false || typeof patient.id !== "string" ||
      typeof patient.name !== "string" || !isReceiptDate(patient.birthDate)) return [];
    const birthdays = [...new Set([start.slice(0, 4), end.slice(0, 4)])]
      .map(year => `${year}${(patient.birthDate as string).slice(4)}`)
      .filter(date => isReceiptDate(date) && date >= start && date <= end);
    return birthdays.map(date => ({ id: patient.id as string, name: patient.name as string, date,
      contact: [patient.phone, patient.email].filter(value => typeof value === "string" && value.trim() && value !== "Não informado").join(" · "),
      sent: sent.has(JSON.stringify([patient.id, date])) }));
  }).sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, "pt-BR"));
}
