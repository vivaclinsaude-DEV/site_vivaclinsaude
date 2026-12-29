import { createPreviewSession, localPreviewAvailable } from "../../../auth-server";
import { clientAddress, consumeRateLimit, rateLimitResponse } from "../../../server-rate-limit";

export async function GET(request: Request) {
  return Response.json({ available: localPreviewAvailable(request) });
}

export async function POST(request: Request) {
  if (!localPreviewAvailable(request)) return Response.json({ error: "Acesso disponível somente na prévia privada." }, { status: 404 });
  if (Number(request.headers.get("content-length") || 0) > 8_192) return Response.json({ error: "Solicitação inválida." }, { status: 413 });
  const limit = consumeRateLimit(`preview-access:${clientAddress(request)}`, { maxAttempts: 20, windowMs: 10 * 60_000, blockMs: 10 * 60_000 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const payload = await request.json().catch(() => null) as null | { role?: string };
  if (payload?.role !== "Administrador" && payload?.role !== "AdministradorMedico" && payload?.role !== "Profissional" && payload?.role !== "Marketing") return Response.json({ error: "Perfil de teste inválido." }, { status: 400 });
  try {
    const session = await createPreviewSession(request, payload.role);
    if (!session) return Response.json({ error: "Acesso de teste indisponível." }, { status: 404 });
    return Response.json({ user: session.user }, { headers: { "Set-Cookie": session.cookie } });
  } catch (error) {
    console.error("Não foi possível abrir o acesso de homologação.", error);
    return Response.json({ error: "Não foi possível preparar o perfil de teste." }, { status: 500 });
  }
}
