import { partnerFinanceMonth } from "../../../auth-server";
import { isFinanceMonth, parseFinanceInputs, parseCashMovementAction } from "../../../partner-finance";

async function handle(request: Request) {
  const month = new URL(request.url).searchParams.get("month");
  if (!isFinanceMonth(month)) return Response.json({ error: "Competência inválida." }, { status: 400 });
  let update;
  if (request.method === "PUT" || request.method === "POST") {
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      return Response.json({ error: "Formato inválido." }, { status: 415 });
    }
    const data = await request.json().catch(() => null);
    const revision: unknown = data?.revision;
    if (revision !== null && (typeof revision !== "string" || revision.length !== 36)) {
      return Response.json({ error: "Confira a competência e recarregue os dados." }, { status: 422 });
    }
    if (request.method === "POST") {
      const movementAction = parseCashMovementAction(data);
      if (!movementAction) return Response.json({ error: "Confira os dados do lançamento e a data de pagamento." }, { status: 422 });
      update = { movementAction, revision };
    } else {
      const inputs = parseFinanceInputs(data?.inputs, month);
      if (!inputs) return Response.json({ error: "Confira os valores informados." }, { status: 422 });
      update = { inputs, revision };
    }
  }
  try {
    const { status, ...body } = await partnerFinanceMonth(request, month, update);
    return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Não foi possível acessar os dados da competência." }, { status: 500 });
  }
}

export const GET = handle;
export const PUT = handle;
export const POST = handle;
