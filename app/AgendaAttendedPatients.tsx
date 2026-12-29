"use client";

import { useEffect, useState } from "react";
import { normalizeLookupValue } from "./appointment-normalization";

type Result = {
  professionalId: number;
  professionals: { id: number; name: string }[];
  patients: { id?: string; name: string; birthDate?: string; phone?: string; email?: string; lastAttendedOn: string }[];
};

export function AgendaAttendedPatients({ initialProfessional, onBack, ageLabel }: {
  initialProfessional?: number;
  onBack: () => void;
  ageLabel: (birthDate?: string) => string;
}) {
  const [selected, setSelected] = useState(initialProfessional);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<Result>();
  const [problem, setProblem] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    const suffix = selected === undefined ? "" : `?professional=${selected}`;
    void fetch(`/api/agenda/attended-patients${suffix}`, { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (!controller.signal.aborted) setResult(data);
      })
      .catch(error => { if (!controller.signal.aborted) { setResult(undefined); setProblem(error.message); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [selected]);
  const patients = result?.patients.filter(patient => normalizeLookupValue(patient.name).includes(normalizeLookupValue(query))) ?? [];
  return <section className="panel module-panel agenda-attended-directory">
    <div className="agenda-board-toolbar">
      <button type="button" className="secondary" onClick={onBack}>← Agenda</button>
      <label>Profissional<select disabled={!result} value={selected ?? result?.professionalId ?? ""} onChange={event => {
        setProblem("");
        setLoading(true);
        setSelected(Number(event.target.value));
      }}>{result?.professionals.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Buscar por nome<input value={query} onChange={event => setQuery(event.target.value)} /></label>
    </div>
    {problem ? <p role="alert">{problem}</p> : loading ? <p role="status">Carregando pacientes atendidos…</p> : <>
      <p className="history-filter-summary">{patients.length} paciente(s) atendido(s)</p>
      <div className="agenda-attended-grid">{patients.map(patient => <article key={patient.id ?? patient.name}>
        <header><h2>{patient.name}</h2><span>{ageLabel(patient.birthDate)}</span></header>
        <dl><dt>Telefone</dt><dd>{patient.phone || "Não informado"}</dd>
          <dt>E-mail</dt><dd>{patient.email || "Não informado"}</dd>
          <dt>Último atendimento</dt><dd>{patient.lastAttendedOn.split("-").reverse().join("/")}</dd></dl>
      </article>)}</div>
    </>}
  </section>;
}
