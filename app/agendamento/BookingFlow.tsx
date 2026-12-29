"use client";

import { portalInsuranceDisplayName } from "../portal-insurance";
import { defaultClinicDetails } from "../clinic-details";
import { portalPhoneRequiredMessage, validPortalPhone } from "../patient-portal-contact";
import { isPortalSlotBookable } from "../patient-appointment-policy";
import { ConsultationNotice } from "../portal-paciente/ConsultationNotice";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

type AttendanceType = "Particular" | "Convênio";
type ConsultationType = "Consulta" | "Retorno";
type Catalog = { maxBookingDays?: number; modalities: string[]; specialties: string[]; professionals: Array<{ name: string; specialties: string[] }>; plans: string[]; insurancePlans: string[]; acquisitionSources: string[]; prices: Record<string, Record<string, number | null>> };
type Confirmation = { doctorAuthorizedReturn?: boolean; modality: string; portalAppointmentNoticeHours?: number; protocol: string; date: string; time: string; specialty: string; professional: string; attendanceType: AttendanceType; plan: string; consultationType: ConsultationType; price: number | null; priceLabel: string; email: string; emailSent: boolean };
type PortalProfile = { cpf: string; name: string; phone: string; email: string };

const specialtySlug = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const todayInSaoPaulo = () => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
};
const addDays = (date: string, days: number) => {
  const value = new Date(`${date}T12:00:00-03:00`);
  value.setDate(value.getDate() + days);
  return value.toISOString().slice(0, 10);
};
const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const isIpsm = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").includes("ipsm");
const normalizedChoice = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("pt-BR");

const clinicAreas = [
  { label: "Clínica geral", specialties: ["Clínico Geral", "Clínica Geral"], icon: "M5 3v5a5 5 0 0 0 10 0V3M3 3h4m6 0h4M10 13v3a4 4 0 0 0 8 0v-2m0 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" },
  { label: "Geriatria", specialties: ["Geriatria"], icon: "M11 7a3 3 0 1 0-6 0 3 3 0 0 0 6 0Zm-8 13v-3a5 5 0 0 1 10 0v3m2-16a3 3 0 1 1 0 6m1 3a5 5 0 0 1 5 5v2" },
  { label: "Reumatologia", specialties: ["Reumatologia"], icon: "M8 3v4l3 4-3 4v6m8-18v4l-3 4 3 4v6M7 11h10" },
  { label: "Psicologia", contactClinic: true, specialties: ["Psicologia"], icon: "M12 4v16M12 5a3 3 0 0 0-5 0 4 4 0 0 0-2 7 4 4 0 0 0 3 6c0 3 4 4 4 0m0-13a3 3 0 0 1 5 0 4 4 0 0 1 2 7 4 4 0 0 1-3 6c0 3-4 4-4 0" },
  { label: "Gastroenterologia", specialties: ["Gastroenterologia"], icon: "M9 3v5c0 3 2 4 4 3 5-3 8 0 6 4-2 5-8 6-12 3-2-1-2-4 0-5m6-10v5c0 1 1 1 2 0" },
  { label: "Nutrição", contactClinic: true, specialties: ["Nutrição"], icon: "M12 8c-2-4-5-4-7-2-3 3-1 11 2 14 2 2 4 0 5 0s3 2 5 0c3-3 5-11 2-14-2-2-5-2-7 2Zm0 0c0-3 2-5 5-5" },
  { label: "Estética", contactClinic: true, specialties: ["Esteticista", "Estética"], icon: "M12 20c-7 0-10-4-10-9 5 0 8 3 10 9Zm0 0c7 0 10-4 10-9-5 0-8 3-10 9Zm0 0c-4-5-4-11 0-16 4 5 4 11 0 16Z" },
  { label: "Atendimentos domiciliares", contactClinic: true, specialties: [], icon: "M2 11 12 3l10 8m-3-1v11H5V10m7 3v6m-3-3h6" },
];

