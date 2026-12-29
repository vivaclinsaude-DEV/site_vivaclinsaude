import { receiptsOperation } from "../../../auth-server";
import { isFinanceMonth } from "../../../partner-finance";
import { requestHasTrustedMutationOrigin } from "../../../request-security";

const headers = { "Cache-Control": "private, no-store" };
const reply = (body: object, status: number) => Response.json(body, { status, headers });

async function handle(request: Request) {
  const month = new URL(request.url).searchParams.get("month");
  if (month !== null && (request.method !== "GET" || !isFinanceMonth(month))) {
    return reply({ error: "Informe uma competência válida." }, 422);
  }
  let input: Record<string, unknown> | undefined;
  if (request.method === "POST") {
    if (!requestHasTrustedMutationOrigin(request, true)) return reply({ error: "Origem inválida." }, 403);
    const body = await request.text();
    if (body.length > 16_384) return reply({ error: "Solicitação muito extensa." }, 413);
    try {
      const parsed = JSON.parse(body);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return reply({ error: "Solicitação inválida." }, 422);
      input = parsed;
    } catch {
      return reply({ error: "Solicitação inválida." }, 422);
    }
  }
  try {
    const { status, csv, ...result } = await receiptsOperation(request, input, month ?? undefined);
    if (csv !== undefined) return new Response(csv, {
      status, headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="recebimentos-${month}.csv"` },
    });
    return reply(result, status);
  } catch (error) {
    if (error instanceof Error && error.message === "PATIENT_STATE_WRITE_CONFLICT") {
      return reply({ error: "O financeiro mudou durante a gravação. Atualize os dados e confirme novamente." }, 409);
    }
    if (error instanceof Error && error.message === "STATE_TOO_LARGE") {
      return reply({ error: "O limite do registro financeiro foi atingido. Procure a administração." }, 422);
    }
    return reply({ error: "Não foi possível confirmar a operação financeira." }, 500);
  }
}

export const GET = handle;
export const POST = handle;
