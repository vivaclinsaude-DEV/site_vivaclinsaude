import { defaultClinicDetails } from "./clinic-details";
import { normalizeAppointmentWorkflowStatus } from "./appointment-normalization";

export function patientAppointmentTime(date: string, time: string) {
  return Date.parse(`${date}T${time.slice(0, 5)}:00-03:00`);
}

export function patientAppointmentActions(date: string, time: string, status: string, publicBooking: boolean, now = Date.now(), noticeHours = defaultClinicDetails.portalAppointmentNoticeHours) {
  const starts = patientAppointmentTime(date, time);
  if (!["Agendada", "Aguardando Chegar"].includes(normalizeAppointmentWorkflowStatus(status)) || !(starts > now)) return [];
  return !publicBooking || (starts - now) / 3_600_000 >= noticeHours ? ["cancel", "reschedule"] : ["absence"];
}

export const PORTAL_BOOKING_CUTOFF_MINUTES = 15;

export function isPortalSlotBookable(date: string, time: string, now = Date.now()) {
  return patientAppointmentTime(date, time) - now > PORTAL_BOOKING_CUTOFF_MINUTES * 60_000;
}

export function isPortalBookingDateAllowed(date: string, days: number, now = Date.now()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(now);
  const parsed = Date.parse(date + "T00:00:00Z");
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString().slice(0, 10) !== date) return false;
  const offset = (parsed - Date.parse(today + "T00:00:00Z")) / 86_400_000;
  return offset >= 0 && offset <= days;
}
