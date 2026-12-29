"use client";

import { FormEvent, useState } from "react";

const requestTypes = [
  "Acesso aos dados",
  "Correção de dados",
  "Informações sobre o tratamento",
  "Revogação ou eliminação",
  "Portabilidade ou cópia",
  "Reclamação",
  "Outro assunto de privacidade",
];

export default function PrivacyForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [protocol, setProtocol] = useState("");
  const [createdAt, setCreatedAt] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/privacy-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestType: form.get("requestType"),
          fullName: form.get("fullName"),
          email: form.get("email"),
          phone: form.get("phone"),
          message: form.get("message"),
          website: form.get("website"),
          acceptedNotice: form.get("acceptedNotice") === "on",
        }),
      });
      const result = await response.json() as { error?: string; protocol?: string; createdAt?: string };
      if (!response.ok || !result.protocol) throw new Error(result.error || "Não foi possível enviar a solicitação.");
      setProtocol(result.protocol);
      setCreatedAt(result.createdAt || new Date().toISOString());
      event.currentTarget.reset();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível enviar a solicitação.");
    } finally {
      setBusy(false);
    }
  }

  if (protocol) return <section className="privacy-success" aria-live="polite">
    <span>✓</span>
    <small>SOLICITAÇÃO REGISTRADA</small>
    <h2>Guarde o seu protocolo</h2>
    <strong>{protocol}</strong>
    <p>Recebemos sua solicitação em {new Date(createdAt).toLocaleString("pt-BR")}. A equipe responsável analisará o pedido e usará o e-mail informado para responder ou solicitar a confirmação de identidade.</p>
    <div><button type="button" className="secondary" onClick={() => void navigator.clipboard.writeText(protocol)}>Copiar protocolo</button><button type="button" className="primary" onClick={() => setProtocol("")}>Registrar outra solicitação</button></div>
  </section>;

  return <form className="privacy-form" onSubmit={submit}>
    <div className="privacy-form-head"><small>CANAL DE PRIVACIDADE</small><h2>Exerça seus direitos sobre dados pessoais</h2><p>Preencha os dados abaixo. Você receberá um protocolo imediatamente.</p></div>
    <div className="privacy-alert"><b>Não informe dados clínicos nesta mensagem.</b><span>Descreva somente o pedido de privacidade. Este canal não substitui atendimento médico, urgência ou solicitação de consulta.</span></div>
    <label>Tipo de solicitação *<select name="requestType" required defaultValue=""><option value="" disabled>Selecione uma opção</option>{requestTypes.map(type => <option key={type}>{type}</option>)}</select></label>
    <div className="privacy-form-grid"><label>Nome completo *<input name="fullName" required minLength={3} maxLength={160} autoComplete="name" /></label><label>E-mail para resposta *<input name="email" type="email" required maxLength={254} autoComplete="email" /></label></div>
    <label>Telefone (opcional)<input name="phone" type="tel" maxLength={40} autoComplete="tel" /></label>
    <label>Descreva sua solicitação *<textarea name="message" required minLength={10} maxLength={4000} rows={7} placeholder="Explique de forma objetiva qual direito deseja exercer e quais informações podem ajudar a localizar seu cadastro, sem incluir diagnóstico ou detalhes de saúde." /><small>Até 4.000 caracteres.</small></label>
    <label className="privacy-honeypot" aria-hidden="true">Site<input name="website" tabIndex={-1} autoComplete="off" /></label>
    <label className="privacy-consent"><input name="acceptedNotice" type="checkbox" required /><span>Li o aviso abaixo e autorizo o uso destes dados exclusivamente para identificar, analisar e responder esta solicitação. *</span></label>
    {error && <p className="privacy-error" role="alert">{error}</p>}
    <button type="submit" className="primary" disabled={busy}>{busy ? "Registrando com segurança..." : "Enviar e gerar protocolo"}</button>
  </form>;
}
