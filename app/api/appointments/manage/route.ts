import { listPortalReturnRequests, managePortalReturn, correctAppointmentDoctor, correctFinalizedReturn, reopenMistakenAppointment, deleteScheduledAppointment } from "../../../auth-server";

export async function GET(request: Request) {
  const { status, ...result } = await listPortalReturnRequests(request);
  return Response.json(result, { status, headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 16_384) return Response.json({ error: "Solicitação muito extensa." }, { status: 413 });
  const payload = await request.json().catch(() => null);
  const id = payload?.id;
  const hasValidId = Number.isSafeInteger(id) && id > 0;
  const fields = ["date", "time", "patient", "detail"] as const;
  const [date, time, patient, detail] = fields.map(field => typeof payload?.[field] === "string" ? payload[field].trim() : "");
  const hasStableIdentity = Boolean(date && time && patient && detail) &&
    date.length === 10 && time.length <= 8 && patient.length <= 300 && detail.length <= 500;
  if (!hasValidId && !hasStableIdentity) {
    return Response.json({ error: "Consulta inválida." }, { status: 400 });
  }

  try {
    const result = await deleteScheduledAppointment(request, {
      id: hasValidId ? id : undefined,
      date, time, patient, detail,
    });
    if (!result) return Response.json({ error: "Sessão não autenticada." }, { status: 401 });
    if (result.error === "FORBIDDEN") return Response.json({ error: "Seu perfil não pode excluir consultas." }, { status: 403 });
    if (result.error === "NOT_FOUND") return Response.json({ error: "Consulta não encontrada." }, { status: 404 });
    if (result.error === "LOCKED") {
      return Response.json(
        { error: "A consulta está em atendimento ou já foi finalizada e não pode ser excluída." },
        { status: 409 },
      );
    }
    return Response.json({ deleted: true });
  } catch (error) {
    console.error("Não foi possível excluir a consulta.", error);
    return Response.json({ error: "Não foi possível excluir a consulta." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 16_384) return Response.json({ error: "Solicitação muito extensa." }, { status: 413 });
  const data = await request.json().catch(() => null);
  const key = typeof data?.key === "string" ? data.key : "";
  if (data?.action === "reopen-mistaken-appointment" || data?.action === "correct-finalized-appointment" || data?.action === "annul-finalized-appointment") {
    const { date, time, plan } = data;
    const reason = typeof data.reason === "string" ? data.reason.trim() : "";
    if (!key || key.length > 500 || typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date ||
      typeof time !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time) ||
      typeof plan !== "string" || !plan.trim() || plan.length > 120 || !reason || reason.length > 500) {
      return Response.json({ error: "Informe data, horário, convênio e motivo válidos." }, { status: 400 });
    }
    try {
      const { status, ...result } = await reopenMistakenAppointment(request, { key, date, time, plan, reason, confirmPaidCorrection: data.confirmPaidCorrection === true, keepFinalized: data.action === "correct-finalized-appointment", annul: data.action === "annul-finalized-appointment" });
      return Response.json(result, { status });
    } catch {
      return Response.json({ error: "O servidor não confirmou a correção. Atualize a agenda e confira a consulta." }, { status: 500 });
    }
  }
  if (data?.action === "request-portal-return" || data?.action === "authorize-portal-return") {
    if (!key || key.length > 500) return Response.json({ error: "Consulta inválida." }, { status: 400 });
    const requesting = data.action === "request-portal-return";
    const reason = typeof data.reason === "string" ? data.reason.trim() : "";
    if (requesting && (!reason || reason.length > 1000)) {
      return Response.json({ error: "Informe uma justificativa de até 1.000 caracteres." }, { status: 400 });
    }
    try {
      const { status, ...result } = await managePortalReturn(request, key, requesting ? reason : undefined);
      return Response.json(result, { status });
    } catch {
      return Response.json({ error: "O servidor não confirmou a solicitação ou a autorização." }, { status: 500 });
    }
  }
  if (data?.action === "correct-return") {
    const originKey = typeof data.originKey === "string" ? data.originKey : "";
    const reason = typeof data.reason === "string" ? data.reason.trim() : "";
    if (!key || key.length > 500 || !originKey || originKey.length > 500 || !reason || reason.length > 500) {
      return Response.json({ error: "Selecione a consulta de origem e informe o motivo." }, { status: 400 });
    }
    try {
      const { status, ...result } = await correctFinalizedReturn(request, { key, originKey, reason, confirmPaidAdjustment: data.confirmPaidAdjustment === true });
      return Response.json(result, { status });
    } catch {
      return Response.json({ error: "O servidor não confirmou a correção. Atualize a página." }, { status: 500 });
    }
  }
  const expectedDoctor = typeof data?.expectedDoctor === "string" ? data.expectedDoctor : "";
  const reason = typeof data?.reason === "string" ? data.reason.trim() : "";
  if (!key || key.length > 500 || expectedDoctor.length > 240 || !Number.isSafeInteger(data?.doctorId) || data.doctorId <= 0 || !reason || reason.length > 500) {
    return Response.json({ error: "Selecione o médico e informe um motivo de até 500 caracteres." }, { status: 400 });
  }
  try {
    const { status, ...result } = await correctAppointmentDoctor(request, { key, expectedDoctor, doctorId: data.doctorId, reason });
    return Response.json(result, { status });
  } catch {
    return Response.json({ error: "O servidor não confirmou a correção. Atualize a página antes de tentar novamente." }, { status: 500 });
  }
}
