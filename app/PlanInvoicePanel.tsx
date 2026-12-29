"use client";

import { useEffect, useRef, useState } from "react";
import { previousInvoiceMonth, type PlanInvoice, type PlanInvoiceDraft } from "./plan-invoice";

type InvoiceResponse = {
  invoice?: PlanInvoice;
  preview?: PlanInvoiceDraft & { token: string };
  plans?: string[];
  error?: string;
};

const dateLabel = (date: string) => date.slice(0, 10).split("-").reverse().join("/");
const monthLabel = (month: string) => new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" })
  .format(new Date(`${month}-15T12:00:00Z`));
const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const money = (cents: number) => currency.format(cents / 100);

async function requestInvoice(params: URLSearchParams, method = "GET", signal?: AbortSignal) {
  const response = await fetch(`/api/finance/plan-invoices?${params}`, { method, signal, credentials: "same-origin" });
  const body = await response.json().catch(() => null) as InvoiceResponse | null;
  if (!body || !response.ok) throw new Error(body?.error || "Não foi possível consultar a fatura.");
  return body;
}

export function PlanInvoicePanel({ plans, today, onPaid }: {
  plans: string[];
  today: string;
  onPaid: (invoice: PlanInvoice) => void;
}) {
  const closingMonth = previousInvoiceMonth(today);
  const [month, setMonth] = useState(closingMonth);
  const [selectedPlan, setSelectedPlan] = useState("");
  const [savedPlans, setSavedPlans] = useState<string[]>([]);
  const [result, setResult] = useState<InvoiceResponse | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const mutation = useRef(false);
  const [reload, setReload] = useState(0);
  const eligiblePlans = [...new Set([...plans, ...savedPlans])];
  const plan = eligiblePlans.includes(selectedPlan) ? selectedPlan : eligiblePlans[0] || "";
  const selection = JSON.stringify([plan, month, reload]);
  const [previousSelection, setPreviousSelection] = useState<string | null>(null);
  if (selection !== previousSelection) {
    setPreviousSelection(selection);
    setLoading(Boolean(plan && month));
    setResult(null);
  }

  useEffect(() => {
    const controller = new AbortController();
    requestInvoice(new URLSearchParams(), "GET", controller.signal)
      .then(data => setSavedPlans(data.plans ?? []))
      .catch(() => { if (!controller.signal.aborted) setMessage("Não foi possível carregar os convênios das faturas registradas."); });
    return () => controller.abort();
  }, [reload]);

  useEffect(() => {
    if (!plan || !month) return;
    const controller = new AbortController();
    requestInvoice(new URLSearchParams({ plan, month }), "GET", controller.signal)
      .then(data => { if (!controller.signal.aborted) setResult(data); })
      .catch(error => { if (!controller.signal.aborted) setMessage(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [plan, month, reload]);

  const invoice = result?.invoice;
  const preview = result?.preview;
  const composition = invoice ?? preview;
  const changeSelection = (value: string, set: (value: string) => void) => {
    setResult(null);
    setMessage("");
    set(value);
  };
  const mutate = async (action: "issue" | "pay") => {
    const expected = action === "issue" ? preview?.token : invoice?.id;
    if (!expected || mutation.current) return;
    mutation.current = true;
    setSaving(true);
    setMessage("");
    try {
      const data = await requestInvoice(new URLSearchParams({ plan, month, action, expected }), "POST");
      setResult(data);
      if (action === "pay" && data.invoice?.paid) onPaid(data.invoice);
      setMessage(action === "issue" ? "Fatura emitida e gravada." : "Pagamento da fatura registrado.");
    } catch (error) {
      setResult(null);
      setMessage(error instanceof Error ? error.message : "Confira a situação da fatura.");
    } finally {
      setSaving(false);
      mutation.current = false;
    }
  };

  return <>
    <section className="panel finance-card sindi-closing">
      <div className="panel-head">
        <div><h2>Fechamento por convênio</h2><p>A emissão usa a competência anterior. Consulte as faturas gravadas pelo mês de referência.</p></div>
        {composition && <span className={invoice?.paid ? "status status-green" : "status status-amber"}>
          <i />{invoice?.paid ? "Fatura paga" : invoice ? "Aguardando pagamento" : "Aguardando fechamento"}
        </span>}
      </div>
      <div className="invoice-history-filters">
        <label className="month-filter">Convênio<select disabled={saving || !eligiblePlans.length} value={plan}
          onChange={event => changeSelection(event.target.value, setSelectedPlan)}>
          {eligiblePlans.map(name => <option key={name}>{name}</option>)}
        </select></label>
        <label className="month-filter">Competência<input type="month" disabled={saving} value={month}
          onChange={event => changeSelection(event.target.value, setMonth)} /></label>
        <button type="button" className="secondary" disabled={loading || saving} onClick={() => {
          setMessage("");
          setReload(current => current + 1);
        }}>Atualizar fatura</button>
      </div>
      {!plan && <p>Nenhum convênio com faturamento mensal disponível.</p>}
      {loading && plan && month && <p role="status">Consultando faturamento…</p>}
      {message && <p role="status">{message}</p>}
      {composition && <div className="closing-summary">
        <small>COMPETÊNCIA</small><h3>{monthLabel(month)}</h3>
        <div>
          <span><small>Consultas realizadas</small><b>{composition.lines.filter(line => line.source === "consulta").length}</b></span>
          <span><small>Medicações/procedimentos</small><b>{composition.lines.filter(line => line.source === "pedido").length}</b></span>
          <span><small>Valor da fatura</small><strong>{money(composition.totalCents)}</strong></span>
        </div>
        {!invoice && composition.priorReceipts > 0 && <p>{composition.priorReceipts} registro(s) com baixa anterior ficaram fora da emissão.</p>}
        {invoice?.paid && <p>Pagamento registrado em {dateLabel(invoice.paid.date)} por {invoice.paid.userName}.</p>}
        {!invoice?.paid && <button type="button" className="primary" disabled={loading || saving || !composition.totalCents}
          onClick={() => void mutate(invoice ? "pay" : "issue")}>
          {invoice ? "Registrar pagamento da fatura" : "Gerar fatura para a empresa"}
        </button>}
      </div>}
    </section>
    {invoice && <section className="panel sindi-invoice-document">
      <div className="invoice-actions">
        <div><b>Documento da fatura gerado</b><span>Imprima ou salve a fatura emitida em PDF.</span></div>
        <button type="button" className="primary" onClick={() => window.print()}>Imprimir / salvar PDF</button>
      </div>
      <div className="invoice-sheet">
        <header>
          <div><h2>VIVACLIN SAÚDE</h2><p>Rua Sete de Setembro • Bairro Pedra Azul • Contagem/MG</p><p>Clínica de atendimento médico e multiprofissional</p></div>
          <div><small>FATURA DE SERVIÇOS</small><strong>{invoice.number}</strong>
            <span>Emissão em {new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(new Date(invoice.issued.timestamp))}</span></div>
        </header>
        <section className="invoice-parties">
          <div><small>PRESTADOR</small><b>Vivaclin Saúde</b><span>Contagem/MG</span></div>
          <div><small>DESTINATÁRIO</small><b>{invoice.plan}</b><span>Consultas, medicações e procedimentos</span></div>
          <div><small>COMPETÊNCIA</small><b>{monthLabel(invoice.month)}</b></div>
        </section>
        <table><thead><tr><th>DATA/HORA</th><th>PACIENTE / DADOS CADASTRAIS</th><th>SERVIÇO / ITEM</th><th>RESPONSÁVEL</th><th>VALOR</th></tr></thead>
          <tbody>{invoice.lines.map(line => <tr key={`${line.source}:${line.key}`}>
            <td>{dateLabel(line.date)}<small>{line.time}</small></td>
            <td><b>{line.patient}</b>{line.source === "consulta" && <>
              <small>CPF {line.cpf || "Não informado"}</small><small>Telefone {line.phone || "Não informado"}</small></>}</td>
            <td><b>{line.service}</b><small>{line.description}</small>
              {line.quantity !== undefined && <small>{line.quantity} × {money(line.unitCents ?? 0)}</small>}</td>
            <td>{line.professional}</td><td>{money(line.amountCents)}</td>
          </tr>)}</tbody>
        </table>
        <footer>
          <div><small>SERVIÇOS E ITENS CLÍNICOS</small><b>{invoice.lines.length}</b></div>
          <div><small>VALOR TOTAL DA FATURA</small><strong>{money(invoice.totalCents)}</strong></div>
        </footer>
        <section className="invoice-certification">
          <p>Declaramos que os serviços relacionados nesta fatura foram realizados na competência indicada, conforme os registros da Vivaclin Saúde.</p>
          <div><span>Responsável pelo faturamento</span><span>Recebimento pela empresa</span></div>
        </section>
      </div>
    </section>}
  </>;
}
