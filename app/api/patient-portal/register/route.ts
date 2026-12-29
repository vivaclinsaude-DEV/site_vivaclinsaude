import { patientCpfIsValid, patientPortalSummary, registerPatientPortal, type PatientPortalRegistration } from "../../../patient-portal-server";
import { clientAddress, consumeRateLimit, rateLimitResponse } from "../../../server-rate-limit";
import { validPortalPhone } from "../../../patient-portal-contact";

const emailPattern = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const strongPassword = (value: string) => value.length >= 8 && value.length <= 128 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9]/.test(value);

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 32_768) return Response.json({ error: "Solicitação muito extensa." }, { status: 413 });
  const limit = consumeRateLimit(`patient-register:${clientAddress(request)}`, { maxAttempts: 4, windowMs: 30 * 60_000, blockMs: 30 * 60_000 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const payload = await request.json().catch(() => null) as null | Record<string, unknown>;
  if (!payload || payload.website) return Response.json({ error: "Dados inválidos." }, { status: 400 });
  const registration: PatientPortalRegistration = {
    name: String(payload.name || "").trim(), cpf: String(payload.cpf || ""), birthDate: String(payload.birthDate || ""),
    gender: String(payload.gender || ""), phone: String(payload.phone || "").trim(), email: String(payload.email || "").trim(),
    zipCode: String(payload.zipCode || "").trim(), street: String(payload.street || "").trim(), number: String(payload.number || "").trim(),
    complement: String(payload.complement || "").trim(), neighborhood: String(payload.neighborhood || "").trim(), city: String(payload.city || "").trim(),
    state: String(payload.state || "MG").trim().toUpperCase(), acquisitionSource: String(payload.acquisitionSource || "").trim(), password: String(payload.password || ""),
  };
  const confirmation = String(payload.confirmation || "");
  if (registration.name.length < 3 || registration.name.length > 120 || !patientCpfIsValid(registration.cpf) || !datePattern.test(registration.birthDate) || registration.birthDate >= new Date().toISOString().slice(0, 10) || !validPortalPhone(registration.phone) || !emailPattern.test(registration.email) || registration.email.length > 254 || !registration.acquisitionSource) {
    return Response.json({ error: "Confira nome, CPF, nascimento, telefone e e-mail." }, { status: 400 });
  }
  if (!strongPassword(registration.password) || registration.password !== confirmation) {
    return Response.json({ error: "A senha deve ter 8 caracteres ou mais, com maiúscula, minúscula, número e símbolo, e a confirmação deve ser igual." }, { status: 400 });
  }
  try {
    const session = await registerPatientPortal(request, registration);
    const response = Response.json(await patientPortalSummary(session.profile), { status: 201 });
    response.headers.append("Set-Cookie", session.cookie);
    return response;
  } catch (error) {
    if (error instanceof Error && error.message === "ACCOUNT_EXISTS") return Response.json({ error: "Este CPF já possui acesso. Entre com sua senha." }, { status: 409 });
    if (error instanceof Error && error.message === "PATIENT_CONFIRMATION_FAILED") return Response.json({ error: "Os dados não conferem com o cadastro existente. Confirme nome, nascimento e telefone ou e-mail cadastrados na clínica." }, { status: 409 });
    if (error instanceof Error && error.message === "INVALID_ACQUISITION_SOURCE") return Response.json({ error: "Selecione uma opção ativa em Como conheceu a clínica?." }, { status: 400 });
    if (error instanceof Error && error.message === "PATIENT_STATE_WRITE_CONFLICT") {
      return Response.json({ error: "Houve outra atualização durante o cadastro. Confira seus dados e tente novamente." }, { status: 409 });
    }
    console.error("Não foi possível criar o acesso do paciente.", error instanceof Error ? error.message : "UNKNOWN");
    return Response.json({ error: "Não foi possível concluir o cadastro. Tente novamente." }, { status: 500 });
  }
}
