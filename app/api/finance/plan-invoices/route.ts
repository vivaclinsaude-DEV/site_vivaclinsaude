import { planInvoiceOperation } from "../../../auth-server";
import { isFinanceMonth } from "../../../partner-finance";
import { requestHasTrustedMutationOrigin } from "../../../request-security";

const reply = (body: object, status: number) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

async function handle(request: Request) {
  const params = new URL(request.url).searchParams;
  const plan = params.get("plan")?.trim() || "";
  const month = params.get("month");
  let action: "issue" | "pay" | undefined;
  const expected = params.get("expected") ?? undefined;
  if (request.method === "POST") {
    if (!requestHasTrustedMutationOrigin(request, true)) return reply({ error: "Origem da requisição inválida." }, 403);
    const operation = params.get("action");
    if ((operation !== "issue" && operation !== "pay") || !expected ||
        !(operation === "issue" ? /^[0-9a-f]{64}$/ : /^[0-9a-f-]{36}$/).test(expected)) {
      return reply({ error: "Operação inválida." }, 400);
    }
    action = operation;
  }
  if ((plan || action) && (!isFinanceMonth(month) || !plan || plan.length > 160)) {
    return reply({ error: "Convênio ou competência inválida." }, 400);
  }
  try {
    const { status, ...body } = await planInvoiceOperation(request, plan, month ?? "", action, expected);
    return reply(body, status);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "PATIENT_STATE_WRITE_CONFLICT" || code === "PLAN_INVOICE_ITEM_CONFLICT") {
      return reply({ error: "Os dados da fatura mudaram. Confira os itens antes de tentar novamente." }, 409);
    }
    if (code === "PLAN_INVOICE_INVALID_ITEMS") {
      return reply({ error: "Há valores ou identificadores inválidos nos itens. Confira a competência." }, 422);
    }
    return reply({ error: "Não foi possível confirmar a operação. Consulte a situação da fatura antes de tentar novamente." }, 500);
  }
}

export const GET = handle;
export const POST = handle;
