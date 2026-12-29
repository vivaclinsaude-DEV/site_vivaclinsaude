import { exportMarketingPatients } from "../../../auth-server";
import { requestHasTrustedMutationOrigin } from "../../../request-security";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!requestHasTrustedMutationOrigin(request, true)) return Response.json({ error: "Origem inválida." }, { status: 403, headers });
  try {
    const result = await exportMarketingPatients(request);
    if ("error" in result) return Response.json({ error: result.error }, { status: result.status, headers });
    return new Response(result.bytes, { headers: { ...headers,
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="vivaclin-pacientes.xlsx"',
    } });
  } catch (error) {
    const conflict = error instanceof Error && error.message === "PATIENT_STATE_WRITE_CONFLICT";
    return Response.json({ error: conflict ? "Os cadastros mudaram. Gere a planilha novamente." : "Não foi possível gerar a planilha." },
      { status: conflict ? 409 : 500, headers });
  }
}
