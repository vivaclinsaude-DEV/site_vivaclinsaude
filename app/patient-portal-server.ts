import { returnConsultationKey, returnOrigin, returnWasForfeited } from "./return-benefit";
import { publicReturnReference } from "./public-booking";
import { returnWindow } from "./return-window";
import { readPortalAppointmentNoticeHours } from "./clinic-details";
import { listPatientAppointments, patientOwnsAppointment, readPatientAppointmentState } from "./patient-appointment-management";
import { savePatientSnapshot } from "./clinic-state-persistence";
import { normalizeLookupValue } from "./appointment-normalization";
import { patientPortalDatabase, readPublicBookingSnapshot } from "./auth-server";

const PORTAL_COOKIE = "vivaclin_patient_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;
const PBKDF2_ITERATIONS = 100_000;

export type PatientPortalProfile = {
  id: number;
  cpf: string;
  name: string;
  birthDate: string;
  email: string;
  phone: string;
};

type PortalAccountRow = {
  id: number;
  cpf: string;
  patient_name: string;
  birth_date: string;
  email: string;
  phone: string;
  password_hash: string;
  password_salt: string;
  active: number | boolean;
};

type PatientRecord = {
  name?: string;
  cpf?: string;
  birthDate?: string;
  email?: string;
  phone?: string;
  [key: string]: unknown;
};

export type PatientPortalRegistration = {
  name: string;
  cpf: string;
  birthDate: string;
  gender: string;
  phone: string;
  email: string;
  zipCode: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  acquisitionSource: string;
  password: string;
};

const onlyDigits = (value: unknown) => String(value ?? "").replace(/\D/g, "");
export const normalizePatientCpf = (value: unknown) => onlyDigits(value).slice(0, 11);

export function patientCpfIsValid(value: unknown) {
  const cpf = normalizePatientCpf(value);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const digit = (length: number) => {
    const total = cpf.slice(0, length).split("").reduce((sum, item, index) => sum + Number(item) * (length + 1 - index), 0);
    const remainder = (total * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10]);
}

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

function base64ToBytes(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

async function passwordHash(password: string, salt: string) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const derived = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: base64ToBytes(salt), iterations: PBKDF2_ITERATIONS }, material, 256);
  return bytesToHex(new Uint8Array(derived));
}

async function tokenHash(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return bytesToHex(new Uint8Array(digest));
}

function safeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}

function cookieValue(request: Request, name: string) {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) {
      try { return decodeURIComponent(value.join("=")); } catch { return null; }
    }
  }
  return null;
}

