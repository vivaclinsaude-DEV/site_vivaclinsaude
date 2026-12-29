import type { lateReturnAudit } from "../../return-benefit";
import { readClinicState, readClinicStateSync, writeClinicState } from "../../auth-server";

import { validClinicVersionToken } from "../../clinic-live-sync";

const privateHeaders = { "Cache-Control": "private, no-store" };
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const since = query.get("since");
  if (since !== null && !validClinicVersionToken(since)) return Response.json({ error: "Revisão inválida." }, { status: 400, headers: privateHeaders });
  try {
    const state = query.get("sync") === "1" ? await readClinicStateSync(request, since ?? undefined) : await readClinicState(request);
    if (!state) return Response.json({ error: "Sessão não autenticada." }, { status: 401, headers: privateHeaders });
    return Response.json(state, { headers: privateHeaders });
  } catch {
    return Response.json({ error: "Não foi possível atualizar os dados." }, { status: 503, headers: privateHeaders });
  }
}

const MAX_STATE_REQUEST_BYTES = 2_100_000;

export async function PUT(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > MAX_STATE_REQUEST_BYTES) {
    return Response.json({ error: "O conjunto de dados excede o limite permitido." }, { status: 413 });
  }
  // Enforce the actual body size even when Content-Length is absent.
  const reader = request.body?.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let raw = "";
  try {
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > MAX_STATE_REQUEST_BYTES) {
          await reader.cancel().catch(() => undefined);
          return Response.json({ error: "O conjunto de dados excede o limite permitido." }, { status: 413 });
        }
        raw += decoder.decode(value, { stream: true });
      }
      raw += decoder.decode();
    }
  } catch {
    return Response.json({ error: "Dados inválidos." }, { status: 400 });
  } finally {
    reader?.releaseLock();
  }
  let payload: unknown;
  try { payload = JSON.parse(raw); } catch { payload = null; }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return Response.json({ error: "Dados inválidos." }, { status: 400 });
  }
  const fromAgenda = "agendaBooking" in payload;
  const clientVersion = request.headers.get("x-vivaclin-state-version");
  if (clientVersion !== null && !validClinicVersionToken(clientVersion)) return Response.json({ error: "Revisão inválida." }, { status: 400 });
  try {
    let lateReturnAudits: ReturnType<typeof lateReturnAudit>[] | undefined;
    let updatedAt: string | null | undefined;
    const saved = await writeClinicState(request, payload, undefined, records => { lateReturnAudits = records; }, clientVersion ?? undefined, version => { updatedAt = version; });
    if (!saved) return Response.json({ error: "Sessão não autenticada." }, { status: 401 });
    return Response.json({ saved: true, lateReturnAudits, updatedAt });
  } catch (error) {
    if (error instanceof Error && ["CLINICAL_ACCESS_DENIED", "STATE_ACCESS_DENIED"].includes(error.message)) {
      return Response.json({ error: "Seu perfil não possui permissão para alterar estes dados." }, { status: 403 });
    }
    if (error instanceof Error && error.message === "PROFESSIONAL_PAYMENT_INVALID") return Response.json({ error: "Confira o valor e a competência do repasse." }, { status: 422 });
    if (error instanceof Error && error.message === "EXTERNAL_PAYMENT_INVALID") {
      return Response.json({ error: "Confira o valor, a forma de pagamento e a situação da consulta externa." }, { status: 422 });
    }
    if (error instanceof Error && error.message === "EXTERNAL_PAYMENT_ALREADY_CONFIRMED") {
      return Response.json({ error: "O recebimento desta consulta externa já foi confirmado." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "EXTERNAL_CONSULTATION_INVALID") {
      return Response.json({ error: "Confira o convênio e a médica responsável pelo agendamento externo." }, { status: 422 });
    }
    if (error instanceof Error && error.message === "PLAN_INVOICE_ITEM_CONFLICT") {
      return Response.json({ error: "O registro integra uma fatura emitida. Atualize os dados e confira o faturamento." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "RETURN_BOOKING_INVALID") {
      return Response.json({ error: "Vincule o retorno a uma consulta inicial finalizada do mesmo paciente, profissional e especialidade." }, { status: 422 });
    }
    if (error instanceof Error && error.message === "LATE_RETURN_APPROVAL_REQUIRED") {
      return Response.json({ error: "Solicite a autorização de retorno pelo menu de três pontinhos da consulta. Gerente, Master ou Administrador deve aprovar antes de salvar." }, { status: 403 });
    }
    if (error instanceof Error && error.message === "LATE_RETURN_CONFIRMATION_REQUIRED") {
      return Response.json({ error: "Confira o direito ao retorno e confirme a exceção de prazo com uma justificativa." }, { status: 422 });
    }
    if (error instanceof Error && error.message === "PORTAL_WINDOW_INVALID") {
      return Response.json({ error: "Informe um limite de 0 a 365 dias para a agenda do portal." }, { status: 422 });
    }
    if (error instanceof Error && error.message === "PORTAL_NOTICE_INVALID") {
      return Response.json({ error: "Informe um prazo em horas inteiras, igual ou maior que zero." }, { status: 422 });
    }
    if (error instanceof Error && error.message === "CLINIC_DETAILS_INVALID") {
      return Response.json({ error: "Confira o nome e o CNPJ da clínica." }, { status: 422 });
    }
    if (error instanceof Error && error.message === "PATIENT_BOOKING_CONFLICT") return Response.json({ error: "Já existe atendimento nesta especialidade e data ou em horário sobreposto." }, { status: 409 });
    if (error instanceof Error && error.message === "BOOKING_PRICE_CHANGED") {
      return Response.json({ error: "O valor da consulta mudou. Atualize a página e confira o preço antes de confirmar." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "BOOKING_DISCOUNT_INELIGIBLE") {
      return Response.json({ error: "O desconto exige cadastro original do paciente até 31/12/2026." }, { status: 422 });
    }
    if (error instanceof Error && error.message === "BOOKING_DISCOUNT_INVALID") {
      return Response.json({ error: "Confira o desconto. A concessão com motivo é permitida somente em novas consultas particulares." }, { status: 422 });
    }
    if (error instanceof Error && error.message === "AGENDA_BOOKING_INVALID") {
      return Response.json({ error: "Confira os dados da marcação iniciada pela Agenda do Dia." }, { status: 422 });
    }
    if (error instanceof Error && error.message === "AGENDA_SLOT_UNAVAILABLE") {
      return Response.json({ error: "O horário ficou indisponível. O horário selecionado foi mantido. Escolha outro ou atualize a agenda antes de tentar novamente." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "CLINIC_SYNC_CONFLICT") {
      return Response.json({ code: "CLINIC_SYNC_CONFLICT", error: "Os dados mudaram em outro dispositivo. O sistema está atualizando as informações. Confira e tente salvar novamente." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "PATIENT_STATE_WRITE_CONFLICT" && fromAgenda) {
      return Response.json({ error: "A agenda mudou enquanto você confirmava a marcação. O horário selecionado foi mantido. Confira a disponibilidade antes de tentar novamente." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "PATIENT_STATE_WRITE_CONFLICT") {
      return Response.json({ error: "Os dados mudaram durante a gravação. Atualize a página e tente novamente." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "APPOINTMENT_CANCELLATION_DENIED") {
      return Response.json({ error: "Seu perfil não pode desmarcar esta consulta no status atual." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "HISTORICAL_FINALIZATION_DENIED") {
      return Response.json({ error: "A consulta histórica mudou ou não atende aos requisitos de finalização. Atualize o prontuário e confira a evolução." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "ATTENDANCE_STATUS_CONFLICT") {
      return Response.json({ error: "O status atual da consulta impede a finalização. Confira o status na agenda." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "ATTENDANCE_EVOLUTION_CONFLICT") {
      return Response.json({ error: "Há uma evolução diferente salva no banco. Confira o registro antes de substituir o texto." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "ATTENDANCE_FINALIZATION_CONFLICT") {
      return Response.json({ error: "A consulta ou a evolução mudou desde que o prontuário foi aberto. Confira o registro antes de tentar novamente." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "ATTENDANCE_EVOLUTION_REQUIRED") {
      return Response.json({ error: "Preencha a evolução antes de finalizar o atendimento." }, { status: 422 });
    }
    const message = error instanceof Error && error.message === "STATE_TOO_LARGE"
      ? "O conjunto de dados excede o limite permitido."
      : error instanceof Error && error.message === "STATE_WRITE_NOT_CONFIRMED"
        ? "O banco não confirmou a gravação. Tente salvar novamente."
        : "Não foi possível salvar os dados.";
    return Response.json({ error: message }, { status: 500 });
  }
}
