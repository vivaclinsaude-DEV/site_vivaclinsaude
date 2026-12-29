import { dailyInvoiceReportOperation } from "../../../auth-server";
import { isFinanceDate } from "../../../partner-finance";
import { isDailyInvoiceIssuer } from "../../../daily-invoice-report";

const headers = { "Cache-Control": "private, no-store" };
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const date = params.get("date"), issuer = params.get("issuer");
  if (!isFinanceDate(date) || !isDailyInvoiceIssuer(issuer)) return Response.json({ error: "Data ou emitente inválido." }, { status: 400, headers });
  try {
    const { status, ...body } = await dailyInvoiceReportOperation(request, date, issuer);
    return Response.json(body, { status, headers });
  } catch {
    return Response.json({ error: "Não foi possível gerar o relatório. Atualize e tente novamente." }, { status: 500, headers });
  }
}
