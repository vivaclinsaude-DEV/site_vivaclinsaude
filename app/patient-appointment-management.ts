import { isInReturnWindow, returnWindow } from "./return-window";
import { returnConsultationKey, isReturnVisit, returnCancellationIsLate, returnOrigin, sameScheduledReturnCare } from "./return-benefit";
import { readPortalAppointmentNoticeHours } from "./clinic-details";
import { appointmentStatusTone, normalizeAppointmentWorkflowStatus, normalizeLookupValue } from "./appointment-normalization";
import { createAppointmentScheduleChange } from "./appointment-schedule-history";
import { clinicSnapshotCharacterLimit, patientPortalDatabase, readPublicBookingSnapshot } from "./auth-server";
import { savePatientSnapshot } from "./clinic-state-persistence";
import { patientAppointmentActions, patientAppointmentTime } from "./patient-appointment-policy";
import { bookingPatientConflict, bookingPatientConflictMessage, patientPortalAvailableTimes, type PublicBookingAppointment, type PublicBookingState } from "./public-booking";

type Identity = { cpf: string; name: string; email: string };
type Action = "cancel" | "reschedule" | "absence";
type State = PublicBookingState & Record<string, unknown>;
type StructuredAppointment = {
  id: number; cpf_snapshot: string | null; paciente_id: number | null;
  paciente_nome_snapshot: string; especialidade_snapshot: string; profissional_snapshot: string;
  data_consulta: string; hora_consulta: string; status: string;
  tipo_consulta: string | null; eh_retorno: boolean; updated_at: string;
  paciente?: { cpf?: string };
};

const digits = (value: unknown) => String(value ?? "").replace(/\D/g, "");
const text = (value: unknown) => typeof value === "string" ? value : "";

export async function readPatientAppointmentState() {
  const snapshot = await readPublicBookingSnapshot();
  const db = await patientPortalDatabase();
  const state = snapshot.state as State;
  const structuredVersions = new Map<number, string>();
  try {
    const rows = await db.prepare(
      "SELECT id, cpf_snapshot, paciente_id, paciente_nome_snapshot, especialidade_snapshot, profissional_snapshot, data_consulta, hora_consulta, status, tipo_consulta, eh_retorno, updated_at FROM consultas",
    ).all<StructuredAppointment>();
    for (const row of rows.results) structuredVersions.set(Number(row.id), row.updated_at);
    const current = new Map((state.appointments || []).map(item => [Number(item.id), item]));
    const structured: PublicBookingAppointment[] = rows.results.filter(row => !normalizeLookupValue(row.status).startsWith("exclu")).map(row => {
      const previous = current.get(Number(row.id));
      return {
        ...previous,
        id: Number(row.id),
        patientId: row.paciente_id ?? previous?.patientId,
        patientCpf: row.cpf_snapshot || row.paciente?.cpf || previous?.patientCpf,
        patient: row.paciente_nome_snapshot || previous?.patient || "",
        detail: row.especialidade_snapshot && row.profissional_snapshot
          ? `${row.especialidade_snapshot} • ${row.profissional_snapshot}` : previous?.detail || "",
        date: row.data_consulta,
        time: row.hora_consulta.slice(0, 5),
        status: row.status,
        consultationType: row.eh_retorno ? "Retorno" : row.tipo_consulta || previous?.consultationType || "Consulta",
      } satisfies PublicBookingAppointment;
    });
    const structuredIds = new Set(rows.results.map(row => Number(row.id)));
    return { ...snapshot, db, structuredVersions, persisted: state, state: { ...state, appointments: [...(state.appointments || []).filter(item => !structuredIds.has(Number(item.id))), ...structured] } };
  } catch (error) {
    if (!(error instanceof Error && /SUPABASE_SCHEMA_MISSING|no such (table|column)/i.test(error.message))) throw error;
    return { ...snapshot, db, structuredVersions, persisted: state, state };
  }
}

export function patientOwnsAppointment(state: State, appointment: PublicBookingAppointment, profile: Identity) {
  const cpf = digits(profile.cpf);
  if (cpf.length !== 11) return false;
  if (digits(appointment.patientCpf).length === 11) return digits(appointment.patientCpf) === cpf;
  const patients = Array.isArray(state.patients) ? state.patients as Record<string, unknown>[] : [];
  if (appointment.patientId != null) {
    const patient = patients.find(item => item.id != null && String(item.id) === String(appointment.patientId));
    if (digits(patient?.cpf).length === 11) return digits(patient?.cpf) === cpf;
  }
  return normalizeLookupValue(appointment.patient) === normalizeLookupValue(profile.name)
    && Boolean(profile.email && text(appointment.publicBookingEmail).trim().toLowerCase() === profile.email.trim().toLowerCase());
}

function appointmentKey(item: PublicBookingAppointment) {
  return JSON.stringify([item.id ?? null, item.publicBookingProtocol ?? null, item.date, item.time, item.detail, item.status]);
}

export function listPatientAppointments(state: State, profile: Identity, now = Date.now()) {
  return (state.appointments || []).filter(item => patientOwnsAppointment(state, item, profile))
    .filter(item => patientAppointmentTime(item.date, item.time) > now)
    .sort((a, b) => patientAppointmentTime(a.date, a.time) - patientAppointmentTime(b.date, b.time))
    .map(item => ({
      key: appointmentKey(item), date: item.date, time: item.time.slice(0, 5), detail: item.detail,
      status: normalizeAppointmentWorkflowStatus(item.status),
      publicBooking: item.publicBooking === true,
      doctorAuthorizedReturn: item.doctorAuthorizedReturn === true,
    }));
}

