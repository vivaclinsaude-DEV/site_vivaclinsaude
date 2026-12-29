"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { isCardMethod, rateKey, receiptAmounts, receiptHistory, receiptMethods, type CardRate, type ReceiptAccount, type ReceiptMethod, type ReceiptsLedger } from "./receipts-ledger";

type Account = ReceiptAccount & { canReceive: boolean; payment: { managed: boolean; receivedCents: number; pendingCents: number };
  history?: { method: string; date?: string; principalCents: number; reversed?: boolean }[] };
type PanelData = { accounts: Account[]; ledger: ReceiptsLedger; rates: (CardRate & { version: string })[];
  configuredRates?: CardRate[]; rateHistory?: { rate: CardRate; actor: string; at: string; reason: string }[];
  permissions: { admin: boolean; finance: boolean; reception: boolean } };
type Part = { id: number; method: ReceiptMethod; value: string; rateKey: string; reference: string;
  passSurcharge: boolean; actualSurcharge: string; surchargeReason: string };
const url = "/api/finance/receipts";
const money = (amount: number) => (amount / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const centavos = (value: string) => /^\d+(?:[.,]\d{1,2})?$/.test(value) ? Math.round(Number(value.replace(",", ".")) * 100) : undefined;
const blankPart = (id: number): Part => ({
  id, method: "Pix", value: "", rateKey: "", reference: "",
  passSurcharge: false, actualSurcharge: "", surchargeReason: "",
});

async function loadReceipts(signal?: AbortSignal): Promise<PanelData> {
  const response = await fetch(url, { signal, cache: "no-store" });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Falha ao consultar recebimentos.");
  return result;
}

export function ReceiptsPanel({ onChanged, checkInAccountKey, onBackFromRates }: { onChanged?: () => void; checkInAccountKey?: string; onBackFromRates?: () => void }) {
  const [data, setData] = useState<PanelData>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [accountKey, setAccountKey] = useState(checkInAccountKey ?? "");
  const [parts, setParts] = useState<Part[]>([blankPart(0)]);
  const [originalValue, setOriginalValue] = useState("");
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const [edited, setEdited] = useState<{ action: "reconcile" | "reverse" | "document"; receiptId: string }>();
  const [rateDraft, setRateDraft] = useState<CardRate>();
  const [showRateForm, setShowRateForm] = useState(false);
  const [rateMethod, setRateMethod] = useState<CardRate["method"]>("Cartão de débito");
  const [rateInstallments, setRateInstallments] = useState(1);
  const [rateDirty, setRateDirty] = useState(false);
  const [rateFormKey, setRateFormKey] = useState(0);
  const partSequence = useRef(0);
  const pending = useRef<{ fingerprint: string; operationId: string } | null>(null);
  const inFlight = useRef(false);
  useEffect(() => {
    const abort = new AbortController();
    void loadReceipts(abort.signal)
      .then(result => { if (!abort.signal.aborted) setData(result); })
      .catch(error => { if (!abort.signal.aborted) setNotice(error.message); });
    return () => abort.abort();
  }, []);
  const submit = async (operation: Record<string, unknown>) => {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    setNotice("");
    const fingerprint = JSON.stringify(operation);
    if (pending.current?.fingerprint !== fingerprint) pending.current = { fingerprint, operationId: crypto.randomUUID() };
    try {
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...operation, operationId: pending.current.operationId }) });
      const result = await response.json();
      if (!response.ok) {
        if (response.status < 500) pending.current = null;
        if (response.status === 409) void loadReceipts().then(setData).catch(() => undefined);
        throw new Error(result.error);
      }
      pending.current = null;
      setNotice("Operação registrada.");
      void loadReceipts().then(setData).catch(error => setNotice(`Operação registrada. ${error.message}`));
      onChanged?.();
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Confira o status antes de repetir a operação.");
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  if (onBackFromRates) return <section className="panel module-panel config-manager">
    <div className="config-manager-head"><button type="button" className="secondary" data-module-back disabled={busy} onClick={() => {
      if (!rateDirty || window.confirm("Descartar alterações não salvas?")) onBackFromRates();
    }}>← Voltar</button><h2>Taxas financeiras</h2></div>
    {notice && <p role="status">{notice}</p>}
    {!data && !notice && <p>Carregando taxas…</p>}
    {data?.permissions.admin && <button type="button" className="primary" disabled={busy} onClick={() => {
      if (rateDirty && !window.confirm("Descartar alterações não salvas?")) return;
      setRateDraft(undefined); setRateMethod("Cartão de débito"); setRateInstallments(1); setRateDirty(false);
      setRateFormKey(key => key + 1); setShowRateForm(true);
    }}>Nova configuração de taxa</button>}
    {data?.configuredRates?.length ? <div className="table-wrap rate-config-table"><table>
      <thead><tr><th>Adquirente</th><th>Modalidade</th><th>Parcelas</th><th>Taxa</th><th>Acréscimo</th><th>Situação</th><th>Ações</th></tr></thead>
      <tbody>{data.configuredRates.map(rate => <tr key={rateKey(rate)}>
        <td>{rate.acquirer}</td><td>{rate.method}</td><td>{rate.maxInstallments !== undefined ? `Padrão até ${rate.maxInstallments}x` : `${rate.installments}x`}</td>
        <td>{rate.feeBps / 100}%</td><td>{rate.surchargeBps / 100}%</td><td>{rate.active === false ? "Inativa" : "Ativa"}</td>
        <td><button type="button" className="secondary" disabled={busy} onClick={() => {
          if (rateDirty && !window.confirm("Descartar alterações não salvas?")) return;
          setRateDraft(rate); setRateMethod(rate.method); setRateInstallments(rate.installments); setRateDirty(false);
          setRateFormKey(key => key + 1); setShowRateForm(true);
        }}>Editar</button></td>
      </tr>)}</tbody>
    </table></div> : data && <p>Nenhuma taxa cadastrada.</p>}
    {data?.permissions.admin && showRateForm && <form key={rateFormKey} className="form-grid rate-config-form" onChange={() => setRateDirty(true)} onSubmit={async event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      const maximum = String(fields.get("maxInstallments") ?? "").trim();
      if (await submit({ action: "rate", acquirer: rateDraft?.acquirer ?? fields.get("acquirer"), method: rateDraft?.method ?? fields.get("method"),
        installments: rateDraft?.installments ?? Number(fields.get("installments")), active: fields.has("active"),
        ...(maximum ? { maxInstallments: Number(maximum) } : {}), feeBps: centavos(String(fields.get("fee"))),
        surchargeBps: centavos(String(fields.get("surcharge"))), reason: fields.get("reason") })) {
        setRateDraft(undefined); setRateDirty(false); setShowRateForm(false);
      }
    }}>
      <label>Adquirente<input name="acquirer" required maxLength={80} defaultValue={rateDraft?.acquirer} readOnly={Boolean(rateDraft)} /></label>
      <label>Modalidade<select name="method" value={rateMethod} disabled={Boolean(rateDraft)} onChange={event => {
        setRateMethod(event.target.value as CardRate["method"]); setRateInstallments(1);
      }}><option>Cartão de débito</option><option>Cartão de crédito</option></select></label>
      <label>Quantidade de parcelas<input name="installments" type="number" min="1" max="48" value={rateInstallments} required readOnly={Boolean(rateDraft) || rateMethod === "Cartão de débito"} onChange={event => setRateInstallments(Number(event.target.value))} /></label>
      {rateMethod === "Cartão de crédito" && rateInstallments === 1 && <label>Limite da taxa padrão<input name="maxInstallments" type="number" min="1" max="48" defaultValue={rateDraft?.maxInstallments} />
        <small>Vale para parcelas sem taxa específica.</small></label>}
      <label>Taxa (%)<input name="fee" inputMode="decimal" required defaultValue={rateDraft && String(rateDraft.feeBps / 100)} /></label>
      <label>Acréscimo (%)<input name="surcharge" inputMode="decimal" required defaultValue={rateDraft && String(rateDraft.surchargeBps / 100)} /></label>
      <label className="form-check"><input type="checkbox" name="active" defaultChecked={rateDraft?.active !== false} /> Configuração ativa</label>
      <label>Motivo da alteração<input name="reason" required maxLength={400} /></label>
      <div className="rate-config-actions"><button type="button" className="secondary" disabled={busy} onClick={() => {
        if (!rateDirty || window.confirm("Descartar alterações não salvas?")) { setShowRateForm(false); setRateDirty(false); }
      }}>Cancelar</button><button className="primary" disabled={busy}>Salvar configuração</button></div>
    </form>}
    {Boolean(data?.rateHistory?.length) && <details><summary>Histórico de alterações</summary><ul>{[...(data?.rateHistory ?? [])].reverse().map(({ rate, actor, at, reason }, index) =>
      <li key={`${at}-${index}`}>{new Date(at).toLocaleString("pt-BR")} · {actor} · {rate.acquirer} · {rate.method} {rate.installments}x · {rate.feeBps / 100}% · {rate.active === false ? "Inativa" : "Ativa"} · {reason}</li>)}</ul></details>}
  </section>;
  if (!data) return <section className="panel module-panel"><p role="status">{notice || "Carregando recebimentos…"}</p></section>;
  const account = data.accounts.find(item => item.key === accountKey);
  const canEnterReceipt = checkInAccountKey
    ? account?.canReceive && (account.originalCents === 0 || account.payment.pendingCents > 0)
    : Boolean(account || accountKey === "external-other");
  const eligible = data.accounts.filter(item => item.canReceive && (item.originalCents === 0 || item.payment.pendingCents > 0));
  const originalCents = account?.originalCents || centavos(originalValue);
  const receivedCents = account?.payment.receivedCents ?? 0;
  const draftTotals = parts.reduce((totals, part) => {
    const original = centavos(part.value) ?? 0;
    const rate = data.rates.find(item => rateKey(item) === part.rateKey);
    const amounts = receiptAmounts(original, rate, part.passSurcharge, centavos(part.actualSurcharge));
    return { informed: totals.informed + original, surcharge: totals.surcharge + amounts.surchargeCents };
  }, { informed: 0, surcharge: 0 });
  const remainingCents = originalCents === undefined ? undefined : originalCents - receivedCents - draftTotals.informed;
  const updatePart = (id: number, patch: Partial<Part>) =>
    setParts(current => current.map(part => part.id === id ? { ...part, ...patch } : part));
  const receive = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (parts.some(part => part.passSurcharge && part.actualSurcharge !== "" && centavos(part.actualSurcharge) === undefined)) {
      setNotice("Informe um valor de acréscimo válido.");
      return;
    }
    if (await submit({
      action: "receive", key: accountKey, receivedOn: form.get("receivedOn"), originalCents: centavos(String(form.get("original") ?? "")),
      ownerName: form.get("ownerName"), professional: form.get("professional"), serviceDate: form.get("serviceDate"), document: form.get("document"),
      parts: parts.map(part => ({
        method: part.method, originalCents: centavos(part.value), rateKey: part.rateKey, reference: part.reference,
        rateVersion: data.rates.find(rate => rateKey(rate) === part.rateKey)?.version,
        ...(isCardMethod(part.method) ? { passSurcharge: part.passSurcharge } : {}),
        ...(part.passSurcharge && part.actualSurcharge !== "" ? {
          actualSurchargeCents: centavos(part.actualSurcharge), surchargeReason: part.surchargeReason.trim() || undefined,
        } : {}),
      })),
    })) {
      setParts([blankPart(++partSequence.current)]);
      setAccountKey(checkInAccountKey ?? "");
      setOriginalValue("");
    }
  };
  const act = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if (await submit({ ...edited, reason: fields.get("reason"), date: fields.get("date"), reference: fields.get("reference"),
      document: fields.get("document"), creditedCents: centavos(String(fields.get("credited") ?? "")),
      effectiveFeeCents: centavos(String(fields.get("effectiveFee") ?? "")),
      settled: fields.has("settled"), authorized: fields.has("authorized") })) setEdited(undefined);
  };
  return <section className="panel module-panel">
    <h2>{checkInAccountKey ? "Recebimento no check-in" : "Recebimentos e conciliação"}</h2>
    {checkInAccountKey && account && <div className="checkin-receipt-history">
      <h3>{account.patient || account.ownerName}</h3>
      {!canEnterReceipt && <p>Consulta {money(account.originalCents)} · Recebido {money(account.payment.receivedCents)} · Saldo {money(account.payment.pendingCents)}</p>}
      {account.history?.length ? <ul>{account.history.map((entry, index) =>
        <li key={index}>{entry.method} · {money(entry.principalCents)} · {entry.date?.slice(0, 10).split("-").reverse().join("/") || "Data não registrada"}{entry.reversed && " · Estornado"}</li>
      )}</ul> : <p>Nenhum recebimento anterior.</p>}
    </div>}
    {notice && <p role="status">{notice}</p>}
    {checkInAccountKey && !canEnterReceipt && <p>Atendimento sem saldo disponível para recebimento neste fluxo.</p>}
    <form className="receipt-entry" onSubmit={receive}>
      <div className="form-grid receipt-fields">
        {checkInAccountKey ? account && <p>{account.patient || account.ownerName} · {account.serviceDate}{account.service && ` · ${account.service}`}</p> :
        <label>Atendimento<select required value={accountKey} onChange={event => {
          setAccountKey(event.target.value);
          setOriginalValue("");
          setParts([blankPart(++partSequence.current)]);
        }}>
          <option value="">Selecione</option>
          {data.permissions.finance && <option value="external-other">Outro lançamento externo</option>}
          {eligible.map(item => <option key={item.key} value={item.key}>{item.serviceDate} · {item.patient || item.ownerName} · {item.service ? `${item.service} · ` : ""}{item.owner} · {item.originalCents ? money(item.payment.pendingCents) : "Informe o valor original"}</option>)}
        </select></label>}
        <label>Data de recebimento<input name="receivedOn" type="date" required defaultValue={today()} max={today()} /></label>
        <label>Referência de documento fiscal<input name="document" maxLength={160} /></label>
        {accountKey === "external-other" && <>
          <label>Titular<input name="ownerName" required maxLength={160} /></label>
          <label>Profissional responsável<input name="professional" required maxLength={160} /></label>
          <label>Data do atendimento<input name="serviceDate" type="date" required /></label>
        </>}
        {(accountKey === "external-other" || (account && !account.originalCents)) &&
          <label>Valor original do atendimento em R$<input name="original" inputMode="decimal" required value={originalValue} onChange={event => setOriginalValue(event.target.value)} /></label>}
      </div>
      {canEnterReceipt && <>
        {parts.map(part => {
          const card = data.rates.find(rate => rateKey(rate) === part.rateKey);
          const compatibleRates = data.rates.filter(rate => rate.method === part.method);
          const acquirers = [...new Set(compatibleRates.map(rate => rate.acquirer))];
          const installments = compatibleRates.filter(rate => rate.acquirer === card?.acquirer).sort((a, b) => a.installments - b.installments);
          const amount = receiptAmounts(centavos(part.value) ?? 0, card, part.passSurcharge, centavos(part.actualSurcharge));
          return <fieldset key={part.id} className="receipt-part" disabled={busy}>
            <legend>Forma de pagamento</legend>
            <div className="form-grid receipt-row">
            <label className="receipt-method">Forma<select value={part.method} onChange={event => {
              const method = event.target.value as ReceiptMethod;
              const rates = data.rates.filter(item => item.method === method).sort((a, b) => a.installments - b.installments);
              const defaultRate = rates[0] && rates.every(item => item.acquirer === rates[0].acquirer) ? rates[0] : undefined;
              updatePart(part.id, { method, rateKey: defaultRate ? rateKey(defaultRate) : "", passSurcharge: isCardMethod(method) && part.passSurcharge, actualSurcharge: "", surchargeReason: "" });
            }}>
              {receiptMethods.map(method => <option key={method}>{method}</option>)}</select></label>
            <label className="receipt-principal">Valor principal (R$)<input required inputMode="decimal" value={part.value} onChange={event => updatePart(part.id, { value: event.target.value })} /></label>
            {isCardMethod(part.method) && <label className="receipt-acquirer">Adquirente<select required value={card?.acquirer ?? ""} onChange={event => {
              const rate = compatibleRates.filter(item => item.acquirer === event.target.value).sort((a, b) => a.installments - b.installments)[0];
              updatePart(part.id, { rateKey: rate ? rateKey(rate) : "", actualSurcharge: "", surchargeReason: "" });
            }}>
              <option value="">Selecione a configuração</option>
              {acquirers.map(acquirer => <option key={acquirer}>{acquirer}</option>)}
            </select></label>}
            {part.method === "Cartão de crédito" && <label className="receipt-installments">Parcelas<select required disabled={!card} value={part.rateKey}
              onChange={event => updatePart(part.id, { rateKey: event.target.value, actualSurcharge: "", surchargeReason: "" })}>
              {installments.map(rate => <option key={rateKey(rate)} value={rateKey(rate)}>{rate.installments}x</option>)}
            </select></label>}
            {isCardMethod(part.method) && <label className="form-check receipt-pass"><input type="checkbox" disabled={!card} checked={part.passSurcharge}
              onChange={event => updatePart(part.id, { passSurcharge: event.target.checked, actualSurcharge: "", surchargeReason: "" })} />
              Repassar acréscimo da maquininha ao paciente</label>}
            <div className="receipt-charge"><small>A cobrar</small><b>{money(amount.grossCents)}</b></div>
            {card && <small className="receipt-applied-rate">
              {data.permissions.finance && <span>Taxa {card.feeBps / 100}% · </span>}
              Acréscimo configurado {card.surchargeBps / 100}%
            </small>}
            {parts.length > 1 && <button type="button" className="secondary receipt-remove" onClick={() => setParts(current => current.filter(item => item.id !== part.id))}>Remover</button>}
            </div>
            {isCardMethod(part.method) && !compatibleRates.length && <small role="status">Solicite uma taxa ativa em Configurações → Taxas financeiras.</small>}
            <details open={part.actualSurcharge !== "" ? true : undefined}>
              <summary>Comprovante{card && part.passSurcharge && data.permissions.admin ? " e ajuste excepcional" : ""}</summary>
              <div className="form-grid receipt-fields">
                <label>Referência do comprovante<input maxLength={160} value={part.reference} onChange={event => updatePart(part.id, { reference: event.target.value })} /></label>
                {card && part.passSurcharge && data.permissions.admin && <>
                  <label>Acréscimo informado pela maquininha (R$)<input inputMode="decimal" value={part.actualSurcharge}
                    onChange={event => updatePart(part.id, { actualSurcharge: event.target.value })} /></label>
                  {part.actualSurcharge !== "" && <label>Motivo do ajuste (opcional)<input maxLength={400} value={part.surchargeReason}
                    onChange={event => updatePart(part.id, { surchargeReason: event.target.value })} /></label>}
                </>}
              </div>
            </details>
          </fieldset>;
        })}
        <dl className="receipt-summary" aria-label="Resumo do recebimento">
          <div><dt>Valor da consulta</dt><dd>{originalCents === undefined ? "—" : money(originalCents)}</dd></div>
          <div><dt>Recebido anteriormente</dt><dd>{money(receivedCents)}</dd></div>
          <div><dt>Saldo restante (se confirmado)</dt><dd>{remainingCents === undefined ? "—" : money(Math.max(0, remainingCents))}</dd></div>
          <div><dt>Total a cobrar neste recebimento</dt><dd>{money(draftTotals.informed + draftTotals.surcharge)}</dd></div>
        </dl>
        {remainingCents !== undefined && remainingCents < 0 && <p role="alert">O valor informado excede o saldo disponível.</p>}
        <div className="form-actions">
          <button type="button" className="secondary" disabled={busy || parts.length >= 12} onClick={() => {
            const next = blankPart(++partSequence.current);
            if (remainingCents !== undefined && remainingCents > 0 && draftTotals.informed > 0) next.value = (remainingCents / 100).toFixed(2).replace(".", ",");
            setParts(current => [...current, next]);
          }}>Adicionar forma</button>
          <button className="primary" disabled={busy || (remainingCents !== undefined && remainingCents < 0)}>Registrar recebimento</button>
        </div>
      </>}
    </form>
    {!checkInAccountKey && !data.permissions.reception && <>
    <h3>Conferência por competência</h3>
    <label>Competência de recebimento ou movimentação<input type="month" required value={month} onChange={event => setMonth(event.target.value)} /></label>
    {data.permissions.finance && month && <a className="secondary" href={`${url}?month=${encodeURIComponent(month)}`}>Exportar CSV contábil</a>}
    <div className="table-wrap"><table><thead><tr><th>Titular</th><th>Atendimento / recebimento</th><th>Forma</th><th>Original / acréscimo / bruto</th><th>Taxa / líquido previsto</th><th>Creditado / diferença</th><th>Situação</th><th>Ações</th></tr></thead>
      <tbody>{data.ledger.entries.map(entry => {
        const history = receiptHistory(data.ledger, entry);
        if (!entry.receivedOn.startsWith(month) && !history.events.some(event => "date" in event && event.date.startsWith(month))) return null;
        return <tr key={entry.id}>
          <td>{entry.account.owner} · {entry.account.ownerName}<br />{entry.account.professional}</td>
          <td>{entry.account.serviceDate}<br />{entry.receivedOn}</td>
          <td>{entry.method}{entry.card && <><br />{entry.card.acquirer} · {entry.card.installments}x</>}</td>
          <td>{money(entry.originalCents)} / {money(entry.surchargeCents)} / {money(entry.grossCents)}
            {entry.surchargeAdjustment && <><br />Ajuste por {entry.actor.name} · {entry.surchargeAdjustment.reason}</>}</td>
          <td>{money(entry.feeCents)} / {money(entry.netCents)}{history.reconciliation?.effectiveFeeCents !== undefined && <><br />Taxa efetiva {money(history.reconciliation.effectiveFeeCents)}</>}</td>
          <td>{money(history.creditedCents)} / {money(history.differenceCents)}</td>
          <td>{history.status}<br />{history.document}</td>
          <td>{data.permissions.finance && <>
            <button className="secondary" onClick={() => setEdited({ action: "reconcile", receiptId: entry.id })}>Conciliar</button>
            <button className="secondary" onClick={() => setEdited({ action: "document", receiptId: entry.id })}>Referência fiscal</button>
            {data.permissions.admin && !history.reversal && <button className="secondary" onClick={() => setEdited({ action: "reverse", receiptId: entry.id })}>Estornar</button>}
          </>}</td>
        </tr>;
      })}</tbody>
    </table></div>
    {edited && <form className="form-grid" key={edited.action + edited.receiptId} onSubmit={act}>
      {edited.action === "reconcile" && <>
        <label>Data do crédito<input name="date" type="date" required max={today()} defaultValue={today()} /></label>
        <label>Total creditado até esta conferência em R$<input name="credited" inputMode="decimal" required /></label>
        {data.ledger.entries.find(entry => entry.id === edited.receiptId)?.card &&
          <label>Taxa efetiva no extrato em R$<input name="effectiveFee" inputMode="decimal" /></label>}
        <label>Comprovante ou extrato<input name="reference" maxLength={160} required /></label>
        <label><input type="checkbox" name="settled" /> Liquidação encerrada pela operadora</label>
      </>}
      {edited.action === "document" && <label>Referência fiscal<input name="document" maxLength={160} /></label>}
      {edited.action === "reverse" && <label><input type="checkbox" name="authorized" required /> Autorizo o estorno no sistema. Eventual devolução será tratada separadamente.</label>}
      <label>Justificativa<input name="reason" required maxLength={400} /></label>
      <div className="form-actions"><button type="button" className="secondary" onClick={() => setEdited(undefined)}>Voltar</button>
        <button className="primary" disabled={busy}>Confirmar {edited.action === "reverse" ? "estorno" : "registro"}</button></div>
    </form>}
    </>}
  </section>;
}
