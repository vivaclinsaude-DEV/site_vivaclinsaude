"use client";

import { useEffect, useState } from "react";
import { birthdayPeriod, birthdayWeek } from "./marketing-birthdays";
import { pricingDateInSaoPaulo } from "./consultation-price-validity";

type Birthday = { id: string; name: string; date: string; contact: string; sent: boolean };

export function MarketingBirthdaysPanel({ onBack }: { onBack: () => void }) {
  const [period, setPeriod] = useState(() => birthdayWeek(pricingDateInSaoPaulo()));
  const [birthdays, setBirthdays] = useState<Birthday[]>([]);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [pending, setPending] = useState(false);
  const valid = birthdayPeriod(period.start, period.end);
  const url = `/api/marketing/birthdays?${new URLSearchParams(period)}`;
  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController();
    void fetch(url, { signal: controller.signal, cache: "no-store" }).then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (!controller.signal.aborted) setBirthdays(result.birthdays);
    }).catch(failure => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [refresh, url, valid]);

  const selectPeriod = (next: typeof period) => { setError(""); setBirthdays([]); setPeriod(next); };
  async function markSent(birthday: Birthday) {
    setPending(true);
    setError("");
    try {
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: birthday.id, date: birthday.date }) });
      if (!response.ok) throw new Error((await response.json()).error);
      setBirthdays(current => current.map(row => row.id === birthday.id && row.date === birthday.date ? { ...row, sent: true } : row));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível registrar a felicitação.");
      setRefresh(current => current + 1);
    } finally { setPending(false); }
  }

  return <section className="panel module-panel">
    <div className="config-manager-head"><button className="secondary" data-module-back onClick={onBack}>← Voltar</button><h2>Aniversariantes da Semana</h2></div>
    <div className="form-grid">
      <button className="secondary" onClick={() => selectPeriod(birthdayWeek(pricingDateInSaoPaulo()))}>Semana atual</button>
      <button className="secondary" onClick={() => selectPeriod(birthdayWeek(pricingDateInSaoPaulo(), true))}>Próxima semana</button>
      <label>Data inicial<input type="date" value={period.start} onChange={event => selectPeriod({ ...period, start: event.target.value })} /></label>
      <label>Data final<input type="date" value={period.end} onChange={event => selectPeriod({ ...period, end: event.target.value })} /></label>
    </div>
    {(!valid || error) && <p role="alert">{error || "Informe um período válido de até 366 dias."}</p>}
    {valid && !error && !birthdays.length && <p>Nenhum aniversariante com autorização de contato no período.</p>}
    {valid && birthdays.length > 0 && <div className="table-wrap"><table>
      <thead><tr><th>Paciente</th><th>Aniversário</th><th>Contato autorizado</th><th>Felicitação</th><th>Ação</th></tr></thead>
      <tbody>{birthdays.map(birthday => <tr key={`${birthday.id}-${birthday.date}`}>
        <td>{birthday.name}</td><td>{birthday.date.slice(8)}/{birthday.date.slice(5, 7)}</td><td>{birthday.contact || "Não informado"}</td>
        <td>{birthday.sent ? "Enviada" : "Pendente"}</td><td>{!birthday.sent && <button className="secondary" disabled={pending}
          onClick={() => void markSent(birthday)}>Registrar envio manual</button>}</td>
      </tr>)}</tbody>
    </table></div>}
  </section>;
}
