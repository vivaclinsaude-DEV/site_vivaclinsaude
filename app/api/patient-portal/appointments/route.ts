import { readPatientPortalSession } from "../../../patient-portal-server";
import { changePatientAppointment } from "../../../patient-appointment-management";

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 4096) return Response.json({ error: "Solicitação muito extensa." }, { status: 413 });
  const profile = await readPatientPortalSession(request);
  if (!profile) return Response.json({ error: "Sessão não encontrada." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const { key, action, date, time } = body || {};
  const needsDate = action === "times" || action === "reschedule";
  if (typeof key !== "string" || !key || key.length > 600 ||
      !["cancel", "reschedule", "absence", "times"].includes(action) ||
      (needsDate && (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)) ||
      (action === "reschedule" && (typeof time !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)))) {
    return Response.json({ error: "Seleção inválida." }, { status: 400 });
  }
  try {
    const { status, ...result } = await changePatientAppointment(profile, key, action, date, time);
    return Response.json(result, { status });
  } catch (error) {
    console.error("Falha ao atualizar consulta do portal.", error);
    return Response.json({ error: "Não foi possível atualizar a consulta. Confira sua agenda." }, { status: 500 });
  }
}
