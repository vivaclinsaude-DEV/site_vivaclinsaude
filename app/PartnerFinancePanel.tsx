"use client";

import { useEffect, useId, useState, useRef, type FormEvent } from "react";
import {
  cashMovementKinds, cashMovementStatus, financeToday, isFinanceDate, maxFinanceCents, parseFinanceInputs,
  partnerFinanceDefaults, partnerFinanceReport, partners,
  type CashMovement, type CashMovementAction, type CashMovementKind, type FounderPayments, type PartnerId, type PartnerFinanceInputs, type PartnerFinanceRecord,
} from "./partner-finance";

const fields = [
  ["danielle", "Consultas recebidas — Danielle"],
  ["juliana", "Consultas recebidas — Juliana"],
  ["otherRevenue", "Receitas consolidadas anteriores"],
  ["expenses", "Despesas consolidadas anteriores"],
] as const;
type Draft = Record<typeof fields[number][0], string>;
type MovementDraft = { id: string | null; kind: CashMovementKind; date: string; description: string; amount: string; partner: PartnerId };
const emptyMovement = (month: string): MovementDraft => ({
  id: null, kind: "Receita externa", date: financeToday().startsWith(month) ? financeToday() : `${month}-01`,
  description: "", amount: "", partner: "juber",
});

const formatMoney = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const money = (cents: number) => formatMoney.format(cents / 100);
const draftFor = (inputs: PartnerFinanceInputs): Draft => ({
  danielle: inputs.danielle === null ? "" : (inputs.danielle / 100).toFixed(2),
  juliana: inputs.juliana === null ? "" : (inputs.juliana / 100).toFixed(2),
  otherRevenue: (inputs.otherRevenue / 100).toFixed(2),
  expenses: (inputs.expenses / 100).toFixed(2),
});

const financeTabs = [
  ["statement", "Demonstrativo"],
  ["cash-flow", "Fluxo de caixa"],
  ["movements", "Lançamentos"],
] as const;

const cashIndicatorGroups = ["Todos", "Entradas", "Saídas", "Saldo e repasses"] as const;
const emptyFilters = { from: "", to: "", search: "", kind: "", partner: "", status: "" };
const normalizeSearch = (value: string) => value.trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");

function parseMoneyCents(input: string) {
  const text = input.trim().replace(/^R\$\s*/, "");
  if (!text) return 0;
  const brazilian = /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(text);
  const decimal = /^\d+\.\d{1,2}$/.test(text);
  if (!brazilian && !decimal) return Number.NaN;
  const normalized = brazilian ? text.replace(/\./g, "").replace(",", ".") : text;
  return Math.round(Number(normalized) * 100);
}

type ResponseBody = { record: PartnerFinanceRecord | null; cashMovements?: CashMovement[]; month?: string; error?: string };

