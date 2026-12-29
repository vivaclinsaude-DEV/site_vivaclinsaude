import { createSession } from "../../../auth-server";
import { clearRateLimit, clientAddress, consumeRateLimit, rateLimitResponse } from "../../../server-rate-limit";

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 8_192) {
    return Response.json({ error: "Solicitação inválida." }, { status: 413 });
  }
  const payload = (await request.json().catch(() => ({}))) as {
    username?: string;
    password?: string;
  };

  if (!payload || typeof payload.username !== "string" || typeof payload.password !== "string" || !payload.username.trim() || payload.username.trim().length > 254 || !payload.password || payload.password.length > 128) {
    return Response.json(
      { error: "Informe o usuário e a senha." },
      { status: 400 },
    );
  }
  const identity = payload.username.trim().toLocaleLowerCase("pt-BR");
  const address = clientAddress(request);
  const loginKey = `login:${address}:${identity}`;
  const limit = consumeRateLimit(loginKey, { maxAttempts: 7, windowMs: 15 * 60_000, blockMs: 15 * 60_000 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  let session;
  try {
    session = await createSession(
      request,
      payload.username,
      payload.password,
    );
  } catch (error) {
    console.error("Falha ao acessar o serviço de autenticação.", error);
    const code = error instanceof Error ? error.message : "";
    const failure = code === "SUPABASE_CONFIG_MISSING"
      ? {
          message: "A conexão com o banco ainda não foi configurada.",
          reference: "DB-01",
        }
      : code === "SUPABASE_AUTH_FAILED"
        ? {
            message: "A chave de acesso ao banco foi recusada.",
            reference: "DB-02",
          }
        : code === "SUPABASE_SCHEMA_MISSING"
          ? {
              message: "O banco externo ainda não recebeu a estrutura de autenticação da versão 102. Execute o arquivo supabase/schema.sql no mesmo projeto configurado na Vercel.",
              reference: "DB-03",
            }
          : code === "SUPABASE_URL_INVALID" || code === "SUPABASE_UNREACHABLE"
            ? {
                message: "Não foi possível alcançar o banco configurado.",
                reference: "DB-04",
              }
            : code === "SUPABASE_PERMISSION_DENIED"
              ? {
                  message: "O banco não concedeu ao servidor acesso às tabelas. Execute o arquivo supabase/MIGRACAO_GRANTS_SERVICE_ROLE_V32.sql no SQL Editor do Supabase.",
                  reference: "DB-07",
                }
              : code === "SUPABASE_QUERY_FAILED"
              ? {
                  message: "O Supabase recusou a consulta de autenticação. Confira se a variável SUPABASE_SERVICE_ROLE_KEY contém a chave service_role do mesmo projeto do SUPABASE_URL.",
                  reference: "DB-06",
                }
                : {
                  message: "O serviço de autenticação está temporariamente indisponível. Tente novamente em instantes.",
                  reference: "DB-05",
                };
    return Response.json(
      { error: failure.message, reference: failure.reference },
      { status: 503 },
    );
  }
  if (!session) {
    return Response.json(
      { error: "Usuário ou senha inválidos." },
      { status: 401 },
    );
  }
  clearRateLimit(loginKey);

  return Response.json(
    { user: session.user },
    { headers: { "Set-Cookie": session.cookie } },
  );
}
