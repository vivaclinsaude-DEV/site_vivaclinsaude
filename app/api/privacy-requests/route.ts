import {
  createPrivacyRequest,
  listPrivacyRequests,
  updatePrivacyRequestStatus,
  type PrivacyRequestRecord,
} from "../../auth-server";
import { clientAddress, consumeRateLimit, rateLimitResponse } from "../../server-rate-limit";

const requestTypes = new Set([
  "Acesso aos dados",
  "Correção de dados",
  "Informações sobre o tratamento",
  "Revogação ou eliminação",
  "Portabilidade ou cópia",
  "Reclamação",
  "Outro assunto de privacidade",
]);
const statuses = new Set<PrivacyRequestRecord["status"]>([
  "Recebida",
  "Em análise",
  "Concluída",
  "Arquivada",
]);

function noStoreHeaders() {
  return { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" };
}

export async function POST(request: Request) {
  try {
    if (Number(request.headers.get("content-length") || 0) > 32_768) {
      return Response.json({ error: "Solicitação muito extensa." }, { status: 413, headers: noStoreHeaders() });
    }
    const limit = consumeRateLimit(`privacy-write:${clientAddress(request)}`, { maxAttempts: 5, windowMs: 60 * 60_000, blockMs: 60 * 60_000 });
    if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
    const body = await request.json() as Record<string, unknown>;
    if (String(body.website || "").trim()) {
      return Response.json({ protocol: "Recebido", createdAt: new Date().toISOString() }, { headers: noStoreHeaders() });
    }
    const requestType = String(body.requestType || "").trim();
    const fullName = String(body.fullName || "").trim().slice(0, 160);
    const email = String(body.email || "").trim().toLocaleLowerCase("pt-BR").slice(0, 254);
    const phone = String(body.phone || "").trim().slice(0, 40);
    const message = String(body.message || "").trim().slice(0, 4_000);
    const acceptedNotice = body.acceptedNotice === true;
    if (!requestTypes.has(requestType) || fullName.length < 3 || !/^\S+@\S+\.\S+$/.test(email) || message.length < 10 || !acceptedNotice) {
      return Response.json(
        { error: "Revise os campos obrigatórios e confirme a ciência do aviso de privacidade." },
        { status: 400, headers: noStoreHeaders() },
      );
    }
    const result = await createPrivacyRequest({ requestType, fullName, email, phone, message });
    return Response.json(result, { status: 201, headers: noStoreHeaders() });
  } catch (error) {
    console.error("Não foi possível registrar a solicitação de privacidade.", error);
    return Response.json(
      { error: "Não foi possível registrar a solicitação agora. Tente novamente." },
      { status: 500, headers: noStoreHeaders() },
    );
  }
}

export async function GET(request: Request) {
  try {
    const records = await listPrivacyRequests(request);
    if (!records) return Response.json({ error: "Acesso exclusivo do administrador." }, { status: 403, headers: noStoreHeaders() });
    return Response.json({ records }, { headers: noStoreHeaders() });
  } catch (error) {
    console.error("Não foi possível consultar o canal de privacidade.", error);
    return Response.json({ error: "Não foi possível carregar as solicitações." }, { status: 500, headers: noStoreHeaders() });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>;
    const id = String(body.id || "").trim();
    const status = String(body.status || "") as PrivacyRequestRecord["status"];
    if (!id || !statuses.has(status)) {
      return Response.json({ error: "Atualização inválida." }, { status: 400, headers: noStoreHeaders() });
    }
    const result = await updatePrivacyRequestStatus(request, id, status);
    if (!result) return Response.json({ error: "Acesso exclusivo do administrador." }, { status: 403, headers: noStoreHeaders() });
    return Response.json(result, { headers: noStoreHeaders() });
  } catch (error) {
    console.error("Não foi possível atualizar a solicitação de privacidade.", error);
    return Response.json({ error: "Não foi possível atualizar a solicitação." }, { status: 500, headers: noStoreHeaders() });
  }
}
