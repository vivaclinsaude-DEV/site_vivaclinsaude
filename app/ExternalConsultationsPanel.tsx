"use client";

import { useEffect, useState, type FormEvent } from "react";
import { pricingDateInSaoPaulo } from "./consultation-price-validity";
import type { ExternalPayment, ExternalConsultation } from "./external-consultations";

type ReceiptRow = ExternalConsultation & { paymentMethod?: string };
const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const money = (cents: number) => currency.format(cents / 100);

async function fiscalRecords(month: string, signal?: AbortSignal) {
  const response = await fetch(`/api/finance/external-consultations?month=${encodeURIComponent(month)}`, { cache: "no-store", signal });
  const data = await response.json() as { records?: ReceiptRow[]; registeredIds?: string[]; error?: string };
  if (!response.ok || !data.records) throw new Error(data.error || "Não foi possível acessar os lançamentos.");
  return { records: data.records, registeredIds: data.registeredIds ?? [] };
}

export function ExternalPaymentControls({ methods, disabled, label, onConfirm }: {
  methods: readonly string[];
  disabled: boolean;
  label: string;
  onConfirm: (payment: ExternalPayment) => Promise<void>;
}) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("");
  const [saving, setSaving] = useState(false);
  const amountCents = Math.round(Number(amount) * 100);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || disabled || !amountCents || !methods.includes(method)) return;
    setSaving(true);
    try {
      await onConfirm({ amountCents, paymentMethod: method });
    } finally {
      setSaving(false);
    }
  }

  return <form className="payment-register external-payment-confirmation" onSubmit={submit}>
    <input aria-label="Valor recebido (R$)" placeholder="Valor recebido" required type="number" min="0.01" max="1000000"
      step="0.01" value={amount} disabled={disabled || saving} onChange={event => setAmount(event.target.value)} />
    <select aria-label="Forma de pagamento" className="payment-method-select" required value={method}
      disabled={disabled || saving} onChange={event => setMethod(event.target.value)}>
      <option value="">Forma de pagamento</option>
      {methods.map(item => <option key={item}>{item}</option>)}
    </select>
    <button type="submit" className="action payment-action" disabled={disabled || saving || !amountCents || !method}>
      {saving ? "Gravando…" : label}
    </button>
  </form>;
}

type PendingPayment = { id: string; label: string; confirm: (payment: ExternalPayment) => Promise<void> };
export function ExternalPendingPayments({ appointments, methods }: { appointments: readonly PendingPayment[]; methods: readonly string[] }) {
  const [registeredIds, setRegisteredIds] = useState<string[]>();
  useEffect(() => {
    const controller = new AbortController();
    void fiscalRecords(pricingDateInSaoPaulo().slice(0, 7), controller.signal)
      .then(data => setRegisteredIds(data.registeredIds))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  const pending = registeredIds ? appointments.filter(item => !registeredIds.includes(item.id)) : [];
  if (!pending.length) return null;
  return <section className="panel module-panel">
    <div className="panel-head"><div><h2>Consultas externas com pagamento pendente</h2><p>Confirme o recebimento das consultas que seguiram sem pagamento no check-in.</p></div></div>
    <div className="history-list">{pending.map(item => <article key={item.id}>
      <b>{item.label}</b>
      <ExternalPaymentControls methods={methods} disabled={false} label="Confirmar pagamento" onConfirm={item.confirm} />
    </article>)}</div>
  </section>;
}

export function ExternalConsultationsReport({ initialMonth = pricingDateInSaoPaulo().slice(0, 7) }: { initialMonth?: string }) {
  const [month, setMonth] = useState(initialMonth);
  return <section className="panel module-panel external-fiscal-report">
    <div className="panel-head">
      <div><h2>Consultas externas</h2><p>Valores recebidos para apuração de impostos.</p></div>
      <label className="month-filter">Competência<input type="month" value={month}
        onChange={event => { if (event.target.value) setMonth(event.target.value); }} /></label>
    </div>
    <ExternalConsultationsPeriod key={month} month={month} />
  </section>;
}

function ExternalConsultationsPeriod({ month }: { month: string }) {
  const [records, setRecords] = useState<ReceiptRow[]>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void fiscalRecords(month, controller.signal)
      .then(data => setRecords([...data.records].sort((left, right) => right.date.localeCompare(left.date) || right.recordedAt.localeCompare(left.recordedAt))))
      .catch(reason => { if (!controller.signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [month]);

  if (error) return <div className="empty-state" role="alert">{error}</div>;
  if (!records) return <div className="empty-state" role="status">Carregando…</div>;
  if (!records.length) return <div className="empty-state">Nenhum lançamento nesta competência.</div>;

  const totals = new Map<string, number>();
  for (const record of records) totals.set(record.doctor, (totals.get(record.doctor) ?? 0) + record.amountCents);
  const total = [...totals.values()].reduce((sum, amount) => sum + amount, 0);

  return <>
    <div className="medical-production-summary">
      <article><small>TOTAL RECEBIDO</small><strong>{money(total)}</strong></article>
      {[...totals].map(([doctor, amount]) => <article key={doctor}><small>{doctor}</small><strong>{money(amount)}</strong></article>)}
    </div>
    <div className="table-wrap"><table>
      <thead><tr><th>Data do recebimento</th><th>Profissional</th><th>Forma de pagamento</th><th>Referência</th><th>Valor recebido</th></tr></thead>
      <tbody>{records.map(record => <tr key={record.id}>
        <td>{record.date.split("-").reverse().join("/")}</td><td>{record.doctor}</td>
        <td>{record.paymentMethod || "—"}</td><td>{record.reference || "—"}</td><td>{money(record.amountCents)}</td>
      </tr>)}</tbody>
    </table></div>
  </>;
}
