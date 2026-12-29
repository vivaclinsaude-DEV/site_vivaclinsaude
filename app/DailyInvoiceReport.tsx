"use client";

import { useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { dailyInvoiceHeaders, dailyInvoiceIssuers, dailyInvoiceWorkbookRows, type DailyInvoiceIssuer, type DailyInvoiceReportData } from "./daily-invoice-report";
import { pricingDateInSaoPaulo } from "./consultation-price-validity";

const money = (cents: number | null) => cents === null ? "Não informado" :
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const issuerName = (issuer: DailyInvoiceIssuer) => dailyInvoiceIssuers.find(item => item.id === issuer)!.label;
const dateLabel = (date: string) => date.split("-").reverse().join("/");

function ReportTable({ report }: { report: DailyInvoiceReportData }) {
  return <>
    <header className="daily-invoice-document-header">
      <div><b>VIVACLIN SAÚDE</b><h2>Relatório diário para emissão de notas fiscais</h2>
      <p>{issuerName(report.issuer)} • Atendimento em {dateLabel(report.date)}</p></div>
      <div><strong>{report.rows.length} atendimento(s)</strong><span>Total dos valores informados: {money(report.totalCents)}</span></div>
    </header>
    <div className="daily-invoice-table-wrap">
      <table className="daily-invoice-table">
        <thead><tr>{dailyInvoiceHeaders.map(header => <th key={header}>{header}</th>)}</tr></thead>
        <tbody>{report.rows.map((row, index) => <tr key={index}>
          <td>{row.name}</td><td>{row.cpf || "—"}</td><td>{row.address || "—"}</td>
          <td>{money(row.valueCents)}</td><td className={row.review === "Dados completos" ? "invoice-complete" : "invoice-review"}>{row.review}</td>
        </tr>)}</tbody>
        <tfoot><tr><th colSpan={3}>Total dos valores informados</th><th>{money(report.totalCents)}</th><td>{report.rows.length} atendimento(s)</td></tr></tfoot>
      </table>
      {!report.rows.length && <p className="empty-state">Nenhum atendimento finalizado para a data e o emitente selecionados.</p>}
    </div>
    {(report.reviewCount > 0 || report.unassignedExternal > 0) && <p className="daily-invoice-warning" role="status">
      {report.reviewCount > 0 && `${report.reviewCount} atendimento(s) com dados a conferir antes da emissão. `}
      {report.withoutAmount > 0 && `${report.withoutAmount} sem valor confirmado, não incluído(s) no total. `}
      {report.unassignedExternal > 0 && `${report.unassignedExternal} consulta(s) externa(s) sem titularidade confirmada não foram incluídas nos relatórios individuais. Confira os vínculos no Financeiro.`}
    </p>}
    <p className="daily-invoice-note">Valores registrados das consultas, sem dedução de taxas ou repasses. Não comprova pagamento nem substitui a nota fiscal. Dados confidenciais destinados à conferência contábil.</p>
  </>;
}

export function DailyInvoiceReport() {
  const [date, setDate] = useState(pricingDateInSaoPaulo);
  const [issuer, setIssuer] = useState<DailyInvoiceIssuer>("clinic");
  const [report, setReport] = useState<DailyInvoiceReportData | null>(null);
  const [printing, setPrinting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState("");
  const generation = useRef(0);
  const invalidate = () => { generation.current++; setReport(null); setLoading(false); setMessage(""); };

  async function generate() {
    const ticket = ++generation.current;
    setLoading(true); setMessage(""); setReport(null);
    try {
      const query = new URLSearchParams({ date, issuer });
      const response = await fetch("/api/finance/daily-invoices?" + query, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.report || result.report.date !== date || result.report.issuer !== issuer)
        throw new Error(result.error || "Não foi possível gerar o relatório.");
      if (generation.current === ticket) setReport(result.report);
    } catch (error) {
      if (generation.current === ticket) setMessage(error instanceof Error ? error.message : "Falha ao consultar os dados.");
    } finally {
      if (generation.current === ticket) setLoading(false);
    }
  }

  async function download() {
    if (!report) return;
    const current = report;
    const ticket = generation.current;
    setExporting(true); setMessage("");
    try {
      const { buildClinicWorkbook } = await import("./database-backup-xlsx");
      if (generation.current !== ticket) return;
      const rows = dailyInvoiceWorkbookRows(current);
      const title = issuerName(current.issuer) + " | " + dateLabel(current.date);
      const sheets = [{ name: "Atendimentos do dia", title, headers: dailyInvoiceHeaders, rows, rowHeight: 70, columnWidths: [34, 19, 65, 25, 48] },
        { name: "Conferência", title, headers: ["Indicador", "Resultado"], rows: [
          ["Atendimentos finalizados", current.rows.length], ["Total dos valores informados (R$)", current.totalCents / 100],
          ["Cadastros/valores a conferir", current.reviewCount], ["Valor não confirmado", current.withoutAmount],
          ["Externas sem titularidade confirmada (não incluídas)", current.unassignedExternal],
          ["Observação", "Valores das consultas; não comprova pagamento. Conferir antes de emitir notas fiscais. Dados confidenciais."],
        ], rowHeight: 60, columnWidths: [52, 80] }];
      const bytes = buildClinicWorkbook(sheets, { title: "Relatório diário de notas fiscais — " + title, creator: "Vivaclin Saúde",
        createdAt: new Date().toISOString(), description: "Relatório confidencial para conferência contábil." });
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const link = document.createElement("a");
      link.href = url; link.download = `vivaclin-notas-fiscais-${current.issuer}-${current.date}.xlsx`; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setMessage("Não foi possível gerar o Excel.");
    } finally { setExporting(false); }
  }

  function print() {
    if (!report) return;
    flushSync(() => setPrinting(true));
    document.body.classList.add("printing-daily-invoice");
    try { window.print(); } finally {
      document.body.classList.remove("printing-daily-invoice");
      setPrinting(false);
    }
  }

  return <section className="panel module-panel daily-invoice-report">
    <div className="panel-head"><div><h2>Notas fiscais — atendimentos do dia</h2>
      <p>Relatório para encaminhar à contabilidade. Escolha o emitente e a data de atendimento.</p></div></div>
    <div className="daily-invoice-controls">
      <label>Data do atendimento<input type="date" value={date} disabled={exporting} onChange={event => { invalidate(); setDate(event.target.value); }}/></label>
      <label>Emitente<select value={issuer} disabled={exporting} onChange={event => { invalidate(); setIssuer(event.target.value as DailyInvoiceIssuer); }}>
        {dailyInvoiceIssuers.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>
      <button className="primary" type="button" disabled={loading || !date || exporting} onClick={generate}>{loading ? "Consultando..." : report ? "Atualizar relatório" : "Gerar relatório"}</button>
      <div className="daily-invoice-actions">
        <button className="secondary" type="button" disabled={!report?.rows.length || exporting || printing} onClick={download}>{exporting ? "Exportando..." : "Baixar Excel"}</button>
        <button className="secondary" type="button" disabled={!report?.rows.length || printing || exporting} onClick={print}>Imprimir / Salvar PDF</button>
      </div>
    </div>
    {message && <p className="daily-invoice-warning" role="alert">{message}</p>}
    {report && <div className="daily-invoice-document"><ReportTable report={report}/></div>}
    {!report && !loading && !message && <div className="empty-state">Selecione a data e o emitente para consultar os atendimentos finalizados.</div>}
    {printing && report && createPortal(<div className="daily-invoice-print"><ReportTable report={report}/></div>, document.body)}
  </section>;
}
