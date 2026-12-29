import { externalConsultationsMonth } from "../../../auth-server";
import { isFinanceMonth } from "../../../partner-finance";

export async function GET(request: Request) {
  const month = new URL(request.url).searchParams.get("month");
  if (!isFinanceMonth(month)) return Response.json({ error: "Competência inválida." }, { status: 400 });
  try {
    const { status, ...body } = await externalConsultationsMonth(request, month);
    return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Não foi possível acessar o controle fiscal." }, { status: 500 });
  }
}
