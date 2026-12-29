import { patientPortalSummary, readPatientPortalSession, updatePatientPortalPhone } from "../../../patient-portal-server";
import { validPortalPhone } from "../../../patient-portal-contact";

export async function GET(request: Request) {
  const profile = await readPatientPortalSession(request);
  if (!profile) return Response.json({ error: "Sessão não encontrada." }, { status: 401 });
  return Response.json(await patientPortalSummary(profile));
}

export async function PATCH(request: Request) {
  try {
    const profile = await readPatientPortalSession(request);
    if (!profile) return Response.json({ error: "Sessão não encontrada." }, { status: 401 });
    const body = await request.json().catch(() => null);
    const phone = validPortalPhone(body?.phone);
    if (!phone) return Response.json({ error: "Informe um telefone válido com DDD." }, { status: 400 });
    const updated = await updatePatientPortalPhone(profile, phone);
    if (!updated) return Response.json({ error: "Sessão não encontrada." }, { status: 401 });
    return Response.json(updated);
  } catch {
    return Response.json({ error: "Não foi possível atualizar seu telefone. Tente novamente." }, { status: 503 });
  }
}
