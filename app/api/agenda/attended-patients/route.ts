import { attendedAgendaPatients } from "../../../auth-server";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const selected = new URL(request.url).searchParams.get("professional");
  if (selected !== null && (!/^\d+$/.test(selected) || !Number.isSafeInteger(Number(selected)) || Number(selected) < 1)) {
    return Response.json({ error: "Profissional inválido." }, { status: 422, headers });
  }
  try {
    const { status, ...result } = await attendedAgendaPatients(request, selected === null ? undefined : Number(selected));
    return Response.json(result, { status, headers });
  } catch {
    return Response.json({ error: "Não foi possível consultar os atendimentos." }, { status: 500, headers });
  }
}