function AvailabilityGrid({ now, today, lastDay, specialty, professional, modality, consultationType, returnUntil, selectedDate, selectedTime, onSelect }: {
  now: number;
  today: string;
  lastDay: string;
  specialty: string;
  professional: string;
  modality: string;
  consultationType: ConsultationType;
  returnUntil?: string;
  selectedDate: string;
  selectedTime: string;
  onSelect: (date: string, time: string) => void;
}) {
  const [start, setStart] = useState(() => selectedDate || today);
  const [expanded, setExpanded] = useState(false);
  const [days, setDays] = useState<Record<string, string[] | null>>({});
  const dates = useMemo(() => [0, 1, 2, 3].map(offset => addDays(start, offset)).filter(day => day <= lastDay), [start, lastDay]);
  const availabilityKey = JSON.stringify([dates, specialty, professional, modality, consultationType, returnUntil]);
  const [previousAvailabilityKey, setPreviousAvailabilityKey] = useState(availabilityKey);
  if (availabilityKey !== previousAvailabilityKey) {
    setPreviousAvailabilityKey(availabilityKey);
    setDays({});
  }

  useEffect(() => {
    const controller = new AbortController();
    for (const date of dates) {
      const type = returnUntil ? (date <= returnUntil ? "Retorno" : "Consulta") : consultationType;
      const query = new URLSearchParams({ specialty, professional, date, modality, consultationType: type });
      fetch(`/api/public-booking?${query}`, { cache: "no-store", signal: controller.signal })
        .then(async response => {
          if (!response.ok) throw new Error("Disponibilidade indisponível");
          const data: { times: string[] } = await response.json();
          if (!controller.signal.aborted) setDays(current => ({ ...current, [date]: data.times }));
        })
        .catch(() => {
          if (!controller.signal.aborted) setDays(current => ({ ...current, [date]: null }));
        });
    }
    return () => controller.abort();
  }, [dates, specialty, professional, modality, consultationType, returnUntil]);

  function turnPage(offset: number) {
    const next = addDays(start, offset);
    setStart(next < today ? today : next);
    setExpanded(false);
  }

  const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "America/Sao_Paulo" });
  const dayMonth = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: "America/Sao_Paulo" });
  return <div className="booking-calendar" aria-label="Horários disponíveis por dia">
    <div className="booking-calendar-pages">
      <button type="button" className="back-button" onClick={() => turnPage(-4)} disabled={start <= today} aria-label="Dias anteriores">‹</button>
      <button type="button" className="back-button" onClick={() => turnPage(4)} disabled={addDays(start, 4) > lastDay} aria-label="Próximos dias">›</button>
    </div>
    <div className="booking-calendar-grid">
      {dates.map(date => {
        const value = new Date(date + "T15:00:00Z");
        const label = date === today ? "Hoje" : date === addDays(today, 1) ? "Amanhã" : weekday.format(value);
        const times = days[date]?.filter(slot => isPortalSlotBookable(date, slot, now)) ?? days[date];
        return <div className="booking-calendar-day" key={date}>
          <strong>{label}</strong><time dateTime={date}>{dayMonth.format(value)}</time>
          {times === undefined ? <small>Buscando…</small>
            : times === null ? <small>Erro na consulta</small>
            : !times.length ? <small>Sem horários</small>
            : times.slice(0, expanded ? undefined : 3).map(time => <button type="button" key={time}
                aria-pressed={selectedDate === date && selectedTime === time}
                aria-label={`${dayMonth.format(value)} às ${time}`}
                onClick={() => onSelect(date, time)}>{time}</button>)}
        </div>;
      })}
    </div>
    {dates.some(date => (days[date]?.filter(slot => isPortalSlotBookable(date, slot, now)).length || 0) > 3) &&
      <button type="button" className="booking-calendar-more back-button" onClick={() => setExpanded(value => !value)} aria-expanded={expanded}>
        {expanded ? "Ver menos" : "Ver mais horários"}
      </button>}
  </div>;
}

