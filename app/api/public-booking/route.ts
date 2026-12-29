import { portalInsuranceDisplayName } from "../../portal-insurance";
import { isPortalBookingDateAllowed } from "../../patient-appointment-policy";
import { readPortalAppointmentNoticeHours } from "../../clinic-details";
import { normalizeLookupValue } from "../../appointment-normalization";
import { readPublicBookingState, sendSystemEmail, writePublicBookingAppointment } from "../../auth-server";
import { bookingProtocol, patientPortalAvailableTimes, publicBookingCatalog, publicBookingPatient } from "../../public-booking";
import { clientAddress, consumeRateLimit, rateLimitResponse } from "../../server-rate-limit";
import { readPatientPortalSession } from "../../patient-portal-server";
import { portalPhoneRequiredMessage, validPortalPhone } from "../../patient-portal-contact";

const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

function htmlEscape(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}

export async function GET(request: Request) {
  const limit = consumeRateLimit(`booking-read:${clientAddress(request)}`, { maxAttempts: 120, windowMs: 60_000, blockMs: 60_000 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  try {
    const state = await readPublicBookingState();
    const profile = await readPatientPortalSession(request).catch(() => null);
    const patient = profile && publicBookingPatient(Array.isArray(state.patients) ? state.patients : [], profile.name, profile.cpf);
    const patientCreatedAt = patient ? patient.createdAt : profile ? new Date().toISOString() : undefined;
    const catalog = publicBookingCatalog(state, undefined, "", patientCreatedAt);
    const url = new URL(request.url);
    const specialty = url.searchParams.get("specialty")?.trim() || "";
    const professional = url.searchParams.get("professional")?.trim() || "";
    const date = url.searchParams.get("date")?.trim() || "";
    const modality = url.searchParams.get("modality") || "Presencial";
    const consultationType = url.searchParams.get("consultationType")?.trim() || "Consulta";
    if (!specialty && !professional && !date) return Response.json(catalog);
    if (!isPortalBookingDateAllowed(date, catalog.maxBookingDays)) return Response.json({ error: "Selecione uma data dentro do período disponível no portal." }, { status: 400 });
    const validProfessional = catalog.professionals.some(item => item.name === professional && item.specialties.includes(specialty));
    if (!validProfessional) return Response.json({ error: "Profissional ou especialidade inválidos." }, { status: 400 });
    if (!["Consulta", "Retorno"].includes(consultationType)) return Response.json({ error: "Tipo de agendamento inválido." }, { status: 400 });
    return Response.json({ times: patientPortalAvailableTimes(state, specialty, professional, date, consultationType, Date.now(), modality), prices: publicBookingCatalog(state, date, professional, patientCreatedAt).prices[specialty] });
  } catch (error) {
    console.error("Não foi possível consultar a agenda pública.", error);
    return Response.json({ error: "A agenda está temporariamente indisponível. Tente novamente em instantes." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 32_768) {
    return Response.json({ error: "Solicitação muito extensa." }, { status: 413 });
  }
  const limit = consumeRateLimit(`booking-write:${clientAddress(request)}`, { maxAttempts: 8, windowMs: 10 * 60_000, blockMs: 20 * 60_000 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const payload = (await request.json().catch(() => null)) as null | Record<string, unknown>;
  if (!payload || payload.website) return Response.json({ error: "Dados inválidos." }, { status: 400 });
  const portalProfile = await readPatientPortalSession(request).catch(() => null);
  if (!portalProfile) return Response.json({ error: "Entre no Portal do Paciente para concluir o agendamento." }, { status: 401 });
  const phone = validPortalPhone(portalProfile.phone);
  if (!phone) return Response.json({ error: portalPhoneRequiredMessage, code: "PORTAL_PHONE_REQUIRED" }, { status: 400 });
  const name = portalProfile.name.trim().replace(/\s+/g, " ");
  const email = portalProfile.email.trim().toLocaleLowerCase("pt-BR");
  const specialty = String(payload.specialty || "").trim();
  const professional = String(payload.professional || "").trim();
  const date = String(payload.date || "").trim();
  const time = String(payload.time || "").trim();
  const plan = String(payload.plan || "Particular").trim();
  const attendanceType = String(payload.attendanceType || (normalizeLookupValue(plan) === "particular" ? "Particular" : "Convênio")).trim();
  const consultationType = String(payload.consultationType || "Consulta").trim();
  const modality = payload.modality === undefined ? "Presencial" : typeof payload.modality === "string" ? payload.modality.trim() : "";
  const consent = payload.consent === true;
  if (name.length < 3 || name.length > 120 || !emailPattern.test(email) || email.length > 254 || !isoDatePattern.test(date) || !timePattern.test(time) || !consent) {
    return Response.json({ error: "Confira nome, e-mail, data, horário e autorização de contato." }, { status: 400 });
  }
  try {
    const state = await readPublicBookingState();
    const catalog = publicBookingCatalog(state);
    if (!catalog.modalities.includes(modality)) return Response.json({ error: "Selecione uma modalidade disponível." }, { status: 400 });
    if (attendanceType !== "Particular" && attendanceType !== "Convênio") return Response.json({ error: "Tipo de atendimento inválido." }, { status: 400 });
    if (attendanceType === "Particular" && normalizeLookupValue(plan) !== "particular") return Response.json({ error: "Seleção de atendimento particular inválida." }, { status: 400 });
    if (attendanceType === "Convênio" && !catalog.insurancePlans.includes(plan)) return Response.json({ error: "Selecione um convênio disponível no Portal do Paciente." }, { status: 400 });
    if (!["Consulta", "Retorno"].includes(consultationType)) return Response.json({ error: "Selecione Consulta ou Retorno." }, { status: 400 });
    const availableTimes = patientPortalAvailableTimes(state, specialty, professional, date, consultationType, Date.now(), modality);
    if (!availableTimes.includes(time)) return Response.json({ error: "Este horário não está mais disponível. Escolha outro horário." }, { status: 409 });
    const protocol = bookingProtocol();
    const { doctorAuthorizedReturn, price } = await writePublicBookingAppointment({ name, phone, email, cpf: portalProfile.cpf, modality, specialty, professional, date, time, attendanceType: attendanceType as "Particular" | "Convênio", plan, consultationType: consultationType as "Consulta" | "Retorno", protocol });
    let emailSent = true;
    try {
      const formattedDate = date.split("-").reverse().join("/");
      await sendSystemEmail(
        email,
        `Confirmação de consulta Vivaclin — ${formattedDate} às ${time}`,
        `<p>Olá, ${htmlEscape(name)}.</p><p>Seu agendamento foi realizado com sucesso na Vivaclin Saúde.</p><p><b>Agendamento:</b> ${htmlEscape(doctorAuthorizedReturn ? "Retorno autorizado pela clínica" : consultationType)}<br><b>Modalidade:</b> ${htmlEscape(modality)}<br><b>Especialidade:</b> ${htmlEscape(specialty)}<br><b>Profissional:</b> ${htmlEscape(professional)}<br><b>Data:</b> ${htmlEscape(formattedDate)}<br><b>Horário:</b> ${htmlEscape(time)}<br><b>Tipo de atendimento:</b> ${htmlEscape(attendanceType)}${attendanceType === "Convênio" ? `<br><b>Convênio:</b> ${htmlEscape(portalInsuranceDisplayName(plan))}` : ""}${price.patientVisible ? `<br><b>Valor estimado:</b> ${price.amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}` : `<br><b>Pagamento:</b> realizado diretamente pelo IPSM`}<br><b>Protocolo:</b> ${htmlEscape(protocol)}</p><p>Valores são indicativos e poderão ser confirmados pela clínica. Em caso de necessidade de alteração, entre em contato com a Vivaclin.</p><p>Esta mensagem é uma confirmação automática. Não compartilhe seu protocolo publicamente.</p>`,
      );
    } catch (emailError) {
      emailSent = false;
      console.error("Agendamento salvo, mas a confirmação por e-mail não foi entregue.", emailError);
    }
    return Response.json({ booked: true, portalAppointmentNoticeHours: readPortalAppointmentNoticeHours(state.clinicDetails), protocol, date, time, specialty, professional, modality, attendanceType, plan, consultationType, doctorAuthorizedReturn, price: price.patientVisible ? price.amount : null, priceLabel: price.label, email, emailSent });
  } catch (error) {
    if (error instanceof Error && error.message === "PATIENT_BOOKING_CONFLICT") return Response.json({ error: "Já existe atendimento nesta especialidade e data ou em horário sobreposto." }, { status: 409 });
    if (error instanceof Error && error.message === "INVALID_BOOKING_MODALITY") return Response.json({ error: "A modalidade escolhida não está mais disponível." }, { status: 409 });
    if (error instanceof Error && error.message === "INVALID_PUBLIC_BOOKING_PLAN") return Response.json({ error: "O convênio escolhido não está mais disponível no Portal do Paciente." }, { status: 409 });
    if (error instanceof Error && error.message === "RETURN_UNAVAILABLE") return Response.json({ error: "Não há retorno disponível no prazo ou autorizado pela clínica para esta especialidade e profissional." }, { status: 409 });
    if (error instanceof Error && ["SLOT_UNAVAILABLE", "PATIENT_STATE_WRITE_CONFLICT"].includes(error.message)) {
      return Response.json({ error: "Este horário acabou de ser ocupado. Escolha outro horário." }, { status: 409 });
    }
    console.error("Não foi possível registrar o agendamento público.", error);
    return Response.json({ error: "Não foi possível concluir o agendamento. Tente novamente." }, { status: 500 });
  }
}
