import { marketingBirthdayOperation } from "../../../auth-server";
import { requestHasTrustedMutationOrigin } from "../../../request-security";

const reply = (body: object, status: number) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

async function handle(request: Request) {
  const params = new URL(request.url).searchParams;
  let mark: { id: string; date: string } | undefined;
  if (request.method === "POST") {
    if (!requestHasTrustedMutationOrigin(request, true)) return reply({ error: "Origem inválida." }, 403);
    const body = await request.text();
    if (body.length > 512) return reply({ error: "Solicitação muito extensa." }, 413);
    const parsed: unknown = await new Response(body).json().catch(() => null);
    if (!parsed || typeof parsed !== "object" || !("id" in parsed) || !("date" in parsed) ||
      typeof parsed.id !== "string" || typeof parsed.date !== "string") return reply({ error: "Registro inválido." }, 422);
    mark = { id: parsed.id, date: parsed.date };
  }
  try {
    const { status, ...result } = await marketingBirthdayOperation(request, params.get("start") ?? "", params.get("end") ?? "", mark);
    return reply(result, status);
  } catch (error) {
    if (error instanceof Error && error.message === "PATIENT_STATE_WRITE_CONFLICT") {
      return reply({ error: "A lista mudou. Atualize antes de registrar novamente." }, 409);
    }
    return reply({ error: "Não foi possível consultar ou registrar a felicitação." }, 500);
  }
}

export const GET = handle;
export const POST = handle;