export default function PartnerFinancePanel({ month, onMonthChange, payments, undatedPayments }: {
  month: string;
  onMonthChange: (month: string) => void;
  payments: FounderPayments;
  undatedPayments: number;
}) {
  const panelId = useId();
  const [tab, setTab] = useState<typeof financeTabs[number][0]>("statement");
  const [cashGroup, setCashGroup] = useState<typeof cashIndicatorGroups[number]>("Todos");
  const [filters, setFilters] = useState(emptyFilters);
  const [draft, setDraft] = useState(() => draftFor(partnerFinanceDefaults));
  const [record, setRecord] = useState<PartnerFinanceRecord | null>(null);
  const [movements, setMovements] = useState<CashMovement[]>([]);
  const [cashMovements, setCashMovements] = useState<CashMovement[]>([]);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [paymentDate, setPaymentDate] = useState(financeToday);
  const mutationLock = useRef(false);
  const createId = useRef<string | null>(null);
  const [movementDraft, setMovementDraft] = useState(() => emptyMovement(month));
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  const endpoint = `/api/finance/partners?month=${encodeURIComponent(month)}`;

  useEffect(() => {
    const controller = new AbortController();
    setReady(false);
    setConfirmingId(null);
    createId.current = null;
    setFilters(emptyFilters);
    fetch(endpoint, { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        const data = await response.json() as ResponseBody;
        if (!response.ok) throw new Error(data.error || "Não foi possível carregar a competência.");
        if (controller.signal.aborted) return;
        setRecord(data.record);
        setMovements(data.record?.movements ?? []);
        setCashMovements(data.cashMovements ?? []);
        setMovementDraft(emptyMovement(month));
        setDraft(draftFor(data.record ?? partnerFinanceDefaults));
        setReady(true);
      })
      .catch(error => {
        if (!controller.signal.aborted) setNotice(error.message || "Não foi possível carregar a competência.");
      });
    return () => controller.abort();
  }, [endpoint, month, reload]);

  const cents = parseMoneyCents;
  const automatic = { danielle: payments.danielle.reduce((total, amount) => total + amount, 0), juliana: payments.juliana.reduce((total, amount) => total + amount, 0) };
  const inputs = parseFinanceInputs({
    danielle: draft.danielle === "" ? null : cents(draft.danielle),
    juliana: draft.juliana === "" ? null : cents(draft.juliana),
    otherRevenue: cents(draft.otherRevenue),
    expenses: cents(draft.expenses),
  }, month);
  const validMovementDraft = Boolean(movementDraft.description.trim() && movementDraft.amount.trim() &&
    Number.isSafeInteger(cents(movementDraft.amount)) && cents(movementDraft.amount) > 0 &&
    cents(movementDraft.amount) <= maxFinanceCents && isFinanceDate(movementDraft.date));
  const report = inputs ? partnerFinanceReport(automatic, { ...inputs, movements: cashMovements }, payments) : null;
  const stagedChanges = JSON.stringify(draftFor(record ?? partnerFinanceDefaults)) !== JSON.stringify(draft);
  const pendingExpenses = movements.filter(item => item.status === "pending" && item.kind === "Despesa").reduce((sum,item)=>sum+item.amount,0);
  const pendingReceipts = movements.filter(item => item.status === "pending" && item.kind !== "Despesa").reduce((sum,item)=>sum+item.amount,0);
  const movementInProgress = Boolean(movementDraft.id || movementDraft.description || movementDraft.amount);
  const dirty = stagedChanges || movementInProgress;

  const search = normalizeSearch(filters.search);
  const invalidDateRange = Boolean(filters.from && filters.to && filters.from > filters.to);
  const visibleMovements = invalidDateRange ? [] : movements.filter(item =>
    (!filters.from || item.date >= filters.from) && (!filters.to || item.date <= filters.to) &&
    (!filters.kind || item.kind === filters.kind) && (!filters.partner || item.partner === filters.partner) &&
    (!filters.status || cashMovementStatus(item) === filters.status) &&
    (!search || normalizeSearch(item.description).includes(search)),
  ).sort((a, b) => a.date.localeCompare(b.date) || a.description.localeCompare(b.description, "pt-BR"));
  const [yearNumber, monthNumber] = month.split("-").map(Number);
  const monthEnd = `${month}-${new Date(Date.UTC(yearNumber, monthNumber, 0)).getUTCDate()}`;
  const cashIndicators = report ? [
    ["Entradas", "Entradas", report.gross],
    ["Entradas", "Receitas", report.otherRevenue],
    ["Entradas", "Aportes", report.contributions],
    ["Entradas", "Total", report.gross + report.otherRevenue + report.contributions],
    ["Saídas", "Médicas", report.remuneration],
    ["Saídas", "Desp. operacionais", report.expenses],
    ["Saídas", "Total saídas", report.remuneration + report.expenses],
    ["Saldo e repasses", "Saldo do mês", report.cashAfterContributions],
    ["Saldo e repasses", "Repasses disp.", report.availableCommission],
    ["Saldo e repasses", "Saldo repasses", report.cashAfterContributions - report.availableCommission],
  ] as const : [];

  async function mutateMovement(action: CashMovementAction) {
    if (!ready || busy || mutationLock.current) return;
    const nextMonth = "movement" in action ? action.movement.date.slice(0, 7) : month;
    if (nextMonth !== month && stagedChanges) {
      setNotice("Salve ou descarte os ajustes manuais antes de trocar a competência do lançamento.");
      return;
    }
    mutationLock.current = true;
    setBusy(true); setNotice("");
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...action, revision: record?.revision ?? null }),
      });
      const data = await response.json() as ResponseBody;
      if (!response.ok || !data.record) throw new Error(data.error || "Não foi possível gravar o lançamento.");
      setRecord(data.record);
      setMovements(data.record.movements ?? []);
      setCashMovements(data.cashMovements ?? []);
      setMovementDraft(emptyMovement(data.month || month));
      setConfirmingId(null);
      createId.current = null;
      setNotice(action.action === "confirm" ? "Pagamento ou recebimento confirmado e gravado." :
        action.action === "remove" ? "Lançamento removido." : `Lançamento gravado na competência ${(data.month || month).split("-").reverse().join("/")}.`);
      if (data.month && data.month !== month) {
        setReady(false);
        onMonthChange(data.month);
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não foi possível gravar o lançamento. Confira a conexão.");
    } finally {
      mutationLock.current = false;
      setBusy(false);
    }
  }

  async function stageMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validMovementDraft || busy || mutationLock.current) return;
    const id = movementDraft.id ?? (createId.current ??= crypto.randomUUID());
    const movement: CashMovement = {
      id, kind: movementDraft.kind, date: movementDraft.date,
      description: movementDraft.description.trim(), amount: cents(movementDraft.amount),
      partner: movementDraft.kind === "Aporte" ? movementDraft.partner : null,
    };
    await mutateMovement(movementDraft.id ? { action: "edit", movement } : { action: "create", movement });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!inputs || !ready || busy || movementInProgress || mutationLock.current) return;
    mutationLock.current = true;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inputs, revision: record?.revision ?? null }),
      });
      const data = await response.json() as ResponseBody;
      if (!response.ok || !data.record) throw new Error(data.error || "Não foi possível salvar os valores.");
      setRecord(data.record);
      setDraft(draftFor(data.record));
      setMovements(data.record.movements ?? []);
      setCashMovements(data.cashMovements ?? []);
      setNotice("Valores da competência salvos.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não foi possível salvar os valores.");
    } finally {
      mutationLock.current = false;
      setBusy(false);
    }
  }

  return <section className="panel finance-card partner-finance">
    <div className="panel-head">
      <div><h2>Demonstrativo societário</h2><p>70% para a médica e 30% reservados no caixa. Cada novo sócio tem 15% sobre o bruto recebido, com liberação após as despesas.</p></div>
      <label className="month-filter">Competência<input type="month" value={month} disabled={busy} onChange={event => {
        if (event.target.value && (!dirty || window.confirm("Trocar a competência sem salvar os valores editados?"))) {
          onMonthChange(event.target.value);
        }
      }} /></label>
    </div>
    {ready && <>
      <div className="partner-finance-tabs" role="tablist" aria-label="Demonstrativo societário">
        {financeTabs.map(([id, label], index) => <button key={id} type="button" role="tab"
          id={`${panelId}-tab-${id}`} aria-controls={`${panelId}-${id}`} aria-selected={tab === id}
          tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}
          onKeyDown={event => {
            const targets: Record<string, number> = {
              ArrowLeft: (index + financeTabs.length - 1) % financeTabs.length,
              ArrowRight: (index + 1) % financeTabs.length,
              Home: 0,
              End: financeTabs.length - 1,
            };
            if (!Object.hasOwn(targets, event.key)) return;
            event.preventDefault();
            const next = financeTabs[targets[event.key]][0];
            setTab(next);
            document.getElementById(`${panelId}-tab-${next}`)?.focus();
          }}>{label}</button>)}
      </div>
      <section className="partner-finance-movements" role="tabpanel" id={`${panelId}-movements`}
        aria-labelledby={`${panelId}-tab-movements`} hidden={tab !== "movements"}>
        <h3>Lançamentos de caixa</h3>
        {report && <p aria-live="polite">Saldo realizado do mês antes dos repasses: <strong>{money(report.cashAfterContributions)}</strong></p>}
        <p>Informe o vencimento, a descrição e o valor. O lançamento é gravado imediatamente na competência do vencimento e só entra no caixa após a baixa, na data efetiva do pagamento ou recebimento.</p>
        <dl className="partner-finance-summary"><div><dt>Despesas a pagar nesta competência</dt><dd>{money(pendingExpenses)}</dd></div><div><dt>Entradas a receber nesta competência</dt><dd>{money(pendingReceipts)}</dd></div></dl>
        <form onSubmit={stageMovement}>
          <div className="partner-finance-fields">
            <label>Tipo<select value={movementDraft.kind} disabled={busy} onChange={event => setMovementDraft(current => ({ ...current, kind: event.target.value as CashMovementKind }))}>
              {cashMovementKinds.map(kind => <option key={kind}>{kind}</option>)}
            </select></label>
            <label>Data de vencimento<input type="date" required value={movementDraft.date} disabled={busy}
              onChange={event => setMovementDraft(current => ({ ...current, date: event.target.value }))} /></label>
            <label>Descrição<input required maxLength={160} value={movementDraft.description} disabled={busy}
              onChange={event => setMovementDraft(current => ({ ...current, description: event.target.value }))} /></label>
            <label>Valor (R$)<input required type="text" inputMode="decimal" placeholder="0,00" value={movementDraft.amount} disabled={busy}
              onChange={event => setMovementDraft(current => ({ ...current, amount: event.target.value }))} /></label>
            {movementDraft.kind === "Aporte" && <label>Sócio(a)<select value={movementDraft.partner} disabled={busy}
              onChange={event => setMovementDraft(current => ({ ...current, partner: event.target.value as PartnerId }))}>
              {partners.map(partner => <option key={partner.id} value={partner.id}>{partner.name}</option>)}
            </select></label>}
          </div>
          <div className="partner-finance-actions">
            <button className="secondary" disabled={busy || !validMovementDraft}>
              {movementDraft.id ? "Aplicar edição" : "Adicionar lançamento"}
            </button>
            {movementInProgress && <button className="secondary" type="button" disabled={busy}
              onClick={() => { createId.current = null; setMovementDraft(emptyMovement(month)); }}>Limpar lançamento</button>}
          </div>
        </form>
        <fieldset className="partner-finance-filters">
          <legend>Filtrar lançamentos</legend>
          <div className="partner-finance-fields">
            <label>Busca na descrição<input type="search" value={filters.search}
              onChange={event => setFilters(current => ({ ...current, search: event.target.value }))} /></label>
            <label>Tipo de lançamento<select value={filters.kind}
              onChange={event => setFilters(current => ({ ...current, kind: event.target.value, partner: event.target.value === "Aporte" ? current.partner : "" }))}>
              <option value="">Todos os tipos</option>
              {cashMovementKinds.map(kind => <option key={kind}>{kind}</option>)}
            </select></label>
            <label>Sócio do aporte<select value={filters.partner} disabled={Boolean(filters.kind && filters.kind !== "Aporte")}
              onChange={event => setFilters(current => ({ ...current, partner: event.target.value }))}>
              <option value="">Todos os sócios</option>
              {partners.map(partner => <option key={partner.id} value={partner.id}>{partner.name}</option>)}
            </select></label>
            <label>Situação<select value={filters.status} onChange={event=>setFilters(current=>({...current,status:event.target.value}))}>
              <option value="">Todas as situações</option>
              {["Pendente","Vencido","Confirmado","Histórico"].map(status=><option key={status}>{status}</option>)}
            </select></label>
            <label>Data inicial<input type="date" min={`${month}-01`} max={monthEnd} value={filters.from}
              onChange={event => setFilters(current => ({ ...current, from: event.target.value }))} /></label>
            <label>Data final<input type="date" min={`${month}-01`} max={monthEnd} value={filters.to}
              onChange={event => setFilters(current => ({ ...current, to: event.target.value }))} /></label>
          </div>
          <button className="secondary" type="button" onClick={() => setFilters(emptyFilters)}>Limpar filtros</button>
          <small role="status">{invalidDateRange ? "A data inicial deve ser anterior ou igual à data final." : `${visibleMovements.length} de ${movements.length} lançamentos`}</small>
        </fieldset>
        {visibleMovements.length > 0 && <div className="table-wrap"><table>
          <caption>Lançamentos da competência</caption>
          <thead><tr><th>Vencimento</th><th>Tipo</th><th>Descrição</th><th>Valor</th><th>Situação</th><th>Data da baixa</th><th>Ações</th></tr></thead>
          <tbody>{visibleMovements.map(item => <tr key={item.id}>
            <td>{item.date.split("-").reverse().join("/")}</td>
            <td>{item.kind}{item.partner && ` · ${partners.find(partner => partner.id === item.partner)?.name}`}</td>
            <td className="cash-movement-description">{item.description}</td><td>{money(item.amount)}</td>
            <td>{cashMovementStatus(item)}</td>
            <td>{item.paidOn ? item.paidOn.split("-").reverse().join("/") : item.status === undefined ? item.date.split("-").reverse().join("/") : "—"}
              {item.confirmedBy && <small> · {item.confirmedBy}</small>}</td>
            <td>
              {item.status !== "confirmed" && <><button className="secondary" type="button" disabled={busy || movementInProgress || confirmingId !== null} onClick={() => setMovementDraft({
                id: item.id, kind: item.kind, date: item.date, description: item.description, amount: (item.amount / 100).toFixed(2), partner: item.partner ?? "juber",
              })}>Editar</button>{" "}<button className="secondary" type="button" disabled={busy || movementInProgress || confirmingId !== null}
                onClick={() => { if (window.confirm("Remover este lançamento da competência?")) void mutateMovement({ action: "remove", id: item.id }); }}>Remover</button>{" "}</>}
              {item.status === "pending" && confirmingId !== item.id && <button className="primary" type="button" disabled={busy || movementInProgress || confirmingId !== null} onClick={() => { setConfirmingId(item.id); setPaymentDate(financeToday()); }}>
                {item.kind === "Despesa" ? "Confirmar pagamento" : "Confirmar recebimento"}
              </button>}
              {confirmingId === item.id && <div className="partner-finance-actions">
                <label>Data efetiva<input type="date" max={financeToday()} value={paymentDate} onChange={event=>setPaymentDate(event.target.value)} disabled={busy}/></label>
                <button className="primary" type="button" disabled={busy || !isFinanceDate(paymentDate) || paymentDate > financeToday()} onClick={()=>void mutateMovement({ action: "confirm", id:item.id, paidOn:paymentDate })}>Confirmar baixa</button>
                <button className="secondary" type="button" disabled={busy} onClick={()=>setConfirmingId(null)}>Cancelar</button>
              </div>}
            </td>
          </tr>)}</tbody>
        </table></div>}
        {movements.length === 0 && <p>Nenhum lançamento avulso nesta competência.</p>}
        {movements.length > 0 && visibleMovements.length === 0 && !invalidDateRange && <p>Nenhum lançamento corresponde aos filtros.</p>}
      </section>
      <section role="tabpanel" id={`${panelId}-cash-flow`} aria-labelledby={`${panelId}-tab-cash-flow`} hidden={tab !== "cash-flow"}>
        <h3>Fluxo de caixa da competência</h3>
        {report && <>
          <label className="cash-indicator-filter">Indicadores<select value={cashGroup}
            onChange={event => setCashGroup(event.target.value as typeof cashGroup)}>
            {cashIndicatorGroups.map(group => <option key={group}>{group}</option>)}
          </select></label>
          <div className="partner-cash-scroll" role="region" aria-label="Indicadores do fluxo de caixa" tabIndex={0}>
            <dl className="partner-finance-summary partner-cash-row">
              {cashIndicators.filter(([group]) => cashGroup === "Todos" || group === cashGroup)
                .map(([, label, value]) => <div key={label}><dt>{label}</dt><dd>{money(value)}</dd></div>)}
            </dl>
          </div>
          <p>O saldo considera somente movimentos efetivamente confirmados pela data da baixa e valores consolidados anteriores. Os lançamentos históricos são preservados. O saldo projetado deduz os repasses disponíveis.</p>
        </>}
        <button type="button" className="secondary" onClick={() => {
          setTab("movements");
          document.getElementById(`${panelId}-tab-movements`)?.focus();
        }}>Ver lançamentos</button>
      </section>
      <section role="tabpanel" id={`${panelId}-statement`} aria-labelledby={`${panelId}-tab-statement`} hidden={tab !== "statement"}>
        <form id={`${panelId}-save`} onSubmit={save}>
          <h3>Recebimentos e ajustes da competência</h3>
          <p>Os recebimentos automáticos seguem a data do pagamento. Um total manual substitui os recebimentos automáticos da médica naquela competência. Use os campos consolidados para valores anteriores ao registro por lançamento.</p>
          {undatedPayments > 0 && <p role="status">Há {undatedPayments} pagamento(s) sem data de recebimento entre as consultas realizadas nesta competência. Inclua os valores no total conciliado da médica no mês em que entraram.</p>}
          <div className="partner-finance-fields">
            {fields.map(([field, label]) => <label key={field}>{label}
              <input type="text" inputMode="decimal" disabled={busy} value={draft[field]}
                placeholder={field === "danielle" || field === "juliana" ? (automatic[field] / 100).toFixed(2) : "0,00"}
                onChange={event => setDraft(current => ({ ...current, [field]: event.target.value }))} />
              {(field === "danielle" || field === "juliana") && <small>Automático: {money(automatic[field])}</small>}
            </label>)}
          </div>
        </form>
        {report && <>
          <dl className="partner-finance-summary">
            {[
              ["Entradas", report.gross],
              ["Médicas", report.remuneration],
              ["Retenção da clínica", report.retained],
              ["Receitas", report.otherRevenue],
              ["Receita disponível", report.clinicRevenue],
              ["Desp. operacionais", report.expenses],
              ["Resultado do mês", report.result],
              ["Resultado p/ rateio", report.distributable],
            ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{money(Number(value))}</dd></div>)}
          </dl>
          <div className="table-wrap"><table>
            <caption>Apuração por sócio</caption>
            <thead><tr><th scope="col">Sócio(a)</th><th scope="col">Cota</th><th scope="col">Remuneração médica</th><th scope="col">15% apurados</th><th scope="col">Repasse disponível</th><th scope="col">Repasse retido</th><th scope="col">Parcela do resultado</th><th scope="col">Aportes</th><th scope="col">Saldo individual</th></tr></thead>
            <tbody>{report.rows.map(row => <tr key={row.id}>
              <th scope="row">{row.name}</th><td>{row.share}%</td><td>{money(row.production)}</td><td>{money(row.commission)}</td>
              <td>{money(row.available)}</td><td>{money(row.deferred)}</td><td>{money(row.allocation)}</td><td>{money(row.contribution)}</td><td>{money(row.balance)}</td>
            </tr>)}</tbody>
            <tfoot><tr><th scope="row">Total</th><td>100%</td><td>{money(report.remuneration)}</td>
              <td>{money(report.rows.reduce((total, row) => total + row.commission, 0))}</td><td>{money(report.availableCommission)}</td>
              <td>{money(report.rows.reduce((total, row) => total + row.deferred, 0))}</td><td>{money(report.distributable)}</td><td>{money(report.contributions)}</td>
            </tr></tfoot>
          </table></div>
          <p>O repasse disponível usa a reserva das consultas após as despesas. Aportes reforçam o saldo de caixa. O rateio societário usa o resultado restante após deduzir o repasse disponível. O saldo individual soma a remuneração, o repasse disponível e a parcela do resultado. A tabela apresenta a apuração por mês.</p>
      </>}
      <details>
        <summary>Entrada dos novos sócios</summary>
        <p>Valor de referência da clínica de {money(4428571)}. Entradas previstas de {money(664286)} para Juber e {money(664286)} para Alexandre, totalizando {money(1328572)}.</p>
      </details>
      </section>
      {!inputs && <p role="alert">Confira os valores dos ajustes da competência. Use até duas casas decimais.</p>}
      <div className="partner-finance-actions">
        <button className="primary" type="submit" form={`${panelId}-save`} disabled={busy || !inputs || movementInProgress || !stagedChanges && record !== null}>Salvar valores</button>
        <button className="secondary" type="button" disabled={busy} onClick={() => {
          if (dirty && !window.confirm("Recarregar os valores salvos e descartar as edições?")) return;
          setReady(false);
          setNotice("");
          setReload(current => current + 1);
        }}>Recarregar</button>
        <small>{dirty ? "Prévia com alterações ainda não salvas" : record ? `Última gravação: ${new Date(record.updatedAt).toLocaleString("pt-BR")} — ${record.updatedBy}` : "Competência sem valores informados"}</small>
      </div>
    </>}
    {notice && <p role="status">{notice}</p>}
    {!ready && (notice ? <button className="secondary" onClick={() => { setNotice(""); setReload(current => current + 1); }}>Tentar novamente</button> : <p role="status">Carregando competência…</p>)}
  </section>;
}