function sessionCookie(request: Request, value: string, maxAge: number) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${PORTAL_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Strict; Priority=High; Max-Age=${maxAge}${secure}`;
}

const publicProfile = (row: PortalAccountRow): PatientPortalProfile => ({
  id: Number(row.id), cpf: row.cpf, name: row.patient_name, birthDate: row.birth_date, email: row.email, phone: row.phone,
});

async function createPortalSession(request: Request, account: PortalAccountRow) {
  const rawToken = `${crypto.randomUUID()}${crypto.randomUUID()}`;
  const id = await tokenHash(rawToken);
  const now = Math.floor(Date.now() / 1000);
  const db = await patientPortalDatabase();
  await db.batch([
    db.prepare("DELETE FROM patient_portal_sessions WHERE expires_at <= ?").bind(now),
    db.prepare("INSERT INTO patient_portal_sessions (id, account_id, expires_at, created_at) VALUES (?, ?, ?, ?)").bind(id, account.id, now + SESSION_SECONDS, now),
  ]);
  return { profile: publicProfile(account), cookie: sessionCookie(request, rawToken, SESSION_SECONDS) };
}

export async function loginPatientPortal(request: Request, cpfValue: unknown, passwordValue: unknown) {
  const cpf = normalizePatientCpf(cpfValue);
  const password = String(passwordValue ?? "");
  if (!patientCpfIsValid(cpf) || !password || password.length > 128) return null;
  const db = await patientPortalDatabase();
  const account = await db.prepare(
    `SELECT id, cpf, patient_name, birth_date, email, phone, password_hash, password_salt, active
       FROM patient_portal_accounts WHERE cpf = ?`,
  ).bind(cpf).first<PortalAccountRow>();
  if (!account || !account.active) return null;
  const candidate = await passwordHash(password, account.password_salt);
  if (!safeEqual(candidate, account.password_hash)) return null;
  return createPortalSession(request, account);
}

export async function readPatientPortalSession(request: Request) {
  const token = cookieValue(request, PORTAL_COOKIE);
  if (!token) return null;
  const db = await patientPortalDatabase();
  const row = await db.prepare(
    `SELECT a.id, a.cpf, a.patient_name, a.birth_date, a.email, a.phone,
            a.password_hash, a.password_salt, a.active
       FROM patient_portal_sessions s
       JOIN patient_portal_accounts a ON a.id = s.account_id
      WHERE s.id = ? AND s.expires_at > ? AND a.active = 1`,
  ).bind(await tokenHash(token), Math.floor(Date.now() / 1000)).first<PortalAccountRow>();
  return row ? publicProfile(row) : null;
}

export async function logoutPatientPortal(request: Request) {
  const token = cookieValue(request, PORTAL_COOKIE);
  if (token) {
    const db = await patientPortalDatabase();
    await db.prepare("DELETE FROM patient_portal_sessions WHERE id = ?").bind(await tokenHash(token)).run();
  }
  return sessionCookie(request, "", 0);
}

export async function updatePatientPortalPhone(profile: PatientPortalProfile, phone: string) {
  const db = await patientPortalDatabase();
  return db.prepare(
    "UPDATE patient_portal_accounts SET phone = ?, updated_at = ? WHERE id = ? AND active = 1 RETURNING phone",
  ).bind(phone, new Date().toISOString(), profile.id).first<{ phone: string }>();
}

const contactMatches = (stored: PatientRecord, email: string, phone: string) => {
  const storedEmail = String(stored.email || "").trim().toLocaleLowerCase("pt-BR");
  const storedPhone = onlyDigits(stored.phone);
  return Boolean((storedEmail && storedEmail === email) || (storedPhone && storedPhone === onlyDigits(phone)));
};

export async function registerPatientPortal(request: Request, registration: PatientPortalRegistration) {
  const cpf = normalizePatientCpf(registration.cpf);
  const name = registration.name.trim().replace(/\s+/g, " ");
  const email = registration.email.trim().toLocaleLowerCase("pt-BR");
  const phone = registration.phone.trim();
  const snapshot = await readPublicBookingSnapshot();
  const state = snapshot.state as Record<string, unknown>;
  const configItems = state.configItems && typeof state.configItems === "object" && !Array.isArray(state.configItems)
    ? state.configItems as Record<string, Array<{ name?: string; active?: boolean }>>
    : {};
  const acquisitionSources = (configItems["Como conheceu a clínica?"] || [])
    .filter(item => item.active !== false && item.name)
    .map(item => String(item.name).trim());
  const acquisitionSource = acquisitionSources.find(source => normalizeLookupValue(source) === normalizeLookupValue(registration.acquisitionSource));
  if (!acquisitionSource) throw new Error("INVALID_ACQUISITION_SOURCE");
  const patients = Array.isArray(state.patients) ? state.patients as PatientRecord[] : [];
  const existingPatient = patients.find(patient => normalizePatientCpf(patient.cpf) === cpf);
  if (existingPatient) {
    const storedBirthDate = String(existingPatient.birthDate || "");
    const nameMatches = normalizeLookupValue(existingPatient.name || "") === normalizeLookupValue(name);
    const birthMatches = !storedBirthDate || storedBirthDate === registration.birthDate;
    if (!nameMatches || !birthMatches || !contactMatches(existingPatient, email, phone)) throw new Error("PATIENT_CONFIRMATION_FAILED");
  }

  const db = await patientPortalDatabase();
  const accountExists = await db.prepare("SELECT id FROM patient_portal_accounts WHERE cpf = ?").bind(cpf).first<{ id: number }>();
  if (accountExists) throw new Error("ACCOUNT_EXISTS");
  const nextPatient: PatientRecord = {
    ...(existingPatient || {}), name, cpf, birthDate: registration.birthDate, phone, email,
    gender: registration.gender, zipCode: registration.zipCode, street: registration.street,
    number: registration.number, complement: registration.complement, neighborhood: registration.neighborhood,
    city: registration.city, state: registration.state || "MG", googleAdOrigin: existingPatient?.googleAdOrigin || "Não",
    acquisitionSource,
    guardianName: existingPatient?.guardianName || "Não informado", guardianRelationship: existingPatient?.guardianRelationship || "",
    guardianPhone: existingPatient?.guardianPhone || "", guardianCpf: existingPatient?.guardianCpf || "",
  };
  const nextPatients = existingPatient
    ? patients.map(patient => normalizePatientCpf(patient.cpf) === cpf ? nextPatient : patient)
    : [...patients, nextPatient];
  const nextState = {
    ...state,
    patients: nextPatients,
    administrativeAudits: {
      ...((state.administrativeAudits && typeof state.administrativeAudits === "object" && !Array.isArray(state.administrativeAudits)) ? state.administrativeAudits as Record<string, unknown[]> : {}),
      "Pacientes": [{ title: existingPatient ? "Portal ativado pelo paciente" : "Paciente cadastrado pelo portal", detail: `${name} • CPF final ${cpf.slice(-4)}`, user: "Portal do Paciente", when: new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) }, ...((((state.administrativeAudits as Record<string, unknown[]> | undefined)?.Pacientes) || []))],
    },
  };
  await savePatientSnapshot(db, JSON.stringify(nextState), snapshot.version, null);
  const salt = bytesToBase64(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await passwordHash(registration.password, salt);
  const now = new Date().toISOString();
  await db.prepare(
    `INSERT INTO patient_portal_accounts
      (cpf, patient_name, birth_date, email, phone, password_hash, password_salt, active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  ).bind(cpf, name, registration.birthDate, email, phone, hash, salt, now, now).run();
  const createdAccount = await db.prepare("SELECT id FROM patient_portal_accounts WHERE cpf = ?").bind(cpf).first<{ id: number }>();
  const accountId = Number(createdAccount?.id || 0);
  if (!accountId) throw new Error("ACCOUNT_NOT_CREATED");

  const account: PortalAccountRow = { id: accountId, cpf, patient_name: name, birth_date: registration.birthDate, email, phone, password_hash: hash, password_salt: salt, active: 1 };
  return createPortalSession(request, account);
}