export function BookingFlow({ patientProfile, initialConsultationType = "Consulta", eligibleReturns, onIdentityRequired, onOpenPatientArea, onVisibleProfessionalsChange, contactHref, clinicWhatsAppUrl }: { patientProfile?: PortalProfile; initialConsultationType?: ConsultationType; eligibleReturns?: { specialty: string; professional: string; until: string; doctorAuthorized?: boolean }[]; onIdentityRequired?: () => void; onOpenPatientArea: () => void; onVisibleProfessionalsChange?: (names: string[]) => void; contactHref?: string; clinicWhatsAppUrl: string }) {
  const params = useSearchParams();
  const [catalog, setCatalog] = useState<Catalog>({ modalities: [], specialties: [], professionals: [], plans: ["Particular"], insurancePlans: [], acquisitionSources: [], prices: {} });
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingTimes, setLoadingTimes] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [modality, setModality] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [professional, setProfessional] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [areaNotice, setAreaNotice] = useState("");
  const [contactArea, setContactArea] = useState("");
  const contactDialog = useRef<HTMLDialogElement>(null);
  const [times, setTimes] = useState<string[]>([]);
  const [name, setName] = useState(patientProfile?.name || "");
  const [email, setEmail] = useState(patientProfile?.email || "");
  const hasBookingIdentity = Boolean(patientProfile);
  const [phoneRejected, setPhoneRejected] = useState(false);
  const needsPhone = !validPortalPhone(patientProfile?.phone) || phoneRejected;
  const [awaitingIdentity, setAwaitingIdentity] = useState(false);
  const [consultationType, setConsultationType] = useState<ConsultationType>(patientProfile ? "Consulta" : initialConsultationType);
  const [attendanceType, setAttendanceType] = useState<AttendanceType>("Particular");
  const [insurancePlan, setInsurancePlan] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const minDate = todayInSaoPaulo();
  const maxDate = addDays(minDate, catalog.maxBookingDays ?? defaultClinicDetails.portalBookingWindowDays);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (step < 2 || confirmation) return;
    const tick = () => setNow(Date.now());
    const firstTick = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(firstTick);
      window.clearInterval(timer);
    };
  }, [step, confirmation]);
  const slotStillAvailable = Boolean(time && date >= minDate && date <= maxDate && isPortalSlotBookable(date, time, now));
  const identityRequired = Boolean(onIdentityRequired);

  useEffect(() => {
    let active = true;
    fetch("/api/public-booking", { cache: "no-store" })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || "Não foi possível carregar a agenda."); return data as Catalog; })
      .then(data => {
        if (!active) return;
        setCatalog(data);
        const requestedSlug = params.get("especialidade") || "";
        const requested = data.specialties.find(item => specialtySlug(item) === requestedSlug);
        if (!identityRequired && requested) setSpecialty(requested);
        setInsurancePlan(current => data.insurancePlans.includes(current) ? current : "");
      })
      .catch(reason => active && setError(reason instanceof Error ? reason.message : "Não foi possível carregar a agenda."))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [params, identityRequired]);

  const professionalOptions = useMemo(() => catalog.professionals.filter(item => !specialty || item.specialties.includes(specialty)), [catalog.professionals, specialty]);
  const hasSelectedCare = Boolean(specialty && professionalOptions.some(item => item.name === professional));
  useEffect(() => {
    const selected = professionalOptions.find(item => item.name === professional);
    const visible = selected ? [selected] : specialty ? professionalOptions : [];
    onVisibleProfessionalsChange?.(visible.map(item => item.name));
  }, [onVisibleProfessionalsChange, professional, professionalOptions, specialty]);

  const eligibleReturn = eligibleReturns?.find(item => normalizedChoice(specialty) === normalizedChoice(item.specialty) &&
    normalizedChoice(professional) === normalizedChoice(item.professional));
  const desiredAppointmentIsReturn = useMemo(() => Boolean(
    patientProfile && eligibleReturn
    && normalizedChoice(specialty) === normalizedChoice(eligibleReturn.specialty)
    && normalizedChoice(professional) === normalizedChoice(eligibleReturn.professional)
    && (!date || date <= eligibleReturn.until || eligibleReturn.doctorAuthorized)
  ), [date, eligibleReturn, patientProfile, professional, specialty]);

  if (professional && !professionalOptions.some(item => item.name === professional)) setProfessional("");

  const careSelection = JSON.stringify([specialty, professional]);
  const [previousCareSelection, setPreviousCareSelection] = useState(careSelection);
  if (careSelection !== previousCareSelection) {
    setPreviousCareSelection(careSelection);
    setModality("");
    setDate("");
    setTime("");
    setTimes([]);
  }

  const [previousPatientProfile, setPreviousPatientProfile] = useState(patientProfile);
  if (patientProfile !== previousPatientProfile) {
    setPreviousPatientProfile(patientProfile);
    setName(patientProfile?.name || "");
    if (phoneRejected) { setPhoneRejected(false); setError(""); }
    setEmail(patientProfile?.email || "");
    if (patientProfile && awaitingIdentity) {
      setAwaitingIdentity(false);
      setStep(3);
    }
  }

  const desiredConsultationType = desiredAppointmentIsReturn ? "Retorno" : "Consulta";
  const [previousConsultationIntent, setPreviousConsultationIntent] = useState({
    profile: patientProfile,
    type: desiredConsultationType,
  });
  if (previousConsultationIntent.profile !== patientProfile || previousConsultationIntent.type !== desiredConsultationType) {
    setPreviousConsultationIntent({ profile: patientProfile, type: desiredConsultationType });
    if (patientProfile) setConsultationType(desiredConsultationType);
  }

  const [datedPrices, setDatedPrices] = useState<{ date: string; specialty: string; professional: string; prices: Record<string, number | null> }>();
  const timeQuery = JSON.stringify([specialty, professional, date, consultationType]);
  const [previousTimeQuery, setPreviousTimeQuery] = useState(timeQuery);
  if (timeQuery !== previousTimeQuery) {
    setPreviousTimeQuery(timeQuery);
    if (!specialty || !professional || !date) { setTimes([]); setTime(""); }
    else { setLoadingTimes(true); setError(""); }
  }
  useEffect(() => {
    if (!specialty || !professional || !date) return;
    let active = true;
    const query = new URLSearchParams({ specialty, professional, date, modality, consultationType });
    fetch(`/api/public-booking?${query}`, { cache: "no-store" })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || "Não foi possível consultar os horários."); return data as { times: string[]; prices?: Record<string, number | null> }; })
      .then(data => {
        if (!active) return;
        setTimes(data.times);
        setTime(current => data.times.includes(current) ? current : "");
        setDatedPrices(data.prices ? { date, specialty, professional, prices: data.prices } : undefined);
      })
      .catch(reason => { if (active) { setTimes([]); setTime(""); setError(reason instanceof Error ? reason.message : "Não foi possível consultar os horários."); } })
      .finally(() => active && setLoadingTimes(false));
    return () => { active = false; };
  }, [consultationType, date, modality, professional, specialty]);

  const selectedPlan = attendanceType === "Particular" ? "Particular" : insurancePlan;
  const estimatedPrice = consultationType === "Retorno" ? 0
    : datedPrices?.date === date && datedPrices.specialty === specialty && datedPrices.professional === professional ? datedPrices.prices[selectedPlan]
    : date ? undefined : catalog.prices[specialty]?.[selectedPlan];
  const priceHiddenByIpsm = attendanceType === "Convênio" && isIpsm(insurancePlan);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (needsPhone || submitting || loadingTimes || step !== 3 || !modality || !slotStillAvailable || !times.includes(time) || (onIdentityRequired && !hasBookingIdentity)) return;
    setSubmitting(true); setError("");
    try {
      const plan = selectedPlan;
      const response = await fetch("/api/public-booking", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, modality, specialty, professional, date, time, attendanceType, plan, consultationType, consent, website }) });
      const data = await response.json();
      if (data.code === "PORTAL_PHONE_REQUIRED") { setPhoneRejected(true); return; }
      if (!response.ok) throw new Error(data.error || "Não foi possível concluir o agendamento.");
      setConfirmation(data as Confirmation);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível concluir o agendamento.");
      if (reason instanceof Error && reason.message.includes("horário")) setStep(2);
    } finally { setSubmitting(false); }
  }

  function selectModality(value: string) {
    setModality(value);
    setDate("");
    setTime("");
    setError("");
  }

  if (loading) return <div className="booking-card booking-loading" aria-live="polite">Consultando a agenda da Vivaclin…</div>;
  if (confirmation) return <div className="booking-card booking-success" aria-live="polite">
    <span className="success-mark" aria-hidden="true">✓</span><p className="eyebrow"><span /> Consulta agendada</p><h2>Agendamento confirmado, {name.split(" ")[0]}!</h2><p>Seu horário já foi incluído na agenda da Vivaclin. Guarde o protocolo abaixo.</p>
    <dl className="booking-summary"><div><dt>Protocolo</dt><dd>{confirmation.protocol}</dd></div><div><dt>Agendamento</dt><dd>{confirmation.doctorAuthorizedReturn ? "Retorno autorizado pela clínica" : confirmation.consultationType}</dd></div><div><dt>Modalidade</dt><dd>{confirmation.modality}</dd></div><div><dt>Especialidade</dt><dd>{confirmation.specialty}</dd></div><div><dt>Profissional</dt><dd>{confirmation.professional}</dd></div><div><dt>Data e horário</dt><dd>{confirmation.date.split("-").reverse().join("/")} às {confirmation.time}</dd></div><div><dt>Tipo de atendimento</dt><dd>{confirmation.attendanceType}{confirmation.attendanceType === "Convênio" ? ` — ${portalInsuranceDisplayName(confirmation.plan)}` : ""}</dd></div><div><dt>{confirmation.price === null ? "Pagamento" : "Valor estimado"}</dt><dd>{confirmation.price === null ? confirmation.priceLabel : money(confirmation.price)}</dd></div><div><dt>Confirmação por e-mail</dt><dd>{confirmation.emailSent ? `Enviada para ${confirmation.email}` : `Não foi possível enviar para ${confirmation.email}. Guarde o protocolo exibido.`}</dd></div></dl>
    {onIdentityRequired && <ConsultationNotice noticeHours={confirmation.portalAppointmentNoticeHours} />}
    <button className="button button-secondary" onClick={() => { setConfirmation(null); setStep(1); setDate(""); setTime(""); setName(patientProfile?.name || ""); setEmail(patientProfile?.email || ""); setConsultationType(patientProfile ? (desiredAppointmentIsReturn ? "Retorno" : "Consulta") : initialConsultationType); setAttendanceType("Particular"); setInsurancePlan(""); setConsent(false); }}>Fazer novo agendamento</button>
  </div>;

  return <form className="booking-card" onSubmit={submit}>
    {step === 1 && <section className="booking-areas" aria-labelledby="booking-areas-title">
      <h2 id="booking-areas-title">Áreas de atendimento</h2>
      <div className="booking-area-grid">
        {clinicAreas.map(area => {
          const match = catalog.specialties.find(item =>
            area.specialties.some(name => normalizedChoice(item) === normalizedChoice(name)) &&
            catalog.professionals.some(professional => professional.specialties.includes(item))
          );
          return <button key={area.label} type="button"
            aria-haspopup={area.contactClinic ? "dialog" : undefined}
            aria-pressed={area.contactClinic ? undefined : Boolean(match && match === specialty)}
            onClick={() => {
              if (area.contactClinic) {
                setContactArea(area.label);
                contactDialog.current?.showModal();
                return;
              }
              if (!match) {
                setSpecialty("");
                setProfessional("");
                setDate("");
                setTime("");
                setAreaNotice(area.label);
                return;
              }
              setAreaNotice("");
              setSpecialty(match === specialty ? "" : match);
              setProfessional("");
            }}>
            <span><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round"><path d={area.icon} /></svg></span>
            {area.label}
          </button>;
        })}
      </div>
      {areaNotice && <p role="status">{areaNotice}: entre em contato com a clínica {contactHref
        ? <>pelo <a href={contactHref}>contato no rodapé</a></>
        : "para agendar"}.</p>}
    </section>}
    <dialog ref={contactDialog} className="confirmation-dialog booking-contact-dialog" aria-labelledby="booking-contact-title" aria-describedby="booking-contact-description">
      <div>
        <h2 id="booking-contact-title">{contactArea}</h2>
        <p id="booking-contact-description">Para mais informações e agendamentos, fale com a VivaClin pelo WhatsApp.</p>
      </div>
      <div className="confirmation-actions">
        <button type="button" className="button button-secondary" autoFocus onClick={() => contactDialog.current?.close()}>Permanecer na página</button>
        <a className="button button-primary" href={clinicWhatsAppUrl} target="_blank" rel="noopener" onClick={() => contactDialog.current?.close()}>Continuar para o WhatsApp</a>
      </div>
    </dialog>
    <div className="booking-progress" aria-label={`Etapa ${step} de 3`}>{[1, 2, 3].map(item => <span className={item <= step ? "active" : ""} key={item} />)}</div><p className="step-label">Etapa {step} de 3</p>{error && <div className="booking-error" role="alert">{error}</div>}
    {step === 1 && <fieldset><legend>Escolha a especialidade, o profissional e a modalidade</legend><label>Especialidade<select value={specialty} onChange={event => { setAreaNotice(""); setSpecialty(event.target.value); if (!event.target.value) setProfessional(""); }} required><option value="">Selecione uma opção</option>{catalog.specialties.map(item => <option value={item} key={item}>{item}</option>)}</select></label><label>Profissional<select value={professional} onChange={event => { setProfessional(event.target.value); setTime(""); }} required><option value="">Selecione o profissional</option>{professionalOptions.map(item => <option value={item.name} key={item.name}>{item.name}</option>)}</select></label>{hasSelectedCare && <label>Modalidade<select value={modality} onChange={event => selectModality(event.target.value)} required><option value="">Selecione a modalidade</option>{catalog.modalities.map(item => <option key={item}>{item}</option>)}</select></label>}{(!onIdentityRequired || patientProfile) && <label>Classificação do agendamento<select value={consultationType} disabled={Boolean(patientProfile)} onChange={event => { setConsultationType(event.target.value as ConsultationType); setDate(""); setTime(""); }} required><option>Consulta</option><option>Retorno</option></select><small className="booking-field-help">{patientProfile ? (specialty && professional ? (desiredAppointmentIsReturn ? "Retorno identificado automaticamente: mesma especialidade e profissional da última consulta, dentro do prazo." : "Nova consulta identificada automaticamente: a escolha não se enquadra nas condições do retorno disponível.") : "Escolha a especialidade e o profissional. O sistema comparará sua escolha com a última consulta finalizada.") : "Retornos são confirmados somente quando houver consulta finalizada com o mesmo profissional e especialidade, dentro do prazo de 30 dias."}</small></label>}{patientProfile && specialty && professional && <div className={`portal-return-status ${desiredAppointmentIsReturn ? "eligible" : ""}`} aria-live="polite"><b>{desiredAppointmentIsReturn ? "✓ Este agendamento será um retorno" : "Este agendamento será uma nova consulta"}</b><span>{desiredAppointmentIsReturn ? "A última consulta permite retorno com o profissional e a especialidade escolhidos." : "O atendimento escolhido não corresponde a um retorno válido da última consulta."}</span></div>}{!catalog.specialties.length && <p className="booking-empty">Nenhum profissional ativo com especialidade cadastrada. Entre em contato com a clínica.</p>}<button type="button" className="button button-primary booking-next" disabled={!hasSelectedCare || !modality} onClick={() => { setError(""); if (!date) setDate(minDate); setStep(2); }}>Consultar horários →</button></fieldset>}
    {step === 2 && <fieldset><legend>Escolha um horário disponível</legend><p className="booking-selection"><b>{consultationType} • {specialty}</b><span>{professional} • {modality}{patientProfile && date ? ` • classificação atualizada para a data escolhida` : ""}</span></p><AvailabilityGrid now={now} today={minDate} lastDay={maxDate} specialty={specialty} professional={professional} modality={modality}
      consultationType={consultationType}
      returnUntil={patientProfile && eligibleReturn && normalizedChoice(specialty) === normalizedChoice(eligibleReturn.specialty)
        && normalizedChoice(professional) === normalizedChoice(eligibleReturn.professional) ? (eligibleReturn.doctorAuthorized ? maxDate : eligibleReturn.until) : undefined}
      selectedDate={date} selectedTime={time} onSelect={(day, slot) => { setDate(day); setTime(slot); }} />
      {slotStillAvailable && <p className="booking-selected-slot" role="status">Selecionado: {date.split("-").reverse().join("/")} às {time}.</p>}
      <div className="booking-controls"><button type="button" className="back-button" onClick={() => setStep(1)}>← Voltar</button><button type="button" className="button button-primary" disabled={!slotStillAvailable || loadingTimes || !times.includes(time)} onClick={() => { setError(""); if (onIdentityRequired && !patientProfile) { setAwaitingIdentity(true); onIdentityRequired(); } else { setStep(3); } }}>Continuar →</button></div></fieldset>}
    {step === 3 && <fieldset><legend>Informe seus dados para concluir</legend><p className="booking-selection"><b>{consultationType} • {date.split("-").reverse().join("/")} às {time}</b><span>{specialty} • {professional} • {modality}</span></p>{!loadingTimes && !slotStillAvailable && <p className="booking-empty" role="status">Selecione outro horário para continuar.</p>}{patientProfile ? <div className="portal-identity-summary"><small>PACIENTE IDENTIFICADO</small><b>{patientProfile.name}</b><span>CPF final {patientProfile.cpf.slice(-4)} • {patientProfile.email}</span></div> : <><label>Nome completo<input value={name} maxLength={120} onChange={event => setName(event.target.value)} placeholder="Digite seu nome" autoComplete="name" required /></label><label>E-mail para confirmação<input value={email} maxLength={254} onChange={event => setEmail(event.target.value)} placeholder="seuemail@exemplo.com" type="email" autoComplete="email" required /></label></>}{needsPhone && <p className="booking-empty" role="status">{portalPhoneRequiredMessage} <button type="button" className="back-button" onClick={onOpenPatientArea}>Minha área</button></p>}<label>Tipo de atendimento<select value={attendanceType} onChange={event => { const nextType = event.target.value as AttendanceType; setAttendanceType(nextType); if (nextType === "Particular") setInsurancePlan(""); }} required><option>Particular</option><option>Convênio</option></select></label>{attendanceType === "Convênio" && <label>Convênio<select value={insurancePlan} onChange={event => setInsurancePlan(event.target.value)} required><option value="">Selecione o convênio</option>{catalog.insurancePlans.map(item => <option key={item} value={item}>{portalInsuranceDisplayName(item)}</option>)}</select><small className="booking-field-help">São exibidos somente os convênios ativos cadastrados no sistema.</small></label>}{attendanceType === "Convênio" && !catalog.insurancePlans.length && <p className="booking-empty">Nenhum convênio ativo está disponível. Selecione atendimento Particular ou entre em contato com a clínica.</p>}{selectedPlan && <div className={`booking-price-preview ${priceHiddenByIpsm ? "booking-price-ipsm" : ""}`} aria-live="polite"><small>{priceHiddenByIpsm ? "CONVÊNIO IPSM" : "VALOR ESTIMADO"}</small>{priceHiddenByIpsm ? <><strong>Pagamento pelo IPSM</strong><span>Nenhum valor é apresentado ou cobrado do paciente neste agendamento.</span></> : <><strong>{typeof estimatedPrice === "number" ? money(estimatedPrice) : "Valor a confirmar"}</strong><span>{consultationType === "Retorno" ? "Retorno sujeito à validação do prazo de 30 dias." : "O valor definitivo será confirmado pela clínica."}</span></>}</div>}<label className="booking-honeypot" aria-hidden="true">Não preencher<input tabIndex={-1} autoComplete="off" value={website} onChange={event => setWebsite(event.target.value)} /></label><label className="consent"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} required /><span>Autorizo o uso destes dados para realizar o agendamento, enviar a confirmação por e-mail e permitir o contato da Vivaclin.</span></label><div className="booking-controls"><button type="button" className="back-button" onClick={() => setStep(2)}>← Voltar</button><button className="button button-primary" disabled={loadingTimes || !slotStillAvailable || !times.includes(time) || !name.trim() || needsPhone || !email.trim() || (attendanceType === "Convênio" && !catalog.insurancePlans.includes(insurancePlan)) || !consent || submitting} type="submit">{submitting ? "Agendando…" : "Confirmar agendamento"}</button></div></fieldset>}
  </form>;
}
