"use client";

import { useState, type FormEvent } from "react";

export function MarketingPatientExport({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function download(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value.trim()) params.set(key, value.trim());
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/marketing/patients?${params}`, { method: "POST", cache: "no-store" });
      if (!response.ok) throw new Error((await response.json()).error);
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = "vivaclin-pacientes.xlsx";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Falha ao gerar a planilha.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="panel module-panel">
    <div className="config-manager-head">
      <button type="button" className="secondary" data-module-back onClick={onBack}>← Voltar</button>
      <h2>Exportar pacientes</h2>
    </div>
    <form className="form-grid" onSubmit={download}>
      <label>Bairro ou região<input name="region" maxLength={100} /></label>
      <label>Município<input name="city" maxLength={100} /></label>
      <label>Idade mínima<input name="min" type="number" min="0" max="130" /></label>
      <label>Idade máxima<input name="max" type="number" min="0" max="130" /></label>
      <label>Autorização de contato<select name="authorization" defaultValue="authorized">
        <option value="authorized">Com autorização</option>
        <option value="unauthorized">Sem autorização</option>
        <option value="all">Todas</option>
      </select></label>
      <button className="primary" disabled={busy}>{busy ? "Gerando…" : "Baixar Excel"}</button>
    </form>
    {error && <p role="alert">{error}</p>}
  </section>;
}
