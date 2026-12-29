"use client";

import { useState } from "react";
import { patientDirectoryKey, searchPatientDirectory, type SearchablePatient } from "./patient-search";

type Patient = SearchablePatient & { id?: string };
type ClinicalResult = {
  version: string;
  diagnostics?: { referencesFound: number; ambiguous: number; alreadyLinked: number };
  clinicalEntries: { key: string; date: string; time: string; professional: string; count: number; excerpt?: string }[];
  consultations: { key: string; date: string; time: string; detail: string; status?: string }[];
};
const dateLabel = (date: string) => date.split("-").reverse().join("/");

export function ClinicalRelinkPanel({ patients, initialQuery = "", initialPatientKey = "" }: { patients: Patient[]; initialQuery?: string; initialPatientKey?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [patient, setPatient] = useState<Patient | null>(() => patients.find(item => initialPatientKey && patientDirectoryKey(item) === initialPatientKey) || null);
  const [source, setSource] = useState("system");
  const requiresFile = source !== "system";

  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const missingFile = requiresFile && (!file || (source === "backup" && !password));
  const [referenceResults, setReferenceResults] = useState<{ references: { reference: string; date: string; time: string }[]; count: number } | null>(null);
  const [results, setResults] = useState<ClinicalResult | null>(null);
  const [fullTexts, setFullTexts] = useState<string[] | null>(null);
  const [sourceKey, setSourceKey] = useState("");
  const [targetKey, setTargetKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const reset = () => { setResults(null); setReferenceResults(null); setFullTexts(null); setSourceKey(""); setTargetKey(""); setNotice(""); };
  const chosen = results?.clinicalEntries.find(item => item.key === sourceKey);
  const candidates = query.trim() && !patient ? searchPatientDirectory(patients, query).slice(0, 10) : [];

  async function submit(apply: boolean, viewFullText = false, findReferences = false) {
    if (busy || (findReferences ? query.trim().length < 3 : !patient) || missingFile || ((apply || viewFullText) && (!results || !sourceKey)) || (apply && !targetKey)) return;
    const data = new FormData();
    if (findReferences) { data.set("action", "find-references"); data.set("query", query.trim()); }
    else if (patient?.id) data.set("patientId", patient.id);
    else if (patient) data.set("legacyPatientKey", patientDirectoryKey(patient));
    if (requiresFile && file) { data.set("backup", file); data.set("password", password); data.set("source", source); }
    if ((apply || viewFullText) && results) {
      data.set("version", results.version); data.set("sourceKey", sourceKey);
      if (viewFullText) data.set("action", "view-full-text");
      else data.set("targetKey", targetKey);
    }
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/admin/clinical-relink", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível concluir a operação.");
      if (findReferences) {
        reset();
        setReferenceResults(result);
      } else if (viewFullText) {
        setFullTexts(result.fullTexts);
      } else if (result.applied) {
        reset();
        window.sessionStorage.setItem("vivaclin-clinical-relink-completed", result.appointmentKey || targetKey);
        window.location.reload();
      } else {
        reset();
        setResults(result as ClinicalResult);
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não foi possível concluir a operação.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="backup-guidance" aria-labelledby="clinical-relink-title">
    <h3 id="clinical-relink-title">Vincular evolução à consulta</h3>
    <p>Pesquise no banco do Vivaclin, no ZIP original ou na aba Prontuários de uma planilha Excel.</p>
    <div className="form-grid">
      <label>Fonte das evoluções<select value={source} disabled={busy} onChange={event => {
        setSource(event.target.value); setFile(null); setPassword(""); reset();
      }}>
        <option value="system">Banco do sistema</option>
        <option value="backup">Arquivo ZIP do backup</option>
        <option value="spreadsheet">Planilha Excel (.xlsx)</option>
      </select></label>
    </div>
    <div className="form-grid">
      <label>Buscar paciente<input value={query} disabled={busy} placeholder="Nome ou CPF" onChange={event => { setQuery(event.target.value); setPatient(null); reset(); }} /></label>
      {requiresFile && <label>{source === "backup" ? "ZIP do backup" : "Planilha Excel"}<input type="file" accept={source === "backup" ? ".zip,application/zip" : ".xlsx"} disabled={busy} onChange={event => { setFile(event.target.files?.[0] ?? null); setPassword(""); reset(); }} /></label>}
      {requiresFile && file && <label>{source === "backup" ? "Senha do ZIP" : "Senha da planilha, se protegida"}<input type="password" autoComplete="off" value={password} disabled={busy} onChange={event => { setPassword(event.target.value); reset(); }} /></label>}
    </div>
    {!!candidates.length && <div className="form-grid"><label>Selecionar cadastro<select value="" disabled={busy} onChange={event => {
      const selected = candidates.find(item => patientDirectoryKey(item) === event.target.value);
      if (selected) { setPatient(selected); setQuery(selected.name); reset(); }
    }}>
      <option value="">Selecione o paciente</option>
      {candidates.map(item => <option key={patientDirectoryKey(item)} value={patientDirectoryKey(item)}>{item.name}{item.cpf ? ` • ${item.cpf}` : ""}</option>)}
    </select></label></div>}
    {patient && <div className="form-actions"><button className="secondary" type="button" disabled={busy || missingFile} onClick={() => void submit(false)}>{busy ? "Aguarde…" : source === "backup" ? "Buscar no ZIP" : source === "spreadsheet" ? "Buscar na planilha" : "Buscar no sistema"}</button></div>}
    {!patient && query.trim().length >= 3 && <div className="form-actions">
      <button type="button" className="secondary" disabled={busy || missingFile} onClick={() => void submit(false, false, true)}>Buscar pela referência</button>
    </div>}
    {referenceResults && <section aria-label="Resultado da busca por referência">
      <p role="status">{referenceResults.count} referência(s) encontrada(s){referenceResults.count > referenceResults.references.length ? " (mostrando as 100 mais recentes)" : ""}.</p>
      {!!referenceResults.references.length && <>
        <ul>{referenceResults.references.map(item => <li key={item.reference}>{item.reference}</li>)}</ul>
        <p>Para vincular, selecione o cadastro correto e uma consulta do mesmo paciente. Se nenhum cadastro aparecer, confira o nome ou CPF em Pacientes e regularize o cadastro antes de continuar.</p>
      </>}
    </section>}
    <p role="status" aria-live="polite">{busy ? "Processando a solicitação…" : results ? `Busca concluída para ${patient?.name}. Evoluções encontradas: ${results.clinicalEntries.length}. Consultas de destino: ${results.consultations.length}.` : patient ? `Paciente selecionado: ${patient.name}.` : query.trim() && !candidates.length ? "Nenhum cadastro localizado. Você ainda pode buscar diretamente na coluna referência." : ""}</p>
    {results && <div className="form-grid">
      <label>Evolução sem vínculo<select value={sourceKey} disabled={busy || !results.clinicalEntries.length} onChange={event => { setSourceKey(event.target.value); setTargetKey(""); setFullTexts(null); }}>
        <option value="">Selecione a evolução pela data</option>
        {results.clinicalEntries.map(item => <option key={item.key} value={item.key}>{dateLabel(item.date)} às {item.time} • {item.professional} • {item.count} registro(s)</option>)}
      </select></label>
      <label>Consulta de destino<select value={targetKey} disabled={busy || !chosen || !results.consultations.length} onChange={event => setTargetKey(event.target.value)}>
        <option value="">Selecione a consulta deste paciente</option>
        {results.consultations.map(item => <option key={item.key} value={item.key}>{dateLabel(item.date)} às {item.time} • {item.detail} • {item.status}</option>)}
      </select></label>
      {!results.clinicalEntries.length && !results.diagnostics?.referencesFound && <p>Nenhuma referência com o nome deste paciente foi encontrada na fonte selecionada.</p>}
      {!!results.diagnostics?.ambiguous && <p>{results.diagnostics.ambiguous} referência(s) com nome duplicado ficaram sem vínculo. Confira o CPF do cadastro e os dados da consulta original.</p>}
      {!!results.diagnostics?.alreadyLinked && <p>{results.diagnostics.alreadyLinked} referência(s) já vinculada(s).</p>}
      {!results.consultations.length && <p>Não há consulta no sistema que possa ser selecionada para este paciente.</p>}
    </div>}
    {chosen && <div>
      {fullTexts ? <section aria-label="Evolução completa">
        <h4>Conteúdo completo da evolução</h4>
        {fullTexts.map((content, index) => <p key={index} style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{content}</p>)}
      </section> : <>
        {chosen.excerpt && <p style={{ whiteSpace: "pre-wrap" }}><strong>Trecho da evolução selecionada</strong><br />{chosen.excerpt}</p>}
        <button type="button" className="secondary" disabled={busy} onClick={() => void submit(false, true)}>Ver evolução completa</button>
      </>}
    </div>}
    {results && <div className="form-actions"><button type="button" className="primary" disabled={busy || !sourceKey || !targetKey} onClick={() => void submit(true)}>Confirmar vínculo</button></div>}
    {notice && <p role="status">{notice}</p>}
  </section>;
}
