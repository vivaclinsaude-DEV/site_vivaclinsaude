"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { bindClinicSyncTriggers, sameClinicValue } from "../clinic-live-sync";
import { normalizeLookupValue } from "../appointment-normalization";
import { PortalAccessLayout } from "../PortalAccessLayout";
import { defaultClinicDetails } from "../clinic-details";
import { ConsultationNotice } from "./ConsultationNotice";
import { PatientAppointments, type PatientAppointment } from "./PatientAppointments";
import { BookingFlow } from "../agendamento/BookingFlow";

type Summary = {
  appointments?: PatientAppointment[];
  portalAppointmentNoticeHours?: number;
  profile: { cpf: string; name: string; birthDate: string; email: string; phone: string };
  lastConsultation: null | { date?: string; time?: string; detail?: string; status?: string; consultationType?: string; plan?: string };
  returnForfeited?: boolean;
  eligibleReturn: null | { specialty: string; professional: string; until: string; doctorAuthorized?: boolean };
  eligibleReturns?: NonNullable<Summary["eligibleReturn"]>[];
  nextBookingType: "Consulta" | "Retorno";
};

const emptyRegistration = {
  name: "", cpf: "", birthDate: "", gender: "", phone: "", email: "", zipCode: "", street: "", number: "",
  complement: "", neighborhood: "", city: "", state: "MG", acquisitionSource: "", password: "", confirmation: "", website: "",
};

const formatCpf = (value: string) => value.replace(/\D/g, "").slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
const formatDate = (value?: string) => value ? value.split("-").reverse().join("/") : "Não informada";

const clinicWhatsAppUrl = "https://wa.me/5531920090831?text=Ol%C3%A1,%20acessei%20o%20site%20e%20gostaria%20de%20mais%20informa%C3%A7%C3%B5es!";
const clinicMapsUrl = "https://www.google.com/maps/place/R.+Sete+de+Setembro,+863+-+Nacional,+Contagem+-+MG,+32185-060/@-19.8528706,-44.0292164,17z/data=!3m1!4b1!4m6!3m5!1s0xa693d026eaf219:0x71a4c26a97fd016d!8m2!3d-19.8528706!4d-44.0292164!16s%2Fg%2F11f1231r0y?entry=ttu&g_ep=EgoyMDI2MTEyMy4wIKXMDSoASAFQAw%3D%3D";

const clinicTeam = [
  { name: "Dra. Juliana Coimbra de Mendonça", aliases: ["Juliana Coimbra", "Juliana Coimbra Mendonça"], role: "Médica", portrait: 1,
    details: ["Graduada em Medicina pela FAME – Faculdade de Medicina de Barbacena.", "Pós-graduada em Reumatologia e Geriatria."] },
  { name: "Dra. Danielle Lima da Costa", aliases: ["Danielle Costa", "Danielle Lima Costa", "Danielle L Costa"], role: "Médica", portrait: 2,
    details: ["Graduada em Medicina pela FAMINAS – Faculdade de Minas.", "Pós-graduada em Gastroenterologia pela Afya Educação Médica."] },
  { name: "Dra. Sílvia Carvalho", aliases: [], role: "Nutricionista", portrait: 3,
    details: ["Formada pela PUC Minas.", "Especializada em Nutrição Clínica e Nutrição Oncológica pelo Hospital Santa Casa de BH, pela Associação Brasileira de Nutrição Oncológica e pela Universidade Federal de São João del Rei."] },
  { name: "Dra. Jaqueline Pantolfo", aliases: [], role: "Psicóloga", portrait: 4,
    details: ["Em breve, mais informações sobre a Dra. Jaqueline Pantolfo."] },
];

const normalizedProfessional = (name: string) =>
  normalizeLookupValue(name).replace(/^dr(?:a)?\.?\s+/, "").replace(/\./g, "");


