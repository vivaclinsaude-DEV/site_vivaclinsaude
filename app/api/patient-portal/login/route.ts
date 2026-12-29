import { loginPatientPortal, patientPortalSummary } from "../../../patient-portal-server";
import { clientAddress, consumeRateLimit, rateLimitResponse } from "../../../server-rate-limit";

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 8_192) return Response.json({ error: "Solicitação muito extensa." }, { status: 413 });
  const limit = consumeRateLimit(`patient-login:${clientAddress(request)}`, { maxAttempts: 6, windowMs: 10 * 60_000, blockMs: 20 * 60_000 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const payload = await request.json().catch(() => null) as null | Record<string, unknown>;
  try {
    const session = payload ? await loginPatientPortal(request, payload.cpf, payload.password) : null;
    if (!session) return Response.json({ error: "CPF ou senha inválidos. Se for seu primeiro acesso, clique em Cadastre-se." }, { status: 401 });
    const response = Response.json(await patientPortalSummary(session.profile));
    response.headers.append("Set-Cookie", session.cookie);
    return response;
  } catch (error) {
    console.error("Falha no acesso ao Portal do Paciente.", error instanceof Error ? error.message : "UNKNOWN");
    return Response.json({ error: "O acesso ao Portal do Paciente está indisponível. Tente novamente ou entre em contato com a clínica." }, { status: 503 });
  }
}