function todayInSaoPaulo() {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export async function patientPortalSummary(profile: PatientPortalProfile) {
  const { state } = await readPatientAppointmentState();
  const patientAppointments = (state.appointments || []).filter(item => patientOwnsAppointment(state, item, profile));
  const ordered = [...patientAppointments].sort((left, right) => `${right.date || ""}T${right.time || ""}`.localeCompare(`${left.date || ""}T${left.time || ""}`));
  const today = todayInSaoPaulo();
  const lastConsultation = ordered.find(item => normalizeLookupValue(item.status || "") === "finalizada" && String(item.date || "") <= today) || null;
  const completed = lastConsultation && normalizeLookupValue(lastConsultation.consultationType || "consulta") !== "retorno" ? lastConsultation : null;
  const eligibleReturns = ordered.flatMap(visit => {
    if (!visit.date || visit.date > today || !visit.detail || normalizeLookupValue(visit.status) !== "finalizada" ||
        normalizeLookupValue(visit.consultationType) === "retorno") return [];
    const doctorAuthorized = Boolean(state.doctorReturnAuthorizations?.[returnConsultationKey(visit)]);
    if (visit !== completed && !doctorAuthorized) return [];
    const { firstDate, lastDate: until } = returnWindow(visit.date);
    if (until < today && !doctorAuthorized) return [];
    const [specialty = "", professional = ""] = visit.detail.split("•").map(value => value.trim());
    const reference = publicReturnReference({ ...state, appointments: patientAppointments }, profile.name,
      specialty, professional, today < firstDate ? firstDate : today, () => true);
    return reference === visit ? [{ specialty, professional, until, doctorAuthorized }] : [];
  });
  const eligibleReturn = eligibleReturns[0] || null;
  const returnForfeited = Boolean(completed && patientAppointments.some(item => returnWasForfeited(item) &&
    returnOrigin(patientAppointments, item, (left, right) => normalizeLookupValue(left.detail) === normalizeLookupValue(right.detail)) === completed));
  const previousVisit = lastConsultation
    ? { date: lastConsultation.date, time: lastConsultation.time, detail: lastConsultation.detail,
        status: lastConsultation.status, consultationType: lastConsultation.consultationType,
        plan: typeof lastConsultation.plan === "string" ? lastConsultation.plan : undefined }
    : null;
  return { profile, lastConsultation: previousVisit, eligibleReturn, eligibleReturns, returnForfeited, appointments: listPatientAppointments(state, profile), portalAppointmentNoticeHours: readPortalAppointmentNoticeHours(state.clinicDetails), nextBookingType: eligibleReturn ? "Retorno" : "Consulta" };
}
