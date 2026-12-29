import { useRef, useState } from "react";
import { clinicDetailsError, isPortalAppointmentNoticeHours, isPortalBookingWindowDays, normalizeClinicDetails, type ClinicDetails } from "./clinic-details";

const fields = [
  { key: "name", label: "Nome da clínica" },
  { key: "legalName", label: "Razão social" },
  { key: "cnpj", label: "CNPJ" },
  { key: "address", label: "Endereço completo" },
  { key: "city", label: "Cidade de emissão do relatório" },
  { key: "postalCode", label: "CEP" },
  { key: "phone", label: "Telefone", type: "tel" },
  { key: "email", label: "E-mail", type: "email" },
] as const;

export function ClinicDetailsPanel({ details, onSave, onBack }: {
  details: ClinicDetails;
  onSave: (details: ClinicDetails) => Promise<void>;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState(details);
  const [noticeHours, setNoticeHours] = useState(String(details.portalAppointmentNoticeHours));
  const [windowDays, setWindowDays] = useState(String(details.portalBookingWindowDays));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean }>();
  const inFlight = useRef(false);
  const [saved, setSaved] = useState(details);
  const dirty = Object.keys(saved).some(key => draft[key as keyof ClinicDetails] !== saved[key as keyof ClinicDetails]) ||
    noticeHours !== String(saved.portalAppointmentNoticeHours) || windowDays !== String(saved.portalBookingWindowDays);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const hours = Number(noticeHours);
    if (!noticeHours.trim() || !isPortalAppointmentNoticeHours(hours)) {
      setFeedback({ message: "Informe um prazo em horas inteiras, igual ou maior que zero.", error: true });
      return;
    }
    const days = Number(windowDays);
    if (!windowDays.trim() || !isPortalBookingWindowDays(days)) {
      setFeedback({ message: "Informe um limite de 0 a 365 dias para a agenda do portal.", error: true });
      return;
    }
    const next = normalizeClinicDetails({ ...draft, portalAppointmentNoticeHours: hours, portalBookingWindowDays: days });
    const issue = clinicDetailsError(next);
    if (issue) {
      setFeedback({ message: issue, error: true });
      return;
    }
    inFlight.current = true;
    setSaving(true);
    setFeedback(undefined);
    try {
      await onSave(next);
      setSaved(next);
      setDraft(next);
      setNoticeHours(String(next.portalAppointmentNoticeHours));
      setWindowDays(String(next.portalBookingWindowDays));
      setFeedback({ message: "Dados da clínica salvos." });
    } catch (error) {
      setFeedback({ message: error instanceof Error ? error.message : "Não foi possível salvar os dados.", error: true });
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return <section className="panel module-panel config-manager">
    <div className="config-manager-head">
      <button type="button" className="secondary" data-module-back disabled={saving} onClick={() => {
        if (!dirty || window.confirm("Descartar alterações não salvas?")) onBack();
      }}>Voltar</button>
      <h2>Dados da clínica</h2>
    </div>
    <form onSubmit={save}>
      <div className="form-grid">
        {fields.map(field => <label key={field.key}>{field.label}
          <input type={"type" in field ? field.type : "text"} required={field.key === "name"}
            value={draft[field.key]} disabled={saving} maxLength={field.key === "address" ? 300 : 160}
            onChange={event => { setDraft({ ...draft, [field.key]: event.target.value }); setFeedback(undefined); }} />
        </label>)}
        <label>Antecedência máxima de agendamento pelo portal (dias)
          <input type="number" min={0} max={365} step={1} required value={windowDays} disabled={saving}
            onChange={event => { setWindowDays(event.target.value); setFeedback(undefined); }} />
          <small>Use 0 para liberar somente o dia atual.</small>
        </label>
        <label>Prazo mínimo do Portal do Paciente (horas)
          <input type="number" min={0} step={1} required value={noticeHours} disabled={saving}
            aria-describedby="portal-notice-help"
            onChange={event => { setNoticeHours(event.target.value); setFeedback(undefined); }} />
          <small id="portal-notice-help">Vale para desmarcar ou remarcar consultas agendadas pelo paciente no portal. Use 0 para permitir alterações até o horário da consulta.</small>
        </label>
      </div>
      <div className="form-actions">
        <button className="primary" disabled={saving}>{saving ? "Salvando…" : "Salvar dados da clínica"}</button>
      </div>
      {feedback && <p role={feedback.error ? "alert" : "status"}>{feedback.message}</p>}
    </form>
  </section>;
}
