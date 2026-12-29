"use client";

import { useState } from "react";

type RestoreSummary = { appointments: number; notes: number; evolutions: number; skipped: number; unmatchedClinicalReferences?: number };
type RestorePreview = { summary: RestoreSummary; token: string; applied: boolean };

export function BackupRestorePanel() {
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [from, setFrom] = useState("");
  const [through, setThrough] = useState("");
  const [preview, setPreview] = useState<RestorePreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const total = preview ? preview.summary.appointments + preview.summary.notes + preview.summary.evolutions : 0;

  async function submit(apply: boolean) {
    if (!file || !password || !from || !through || busy || (apply && !preview?.token)) return;
    if (file.size > 4_000_000) { setError("O backup excede o limite de 4 MB."); return; }
    if (from > through) { setError("A data inicial deve ser anterior ou igual à final."); return; }
    const form = new FormData();
    form.set("backup", file);
    form.set("password", password);
    form.set("from", from);
    form.set("through", through);
    if (apply && preview) form.set("confirmation", preview.token);
    setBusy(true);
    setError("");
    if (!apply) setPreview(null);
    try {
      const response = await fetch("/api/admin/restore-backup", { method: "POST", body: form, credentials: "same-origin" });
      const result = await response.json().catch(() => null) as (RestorePreview & { error?: string }) | null;
      if (!response.ok || !result?.summary) {
        if (response.status === 409) setPreview(null);
        throw new Error(result?.error || "Não foi possível concluir a operação.");
      }
      setPreview(result);
      if (result.applied) {
        window.sessionStorage.setItem("vivaclin-restore-completed", "1");
        window.location.reload();
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível concluir a operação.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="backup-guidance" aria-labelledby="restore-backup-title">
    <h3 id="restore-backup-title">Importar backup</h3>
    <p>Recupere consultas e evoluções faltantes para pacientes já cadastrados. Selecione o ZIP original do Vivaclin, de até 4 MB.</p>
    <div className="form-grid">
      <label>Arquivo ZIP<input type="file" accept=".zip,application/zip" disabled={busy} onChange={event => { setFile(event.target.files?.[0] ?? null); setPreview(null); }} /></label>
      <label>Senha do backup<input type="password" autoComplete="off" disabled={busy} value={password} onChange={event => { setPassword(event.target.value); setPreview(null); }} /></label>
      <label>Data inicial<input type="date" disabled={busy} value={from} onChange={event => { setFrom(event.target.value); setPreview(null); }} /></label>
      <label>Data final<input type="date" disabled={busy} value={through} onChange={event => { setThrough(event.target.value); setPreview(null); }} /></label>
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="form-actions"><button className="secondary" type="button" disabled={busy || !file || !password || !from || !through} onClick={() => void submit(false)}>Analisar backup</button></div>
    {preview && <div role="status">
      <h4>Prévia da recuperação</h4>
      <ul>
        <li>Consultas a recuperar: {preview.summary.appointments}</li>
        <li>Evoluções iniciais a recuperar: {preview.summary.notes}</li>
        <li>Evoluções complementares a recuperar: {preview.summary.evolutions}</li>
        <li>Consultas ignoradas por vínculo ausente, horário ocupado ou conflito: {preview.summary.skipped}</li>
        <li>Referências clínicas sem consulta correspondente ou com vínculo ambíguo: {preview.summary.unmatchedClinicalReferences ?? 0}</li>
      </ul>
      {total > 0 ? <button className="primary" type="button" disabled={busy} onClick={() => void submit(true)}>Confirmar recuperação</button> : <p>Nenhum registro faltante encontrado no período.</p>}
    </div>}
  </section>;
}
