"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AppointmentActionsMenu } from "./AppointmentActionsMenu";
import type { PortalReturnRequest } from "./portal-return-approval";

type ReturnAudit = { title: string; user: string; when: string; detail: string };

export const portalReturnEndpoint = "/api/appointments/manage";

async function updatePortalReturn(action: string, key: string, reason?: string) {
  const response = await fetch(portalReturnEndpoint, {
    method: "PATCH", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, key, reason }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Não foi possível registrar a alteração.");
  return result as { authorized?: boolean; pending?: boolean; audit?: ReturnAudit };
}

export function PortalReturnRequestButton({ consultationKey, patient }: { consultationKey: string; patient: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [state, setState] = useState<"pending" | "authorized">();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (state) return <small role="status">{state === "authorized" ? "Retorno autorizado no portal" : "Aguardando autorização da gestão"}</small>;
  return <>
    <button type="button" className="secondary" onClick={() => { setError(""); dialog.current?.showModal(); }}>
      Solicitar autorização de retorno
    </button>
    {typeof document !== "undefined" && createPortal(<dialog ref={dialog} className="confirmation-dialog schedule-origin-dialog portal-return-dialog"
      aria-label="Solicitar autorização de retorno" onCancel={event => { if (busy) event.preventDefault(); }}>
      <form onSubmit={async event => {
        event.preventDefault();
        if (busy || !reason.trim()) return;
        setBusy(true);
        setError("");
        try {
          const result = await updatePortalReturn("request-portal-return", consultationKey, reason.trim());
          dialog.current?.close();
          setState(result.authorized ? "authorized" : "pending");
        } catch (failure) {
          setError(failure instanceof Error ? failure.message : "Não foi possível enviar a solicitação.");
        } finally {
          setBusy(false);
        }
      }}>
        <h2>Solicitar retorno fora do prazo</h2>
        <p><b>{patient}</b></p>
        <p>Gerente, Master e Administrador poderão revisar a consulta e a justificativa.</p>
        <label className="late-return-justification">Justificativa obrigatória
          <textarea required maxLength={1000} rows={4} value={reason} disabled={busy} onChange={event => setReason(event.target.value)} />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="confirmation-actions">
          <button type="button" className="secondary" disabled={busy} onClick={() => dialog.current?.close()}>Voltar</button>
          <button type="submit" className="primary" disabled={busy || !reason.trim()}>{busy ? "Enviando…" : "Enviar para autorização"}</button>
        </div>
      </form>
    </dialog>, document.body)}
  </>;
}

const formatDate = (date: string) => date.split("-").reverse().join("/");
const formatInstant = (instant: string) => new Date(instant).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });

export function PortalReturnReview({ requests, loading, error, refresh, onApproved }: {
  requests: PortalReturnRequest[];
  loading: boolean;
  error: string;
  refresh: () => void;
  onApproved: (key: string, audit?: ReturnAudit) => void;
}) {
  const [busy, setBusy] = useState("");
  const [selectedReason, setSelectedReason] = useState<PortalReturnRequest | null>(null);
  const reasonDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = reasonDialog.current;
    if (selectedReason && dialog && !dialog.open) dialog.showModal();
  }, [selectedReason]);
  const [feedback, setFeedback] = useState<{ error?: boolean; message: string }>();
  async function approve(item: PortalReturnRequest) {
    if (busy || !window.confirm(`Autorizar o retorno fora do prazo para ${item.patient}?`)) return;
    setBusy(item.key);
    setFeedback(undefined);
    try {
      const result = await updatePortalReturn("authorize-portal-return", item.key);
      onApproved(item.key, result.audit);
      setFeedback({ message: "Retorno autorizado e registrado na auditoria." });
    } catch (failure) {
      setFeedback({ error: true, message: failure instanceof Error ? failure.message : "Não foi possível autorizar o retorno." });
    } finally {
      setBusy("");
    }
  }
  return <section className="panel module-panel portal-return-review" aria-labelledby="portal-return-review-title">
    <div className="panel-head">
      <div><h2 id="portal-return-review-title">Retornos aguardando autorização</h2><p>Solicitações da Recepção para agendar ou remarcar retorno fora do prazo.</p></div>
      <button type="button" className="secondary" disabled={loading} onClick={refresh}>Atualizar lista</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {feedback && <p role={feedback.error ? "alert" : "status"}>{feedback.message}</p>}
    {!requests.length && !error && <p role="status">{loading ? "Consultando solicitações…" : "Nenhuma solicitação pendente."}</p>}
    {requests.length > 0 && <ul className="portal-return-requests">
      {requests.map(item => <li key={item.key} className="portal-return-request">
        <div className="portal-return-patient"><strong>{item.patient}</strong><small>{item.detail}</small></div>
        <div className="portal-return-origin"><small>Consulta de origem</small><span>{formatDate(item.date)} às {item.time}</span></div>
        <div className="portal-return-reschedule">{item.rescheduleDate && <>
          <small>Retorno a remarcar</small><span>{formatDate(item.rescheduleDate)} às {item.rescheduleTime}</span>
        </>}</div>
        <div className="portal-return-requester"><small>Solicitante</small><span>{item.requestedBy} · {formatInstant(item.requestedAt)}</span></div>
        <div className="portal-return-actions">
          <AppointmentActionsMenu label={`Opções do pedido de ${item.patient}`}>
            <button type="button" className="secondary" onClick={() => setSelectedReason(item)}>Ver justificativa</button>
            <button type="button" className="primary" disabled={Boolean(busy)} onClick={() => void approve(item)}>
              {busy === item.key ? "Autorizando…" : "Autorizar retorno"}
            </button>
          </AppointmentActionsMenu>
        </div>
      </li>)}
    </ul>}
    {selectedReason && createPortal(
      <dialog ref={reasonDialog} className="portal-return-dialog portal-return-reason-dialog"
        aria-labelledby="portal-return-reason-title" onClose={() => setSelectedReason(null)}>
        <header className="portal-return-reason-heading">
          <h2 id="portal-return-reason-title">Justificativa do retorno</h2>
          <p><strong>{selectedReason.patient}</strong> · {formatDate(selectedReason.date)} às {selectedReason.time}</p>
        </header>
        <div className="portal-return-reason" tabIndex={0} aria-label="Texto da justificativa">{selectedReason.reason}</div>
        <form method="dialog" className="portal-return-reason-actions">
          <button className="secondary" type="submit" autoFocus>Fechar</button>
        </form>
      </dialog>,
      document.body,
    )}
  </section>;
}
