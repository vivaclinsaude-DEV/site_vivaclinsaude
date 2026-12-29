"use client";

import { useEffect, useState } from "react";
import { patientAppointmentActions } from "../patient-appointment-policy";

export type PatientAppointment = { key: string; date: string; time: string; detail: string; status: string; publicBooking: boolean; doctorAuthorizedReturn?: boolean };
type Action = "cancel" | "reschedule" | "absence";
const actionLabel = { cancel: "Desmarcar consulta", reschedule: "Remarcar consulta", absence: "Avisar que vou faltar" };
const confirmLabel = { cancel: "Confirmar cancelamento", reschedule: "Confirmar novo horário", absence: "Confirmar falta" };
const successLabel = { cancel: "Consulta desmarcada.", reschedule: "Consulta remarcada.", absence: "Falta registrada." };

async function sendAppointmentAction(input: { key: string; action: Action | "times"; date?: string; time?: string }) {
  const response = await fetch("/api/patient-portal/appointments", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Não foi possível atualizar a consulta.");
  return data;
}

export function PatientAppointments({ appointments, noticeHours, refresh }: { appointments: PatientAppointment[]; noticeHours: number; refresh: () => Promise<void> }) {
  const [selection, setSelection] = useState<{ key: string; action: Action } | null>(null);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [times, setTimes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  async function submit(checkTimes: boolean) {
    if (!selection) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const data = await sendAppointmentAction({ ...selection, action: checkTimes ? "times" : selection.action, date, time });
      if (checkTimes) { setTimes(data.times || []); return; }
      setSelection(null);
      setNotice(successLabel[selection.action]);
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível atualizar a consulta.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="portal-upcoming" aria-labelledby="portal-upcoming-title">
    <h3 id="portal-upcoming-title">Consultas agendadas</h3>
    <p>{noticeHours === 0
      ? "Você pode desmarcar ou remarcar até o horário da consulta."
      : <>Para consultas agendadas pelo portal, desmarque ou remarque com pelo menos {noticeHours} {noticeHours === 1 ? "hora" : "horas"} de antecedência. Depois desse prazo, avise se não for comparecer.</>}</p>
    {!appointments.length && <p>Nenhuma consulta agendada.</p>}
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
    {appointments.map(appointment => {
      const actions = patientAppointmentActions(appointment.date, appointment.time, appointment.status, appointment.publicBooking, now, noticeHours) as Action[];
      const editing = selection?.key === appointment.key ? selection : null;
      const label = appointment.status === "Aguardando Chegar" ? "Presença confirmada" : appointment.status;
      return <article key={appointment.key}>
        <strong>{appointment.detail}</strong>{appointment.doctorAuthorizedReturn && <small>Retorno autorizado pela clínica</small>}
        <p>{appointment.date.split("-").reverse().join("/")} às {appointment.time} • <b>{label}</b></p>
        <div className="portal-appointment-actions">{actions.map(action => <button key={action} type="button" disabled={busy} onClick={() => {
          setSelection({ key: appointment.key, action }); setDate(""); setTime(""); setTimes(null); setError(""); setNotice("");
        }}>{actionLabel[action]}</button>)}</div>
        {editing && <div className="portal-appointment-editor">
          {editing.action === "reschedule" ? <>
            <label>Nova data<input type="date" value={date} disabled={busy} onChange={event => {
              setDate(event.target.value); setTimes(null); setTime("");
            }} /></label>
            <button type="button" disabled={busy || !date} onClick={() => void submit(true)}>Consultar horários</button>
            {times && (times.length ? <label>Novo horário<select value={time} disabled={busy} onChange={event => setTime(event.target.value)}>
              <option value="">Selecione um horário</option>{times.map(slot => <option key={slot}>{slot}</option>)}
            </select></label> : <p>Nenhum horário disponível nessa data.</p>)}
          </> : <p>{editing.action === "absence" ? "A clínica verá a consulta com o status Faltou." : "O horário dessa consulta será liberado."}</p>}
          <div className="portal-appointment-actions">
            <button type="button" disabled={busy} onClick={() => { setSelection(null); setError(""); }}>Voltar</button>
            <button type="button" disabled={busy || !actions.includes(editing.action) || (editing.action === "reschedule" && !time)} onClick={() => void submit(false)}>{confirmLabel[editing.action]}</button>
          </div>
        </div>}
      </article>;
    })}
  </section>;
}
