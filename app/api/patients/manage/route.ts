import { upsertClinicPatient } from "../../../auth-server";
import type { PersistablePatient } from "../../../patient-persistence";

const isPatient = (value: unknown): value is PersistablePatient =>
  Boolean(
    value &&
    typeof value === "object" &&
    typeof (value as PersistablePatient).name === "string" &&
    (value as PersistablePatient).name.trim(),
  );

export async function PUT(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 262_144) return Response.json({ error: "Solicitação muito extensa." }, { status: 413 });
  const payload = await request.json().catch(() => null) as {
    patient?: unknown;
    previousName?: unknown;
  } | null;
  if (!payload || !isPatient(payload.patient)) {
    return Response.json({ error: "Informe os dados válidos do paciente." }, { status: 400 });
  }
  const previousName = typeof payload.previousName === "string"
    ? payload.previousName.trim() || undefined
    : undefined;

  try {
    const result = await upsertClinicPatient(request, payload.patient, previousName);
    if (!result) return Response.json({ error: "Sessão não autenticada." }, { status: 401 });
    return Response.json({ saved: true, patient: result.patient });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (["CLINICAL_ACCESS_DENIED", "STATE_ACCESS_DENIED"].includes(code)) {
      return Response.json({ error: "Você não possui acesso para alterar este cadastro." }, { status: 403 });
    }
    if (code === "PATIENT_NOT_FOUND") {
      return Response.json({ error: "O cadastro original não foi encontrado. Atualize a lista antes de editar." }, { status: 404 });
    }
    if (code === "PATIENT_ALREADY_EXISTS") {
      return Response.json({ error: "Já existe um paciente com esse nome. Pesquise na lista de pacientes." }, { status: 409 });
    }
    if (code === "STATE_TOO_LARGE") {
      return Response.json({ error: "O cadastro não foi gravado porque o armazenamento da clínica atingiu o limite." }, { status: 413 });
    }
    const incident = crypto.randomUUID();
    const safeCode = /^[A-Z][A-Z0-9_]{2,70}$/.test(code) ? code : "UNEXPECTED_ERROR";
    console.error("Falha ao salvar paciente", { incident, code: safeCode });
    const temporary = ["PATIENT_REGISTRATION_WRITE_CONFLICT", "PATIENT_STATE_WRITE_CONFLICT", "STATE_WRITE_NOT_CONFIRMED", "SUPABASE_UNREACHABLE"].includes(code);
    return Response.json({
      error: "O cadastro ainda não foi confirmado. Os dados continuam no formulário. Referência: " + incident,
      retryable: temporary,
    }, { status: temporary ? 503 : 500 });
  }
}