export function PatientPortal() {
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"login" | "register" | "dashboard" | "booking">("booking");
  const resumeBooking = useRef(false);
  const [visibleProfessionalNames, setVisibleProfessionalNames] = useState<string[]>([]);
  const [flippedCards, setFlippedCards] = useState<Record<string, boolean>>({});
  const [bookingInstance, setBookingInstance] = useState(0);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [cpf, setCpf] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [registration, setRegistration] = useState(emptyRegistration);
  const [acquisitionSources, setAcquisitionSources] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [contactStatus, setContactStatus] = useState("");
  const [savingContact, setSavingContact] = useState(false);
  const dashboardSyncEpoch = useRef(0);
  const dashboardRead = useRef<AbortController | null>(null);
  const dashboardCpf = summary?.profile.cpf;
  useEffect(() => {
    if (mode !== "dashboard" || !dashboardCpf || busy || savingContact) return;
    const refresh = () => {
      if (dashboardRead.current) return;
      const controller = new AbortController();
      const epoch = dashboardSyncEpoch.current;
      dashboardRead.current = controller;
      const deadline = window.setTimeout(() => controller.abort(), 20_000);
      void fetch("/api/patient-portal/session", { credentials: "same-origin", cache: "no-store", signal: controller.signal })
        .then(async response => {
          if (!response.ok) return;
          const latest = await response.json() as Summary;
          if (controller.signal.aborted || epoch !== dashboardSyncEpoch.current) return;
          setSummary(current => current && current.profile.cpf === latest.profile?.cpf && !sameClinicValue(current, latest) ? latest : current);
        }).catch(() => undefined).finally(() => {
          window.clearTimeout(deadline);
          if (dashboardRead.current === controller) dashboardRead.current = null;
        });
    };
    const unbind = bindClinicSyncTriggers(refresh, window, document, 30_000);
    return () => { unbind(); dashboardRead.current?.abort(); dashboardRead.current = null; };
  }, [mode, dashboardCpf, busy, savingContact]);

  useEffect(() => {
    fetch("/api/patient-portal/session", { credentials: "same-origin", cache: "no-store" })
      .then(async response => response.ok ? await response.json() as Summary : null)
      .then(data => { if (data) { setSummary(data); setMode("dashboard"); } })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetch("/api/public-booking", { cache: "no-store" })
      .then(async response => response.ok ? await response.json() as { acquisitionSources?: string[] } : null)
      .then(data => setAcquisitionSources(data?.acquisitionSources || []))
      .catch(() => setAcquisitionSources([]));
  }, []);

  async function login(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/patient-portal/login", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cpf, password }) });
      const data = await response.json().catch(() => null) as (Summary & { error?: string }) | null;
      if (!response.ok || !data?.profile) throw new Error(data?.error || "Não foi possível entrar agora. Tente novamente ou entre em contato com a clínica.");
      setSummary(data); setMode(resumeBooking.current ? "booking" : "dashboard"); resumeBooking.current = false; setPassword("");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível entrar."); }
    finally { setBusy(false); }
  }

  async function register(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/patient-portal/register", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(registration) });
      const data = await response.json().catch(() => null) as (Summary & { error?: string }) | null;
      if (!response.ok || !data?.profile) throw new Error(data?.error || "Não foi possível concluir o cadastro agora. Tente novamente ou entre em contato com a clínica.");
      setSummary(data); setMode(resumeBooking.current ? "booking" : "dashboard"); resumeBooking.current = false; setRegistration(emptyRegistration);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível concluir o cadastro."); }
    finally { setBusy(false); }
  }

  async function refreshAppointments() {
    dashboardSyncEpoch.current++;
    dashboardRead.current?.abort();
    const response = await fetch("/api/patient-portal/session", { cache: "no-store" });
    if (!response.ok) throw new Error("Atualize a página para conferir sua agenda.");
    const latest = await response.json() as Summary;
    setSummary(current => current?.profile.cpf === latest.profile.cpf ? latest : current);
  }

  async function saveContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const phone = new FormData(event.currentTarget).get("phone");
    const currentCpf = summary?.profile.cpf;
    setContactStatus("");
    dashboardSyncEpoch.current++;
    dashboardRead.current?.abort();
    setSavingContact(true);
    try {
      const response = await fetch("/api/patient-portal/session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await response.json() as { phone?: string; error?: string };
      if (!response.ok || !data.phone) throw new Error(data.error || "Não foi possível atualizar seu telefone.");
      const updatedPhone = data.phone;
      setSummary(current => current && current.profile.cpf === currentCpf
        ? { ...current, profile: { ...current.profile, phone: updatedPhone } } : current);
      setContactStatus("Telefone atualizado. Você pode voltar ao agendamento.");
    } catch (reason) {
      setContactStatus(reason instanceof Error ? reason.message : "Não foi possível atualizar seu telefone.");
    } finally { setSavingContact(false); }
  }

  async function logout() {
    dashboardSyncEpoch.current++;
    dashboardRead.current?.abort();
    await fetch("/api/patient-portal/logout", { method: "POST", credentials: "same-origin" }).catch(() => undefined);
    setSummary(null); setBookingInstance(current => current + 1); setMode("booking"); setCpf(""); setPassword(""); setError("");
  }

  if (loading) return <main className="patient-portal-page"><section className="portal-card portal-loading">Carregando o Portal do Paciente…</section></main>;
  const visibleTeam = visibleProfessionalNames.map(name =>
    clinicTeam.find(member => [member.name, ...member.aliases].some(alias =>
      normalizedProfessional(alias) === normalizedProfessional(name)))
    ?? { name, role: "", portrait: 0, details: ["Informações do profissional em breve."] }
  );

  return <>
    <div className="patient-portal-booking" hidden={mode !== "booking"}>
      <PortalAccessLayout portal="patient" variant="booking"
        eyebrow="PORTAL DO PACIENTE"
        title="Agende sua consulta"
        description="Escolha a especialidade, o profissional e um horário disponível. Ao entrar, o sistema verificará sua última consulta para identificar se o atendimento pode ser um retorno."
        storyFooter="Vivaclin Saúde • Contagem/MG">
        <div className="vivaclin-portal-action">
          <button type="button" className="back-button" onClick={() => { setMode(summary ? "dashboard" : "login"); if (summary) void refreshAppointments().catch(() => undefined); }}>{summary ? "Minha área" : "Já sou paciente"}</button>
        </div>
        <BookingFlow key={bookingInstance} contactHref="#contato-da-clinica" clinicWhatsAppUrl={clinicWhatsAppUrl} onVisibleProfessionalsChange={setVisibleProfessionalNames} patientProfile={summary?.profile} eligibleReturns={summary?.eligibleReturns}
          onIdentityRequired={() => { resumeBooking.current = true; setError(""); setMode("login"); }}
          onOpenPatientArea={() => { setContactStatus(""); setMode("dashboard"); }} />
      </PortalAccessLayout>
      {visibleTeam.length > 0 && <section className="patient-clinic-team" aria-labelledby="clinic-team-heading">
        <h2 id="clinic-team-heading">Profissionais que cuidam de cada paciente</h2>
        <ul className={visibleTeam.length === 1 ? "clinic-team-single" : undefined}>{visibleTeam.map(member => {
          const flipped = Boolean(flippedCards[member.name]);
          return <li key={member.name}>
            <button type="button" className={`clinic-team-flip${flipped ? " is-flipped" : ""}`}
              aria-label={`${flipped ? "Ver foto" : "Ver perfil"} de ${member.name}`}
              aria-pressed={flipped}
              onClick={() => setFlippedCards(current => ({ ...current, [member.name]: !flipped }))}>
              <span className="clinic-team-flip-inner">
                <span className="clinic-team-front" aria-hidden={flipped}>
                  {member.portrait > 0 && <span className={`clinic-team-portrait clinic-team-portrait-${member.portrait}`} />}
                  <strong>{member.name}</strong>
                  <small>Ver perfil</small>
                </span>
                <span className="clinic-team-back" aria-hidden={!flipped}>
                  <strong>{member.name}</strong>
                  {member.role && <small>{member.role}</small>}
                  {member.details.map(detail => <span key={detail}>{detail}</span>)}
                  <small>Voltar à foto</small>
                </span>
              </span>
            </button>
          </li>;
        })}</ul>
      </section>}
    </div>
    {mode !== "booking" && <PortalAccessLayout portal="patient" variant={mode}
      eyebrow="PORTAL DO PACIENTE"
      title="Sua próxima consulta começa aqui."
      description="Entre ou faça seu cadastro para confirmar o agendamento e verificar o direito ao retorno."
      storyFooter={<div className="portal-feature-list"><span>✓ Dados protegidos</span><span>✓ Agenda em tempo real</span><span>✓ Retorno verificado automaticamente</span></div>}>
      {mode !== "dashboard" && <button type="button" className="back-button" onClick={() => { setError(""); setMode("booking"); }}>Voltar ao agendamento</button>}
      {mode === "login" && <form className="auth-form portal-login" onSubmit={login}>
        <span className="auth-lock" aria-hidden="true">✓</span>
        <small>ACESSO DO PACIENTE</small><h2>Entre para agendar</h2><p>Use o CPF cadastrado e sua senha pessoal.</p>
        <label>CPF<input value={cpf} onChange={event => setCpf(formatCpf(event.target.value))} inputMode="numeric" autoComplete="username" placeholder="000.000.000-00" required /></label>
        <label>Senha<span className="password-field"><input type={showPassword ? "text" : "password"} value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required /><button type="button" onClick={() => setShowPassword(value => !value)}>{showPassword ? "Ocultar" : "Mostrar"}</button></span></label>
        {error && <div className="booking-error" role="alert">{error}</div>}
        <button className="auth-submit" disabled={busy}>{busy ? "Aguarde…" : "Entrar no portal"}</button>
        <button className="portal-first-access" type="button" onClick={() => { setMode("register"); setError(""); }}>Primeiro acesso ou primeira consulta? <b>Cadastre-se</b></button>
      </form>}
      {mode === "register" && <form className="portal-card portal-register" onSubmit={register}>
        <div className="portal-card-head"><div><small>PRIMEIRO ACESSO</small><h2>Crie seu cadastro</h2><p>Se você já é paciente, informe os mesmos dados registrados na clínica.</p></div><button type="button" onClick={() => { setMode("login"); setError(""); }}>×</button></div>
        <fieldset><legend>Dados pessoais</legend><div className="portal-form-grid"><label>Nome completo *<input value={registration.name} onChange={event => setRegistration({...registration, name:event.target.value})} autoComplete="name" required /></label><label>CPF *<input value={registration.cpf} onChange={event => setRegistration({...registration, cpf:formatCpf(event.target.value)})} inputMode="numeric" required /></label><label>Data de nascimento *<input type="date" value={registration.birthDate} onChange={event => setRegistration({...registration, birthDate:event.target.value})} required /></label><label>Gênero<select value={registration.gender} onChange={event => setRegistration({...registration, gender:event.target.value})}><option value="">Prefiro não informar</option><option>Feminino</option><option>Masculino</option><option>Outro</option></select></label><label>Como conheceu a clínica? *<select value={registration.acquisitionSource} onChange={event => setRegistration({...registration, acquisitionSource:event.target.value})} required><option value="">Selecione uma opção</option>{acquisitionSources.map(source => <option key={source} value={source}>{source}</option>)}</select><small className="booking-field-help">Esta informação ajuda a Vivaclin a avaliar seus canais de divulgação.</small></label></div></fieldset>
        <fieldset><legend>Contato e endereço</legend><div className="portal-form-grid"><label>Telefone/WhatsApp *<input value={registration.phone} onChange={event => setRegistration({...registration, phone:event.target.value})} inputMode="tel" autoComplete="tel" required /></label><label>E-mail *<input type="email" value={registration.email} onChange={event => setRegistration({...registration, email:event.target.value})} autoComplete="email" required /></label><label>CEP<input value={registration.zipCode} onChange={event => setRegistration({...registration, zipCode:event.target.value})} inputMode="numeric" /></label><label>Rua<input value={registration.street} onChange={event => setRegistration({...registration, street:event.target.value})} /></label><label>Número<input value={registration.number} onChange={event => setRegistration({...registration, number:event.target.value})} /></label><label>Complemento<input value={registration.complement} onChange={event => setRegistration({...registration, complement:event.target.value})} /></label><label>Bairro<input value={registration.neighborhood} onChange={event => setRegistration({...registration, neighborhood:event.target.value})} /></label><label>Cidade<input value={registration.city} onChange={event => setRegistration({...registration, city:event.target.value})} /></label><label>UF<input maxLength={2} value={registration.state} onChange={event => setRegistration({...registration, state:event.target.value.toUpperCase()})} /></label></div></fieldset>
        <fieldset><legend>Cadastre sua senha</legend><div className="portal-form-grid"><label>Nova senha *<input type="password" value={registration.password} onChange={event => setRegistration({...registration, password:event.target.value})} autoComplete="new-password" required /></label><label>Confirmar senha *<input type="password" value={registration.confirmation} onChange={event => setRegistration({...registration, confirmation:event.target.value})} autoComplete="new-password" required /></label></div><small className="booking-field-help">Use ao menos 8 caracteres, com letra maiúscula, minúscula, número e símbolo.</small></fieldset>
        <label className="booking-honeypot" aria-hidden="true">Não preencher<input tabIndex={-1} value={registration.website} onChange={event => setRegistration({...registration, website:event.target.value})} /></label>
        {error && <div className="booking-error" role="alert">{error}</div>}
        <div className="portal-register-actions"><button type="button" onClick={() => setMode("login")}>Voltar</button><button className="auth-submit" disabled={busy}>{busy ? "Salvando…" : "Salvar e acessar"}</button></div>
      </form>}
      {mode === "dashboard" && summary && <section className="portal-card portal-dashboard">
        <header><div><small>ÁREA DO PACIENTE</small><h2>Olá, {summary.profile.name.split(" ")[0]}!</h2><p>CPF final {summary.profile.cpf.slice(-4)}</p></div><button type="button" onClick={logout}>Sair</button></header>
        <form onSubmit={saveContact} className="portal-form-grid">
          <label>Telefone ou WhatsApp<input name="phone" defaultValue={summary.profile.phone} inputMode="tel" autoComplete="tel" maxLength={25} required /></label>
          <button type="submit" disabled={savingContact}>{savingContact ? "Salvando…" : "Atualizar telefone"}</button>
          {contactStatus && <p role="status">{contactStatus}</p>}
        </form>
        <PatientAppointments appointments={summary.appointments || []} noticeHours={summary.portalAppointmentNoticeHours ?? defaultClinicDetails.portalAppointmentNoticeHours} refresh={refreshAppointments} />
        <ConsultationNotice noticeHours={summary.portalAppointmentNoticeHours} collapsible />
        <article className="portal-last-visit"><small>ÚLTIMA CONSULTA</small>{summary.lastConsultation ? <><h3>{summary.lastConsultation.consultationType || "Consulta"} • {formatDate(summary.lastConsultation.date)}</h3><p>{summary.lastConsultation.detail}</p><span>{summary.lastConsultation.time ? `${summary.lastConsultation.time} • ` : ""}{summary.lastConsultation.status} • {summary.lastConsultation.plan || "Particular"}</span></> : <><h3>Nenhuma consulta anterior</h3><p>Seu cadastro está pronto para o primeiro agendamento.</p></>}</article>
        {summary.eligibleReturn ? <div className="portal-return-status eligible"><b>✓ Retorno disponível</b><span>Com {summary.eligibleReturn.professional}, em {summary.eligibleReturn.specialty}, {summary.eligibleReturn.doctorAuthorized ? "com autorização da clínica para datas após o prazo" : `até ${formatDate(summary.eligibleReturn.until)}`}.</span></div> : <div className="portal-return-status"><b>Nova consulta</b><span>{summary.returnForfeited ? "O direito ao retorno gratuito desta consulta foi perdido por falta ou cancelamento fora do prazo. O portal abrirá uma nova consulta." : "Não há retorno disponível no prazo. O portal abrirá um novo agendamento."}</span></div>}
        <button className="portal-book-button" type="button" onClick={() => setMode("booking")}>Escolher consulta ou retorno →</button>
      </section>}
    </PortalAccessLayout>}
    <footer id="contato-da-clinica" className="patient-clinic-contact" aria-label="Contato e endereço da clínica">
      <a className="patient-clinic-whatsapp" href={clinicWhatsAppUrl} target="_blank" rel="noopener" aria-label="WhatsApp da clínica, (31) 92009-0831">
        <span className="patient-clinic-whatsapp-icon">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4.6 17.2 3.4 21l4-1.1a8.8 8.8 0 1 0-2.8-2.7Z"/>
            <path d="M9.3 7.7 8 8.3c-.8 2.4 2.9 6.7 5.4 7.2l1.8-.5.7-1.5-2.6-1.4-1 1c-1.3-.6-2.3-1.7-2.9-3l.9-.8Z" fill="currentColor" stroke="none"/>
          </svg>
        </span>
        <span>
          <strong>Para mais informações<br />e agendamento de consultas</strong>
          <b>(31) 92009-0831</b>
        </span>
      </a>
      <a className="patient-clinic-directions" href={clinicMapsUrl} target="_blank" rel="noopener" aria-label="Como chegar à clínica pelo Google Maps">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <path fillRule="evenodd" d="M12 1a8 8 0 0 0-8 8c0 5.5 8 14 8 14s8-8.5 8-14a8 8 0 0 0-8-8Zm0 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/>
        </svg>
        <address>Rua Sete de Setembro, nº 863<br />Nacional – Contagem/MG<br />CEP 32185-060</address>
      </a>
    </footer>
  </>;
}