export async function changePatientAppointment(profile: Identity, key: string, action: Action | "times", date = "", time = "") {
  const { db, state, version, persisted, structuredVersions } = await readPatientAppointmentState();
  const appointments = state.appointments || [];
  const matches = appointments.filter(item => appointmentKey(item) === key && patientOwnsAppointment(state, item, profile));
  if (matches.length !== 1) return { status: 404, error: "Consulta não encontrada. Atualize a página." };
  const current = matches[0];
  const now = new Date();
  if (!patientAppointmentActions(current.date, current.time, current.status, current.publicBooking === true, +now, readPortalAppointmentNoticeHours(state.clinicDetails)).includes(action === "times" ? "reschedule" : action)) {
    return { status: 409, error: "Esta ação não está disponível para o horário ou o status da consulta." };
  }
  let authorizedLateReturn = false;
  let referenceKey = current.returnReferenceKey;
  if (action === "times" || action === "reschedule") {
    if (isReturnVisit(current)) {
      const origin = returnOrigin(appointments, current, sameScheduledReturnCare);
      const authorized = origin &&
        date > returnWindow(origin.date).lastDate &&
        state.doctorReturnAuthorizations?.[returnConsultationKey(origin)];
      authorizedLateReturn = Boolean(authorized);
      if (origin) referenceKey = returnConsultationKey(origin);
      if (!origin || (!isInReturnWindow(origin.date, date) && !authorized)) {
        return { status: 409, error: "Para remarcar este retorno fora do prazo, entre em contato com a clínica." };
      }
    }
    const [specialty, professional] = current.detail.split("•").map(part => part.trim());
    const others = appointments.filter(item => item !== current);
    const times = patientPortalAvailableTimes({ ...state, appointments: others }, specialty, professional, date, current.consultationType, +now, String(current.modality || "Presencial")).filter(candidateTime => !bookingPatientConflict(state, { ...current, date, time: candidateTime }, others, item => patientOwnsAppointment(state, item, profile)));
    if (action === "reschedule" && bookingPatientConflict(state, { ...current, date, time }, others, item => patientOwnsAppointment(state, item, profile))) return { status: 409, error: bookingPatientConflictMessage };
    if (action === "times") return { status: 200, times };
    if (!times.includes(time)) return { status: 409, error: "Esse horário não está disponível. Escolha outro." };
  }
  const next = {
    ...current,
    ...(action === "reschedule" ? { date, time, lateReturnJustification: undefined, doctorAuthorizedReturn: authorizedLateReturn, returnReferenceKey: referenceKey } : {}),
    ...(action === "absence" && isReturnVisit(current) ? { returnForfeited: true } : {}),
    ...(action === "cancel" && isReturnVisit(current) ? {
      returnForfeited: returnCancellationIsLate(current.date, current.time, +now,
        readPortalAppointmentNoticeHours(current.publicBooking === true ? state.clinicDetails : undefined)),
    } : {}),
    status: action === "absence" ? "Faltou" : action === "cancel" ? "Desmarcada pelo Paciente" : "Agendada",
  };
  const updated = { ...next, patientPortalRevision: crypto.randomUUID(), tone: appointmentStatusTone(next.status) };
  const id = Number(current.id);
  const previous = { ...current, id: id > 0 ? id : undefined };
  const change = action === "absence" ? null : createAppointmentScheduleChange(
    action === "cancel" ? "Cancelamento" : "Remarcação", "Paciente", previous,
    action === "reschedule" ? { ...previous, date, time } : undefined, "Portal do Paciente", now,
  );
  const history = Array.isArray(state.appointmentScheduleChanges) ? state.appointmentScheduleChanges : [];
  const structuredVersion = structuredVersions.get(id);
  if (id > 0 && !structuredVersion) return { status: 409, error: "A consulta precisa ser atualizada pela clínica." };
  const original = persisted.appointments || [];
  const stored = id > 0 ? original.find(item => Number(item.id) === id) : current;
  const nextAppointments = stored ? original.map(item => item === stored ? updated : item) : [...original, updated];
  const payload = JSON.stringify({
    ...persisted, appointments: nextAppointments,
    appointmentScheduleChanges: change ? [...history, change] : history,
  });
  if (payload.length > clinicSnapshotCharacterLimit()) throw new Error("STATE_TOO_LARGE");
  const updateStructured = (target: PublicBookingAppointment, updatedAt: string, expectedVersion: string) => db.prepare(
    "UPDATE consultas SET data_consulta = ?, hora_consulta = ?, status = ?, updated_at = ? WHERE id = ? AND updated_at = ? RETURNING id",
  ).bind(target.date, target.time, target.status, updatedAt, id, expectedVersion).all();
  if (structuredVersion && !(await updateStructured(updated, now.toISOString(), structuredVersion)).results.length) {
    return { status: 409, error: "A consulta foi alterada. Atualize a página." };
  }
  try {
    await savePatientSnapshot(db, payload, version, null);
  } catch (error) {
    if (structuredVersion) await updateStructured(current, new Date().toISOString(), now.toISOString());
    if (error instanceof Error && error.message === "PATIENT_STATE_WRITE_CONFLICT") return { status: 409, error: "A agenda foi atualizada. Confira os horários e tente novamente." };
    throw error;
  }
  return { status: 200, success: true };
}
