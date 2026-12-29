import { planUsesMonthlyBilling, type HealthPlanSetting } from "./care-workflow";
import { buildDailyInvoiceReport, type DailyInvoiceIssuer } from "./daily-invoice-report";
import { clinicVersionToken } from "./clinic-live-sync";
import { readPatientRegistrationNumbers } from "./patient-registration";
import {
  applyInvoiceConsultationPayments, buildPlanInvoiceDraft, invoiceAppointments, invoiceIncludesConsultation,
  invoiceKey, invoiceReferences, invoiceRequests, previousInvoiceMonth, settlePlanInvoice, storedPlanInvoices,
  type InvoiceAppointment, type PlanInvoice,
} from "./plan-invoice";
import { consultationFieldsChanged } from "./consultation-write-diff";
import { isFinanceDate, maxFinanceMovements, partnerFinanceDefaults, realizedCashMovements, type CashMovement, type CashMovementAction, type PartnerFinanceInputs, type PartnerFinanceRecord } from "./partner-finance";
import { annulledAppointmentStatus, isAppointmentAnnulled } from "./appointment-normalization";
import { canApprovePortalReturn, canRequestPortalReturn, portalReturnApprovalTitle, type PortalReturnRequest } from "./portal-return-approval";
import { isInReturnWindow, returnWindow } from "./return-window";
import { roleCanScheduleAppointments } from "./role-access";
import { birthdayPeriod, marketingBirthdays } from "./marketing-birthdays";
import { canExportMarketingPatients, marketingExportFilters, marketingPatientWorkbook } from "./marketing-patient-export";
import { aestheticServiceKey, aestheticServicePrice, aestheticServices, isAestheticSpecialty } from "./aesthetic-services";
import { professionalNameMatches } from "./professional-access";
import { isPatientCancellation, isReturnVisit, returnCancellationIsLate, returnConsultationKey, returnBenefitTaken, returnOrigin, sameScheduledReturnCare, lateReturnAudit, lateReturnAuditTitle } from "./return-benefit";
import { calculateBookingDiscount, datedPrivateConsultationPrice, consultationPriceQuote, sameAppointmentPriceBasis, isPricingDate, patientEligibleForBookingDiscount, pricingDateInSaoPaulo, type BookingDiscount, type RecordedBookingDiscount } from "./consultation-price-validity";
import { clinicDetailsError, isPortalAppointmentNoticeHours, isPortalBookingWindowDays, readPortalBookingWindowDays, normalizeClinicDetails, readPortalAppointmentNoticeHours } from "./clinic-details";
import { patientDirectoryKey } from "./patient-search";
import { clinicalRelinkVersion, findClinicalReferences, linkClinicalSource, listClinicalRelink, readFullClinicalSource } from "./clinical-relink";
import { applyFinalizedReturnCorrections, correctionReferenceKey, eligibleFinalizedReturnOrigins, returnCorrectionTitle, storedFinalizedReturnCorrections, type ReturnCorrectionAppointment } from "./finalized-return-correction";
import { applyDoctorCorrections, doctorCorrectionAudit, doctorCorrectionTitle, responsibleDoctor, type DoctorCorrection } from "./appointment-doctor-correction";
import { professionalHasRegisteredCrm, professionalMayAttend } from "./professional-access";
import { buildBackupRestorePlan, type RestorePeriod } from "./backup-restore-plan";
import { mayEditMedicalEvolution, mayFinalizeHistoricalConsultation } from "./medical-record-rules";
import { medicalRecordHasContent, normalizeMedicalRecordValue } from "./medical-record-rich-text";
import { isAdministrativeRole, type ApplicationRole } from "./user-role";
import {
  createSupabaseDatabase,
  type DatabaseLike,
} from "./supabase-database";
import {
  appointmentStatusTone,
  canCancelAppointment,
  appointmentBlocksSchedule,
  isAppointmentCanceled,
  isAppointmentCareLocked,
  normalizeAppointmentWorkflowStatus,
  normalizeLookupValue,
} from "./appointment-normalization";
import { normalizeAuthUsername, passwordCandidates } from "./auth-credentials";
import {
  mergeAppointmentsWithPersistedState,
  mergePatientsWithPersistedState,
  mergeProfessionalSpecialties,
  mergeProfessionalsWithPersistedState,
} from "./clinic-state-merge";
import {
  clinicStateConfirmsClinicalWrite,
  mergeClinicStatePayload,
  nextClinicStateTimestamp,
  savePatientSnapshot,
} from "./clinic-state-persistence";
import { externalConsultationDoctor, externalDoctorMatches, isExternalBookingProfessional, isExternalConsultationId, isExternalConsultation, isFacilConsultaPlan, isExternalConsultationPlan, parseExternalPayment, structuredConsultationPlan, type ExternalConsultation, type ExternalReceipt } from "./external-consultations";
import { accountPayment, availableCardRates, currentCardRates, emptyReceiptsLedger, isCardMethod, isReceiptCents, isReceiptDate, parseCardRate, rateKey, receiptAccountingCsv, receiptAmounts, receiptHistory, receiptMethods, receiptText, type ReceiptAccount, type ReceiptEntry, type ReceiptsLedger } from "./receipts-ledger";
import { validWeeklyAvailability } from "./weekly-availability";
import { clinicStateWriteIsAuthorized } from "./clinic-state-access";
import {
  activeProfessionalForUser,
  clinicalRecordWriteIsAuthorized,
  restrictClinicalRecordState,
} from "./clinical-record-access";
import { legacyMedicalRecordStorageKey, medicalRecordStorageKey, readMedicalRecordEntry, migrateMedicalRecordEntriesToStableKeys, writeMedicalRecordEntry } from "./medical-record-storage";
import { normalizeInventoryClinicFunction } from "./inventory-state";
import {
  type PersistablePatient,
  upsertPatientByName,
} from "./patient-persistence";
import { agendaSlotAvailable, bookingPatientConflict, publicAvailableTimes, patientPortalAvailableTimes, publicBookingModalities, publicBookingInsurancePlans, publicBookingPatient, publicBookingPrice, publicReturnReference, doctorReturnAuthorizationTitle, type PublicBookingAppointment, type PublicBookingState } from "./public-booking";
import { assignPatientRegistrationNumbers } from "./patient-registration";
import { buildMarketingStatistics } from "./marketing-statistics";

const AUTH_COOKIE = "vivaclin_session";
const SESSION_SECONDS = 60 * 60 * 12;
const PREVIEW_SESSION_SECONDS = 60 * 60;
// Cloudflare Workers currently rejects PBKDF2 requests above 100,000
// iterations. Keep the deployed runtime at the supported maximum so login,
// password changes and password resets use the same portable hash format.
const PBKDF2_ITERATIONS = 100_000;

type VivaclinRuntime = typeof globalThis & {
  __VIVACLIN_ENV__?: {
    DB?: DatabaseLike;
    RESEND_API_KEY?: string;
    EMAIL_FROM?: string;
  };
  __VIVACLIN_SUPABASE_DB__?: DatabaseLike;
  __VIVACLIN_AUTH_READY__?: Promise<void>;
  __VIVACLIN_PRIVACY_READY__?: Promise<void>;
  process?: {
    env?: Record<string, string | undefined>;
  };
};

export type AuthenticatedUser = {
  id: number;
  username: string;
  name: string;
  role: ApplicationRole;
  mustChangePassword: boolean;
};

type AuthUserRow = {
  id: number;
  username: string;
  display_name: string;
  role: AuthenticatedUser["role"];
  active: number | boolean;
  password_hash: string;
  password_salt: string;
  must_change_password: number | boolean;
};

const DATABASE_BACKUP_TABLES = [
  "auth_users",
  "auth_sessions",
  "password_recovery_codes",
  "first_access_codes",
  "clinic_state",
  "privacy_requests",
  "configuracoes",
  "pacientes",
  "especialidades",
  "profissionais",
  "profissional_especialidades",
  "convenios",
  "formas_pagamento",
  "consultas",
  "bloqueios_agenda",
  "pagamentos",
  "prontuarios",
  "evolucoes_prontuario",
  "faturas",
  "itens_fatura",
  "usuario_profissional",
  "auditoria",
  "pendencias_migracao",
] as const;

export type PrivacyRequestRecord = {
  id: string;
  protocol: string;
  requestType: string;
  fullName: string;
  email: string;
  phone: string;
  message: string;
  status: "Recebida" | "Em análise" | "Concluída" | "Arquivada";
  createdAt: string;
  updatedAt: string;
  resolvedBy: number | null;
};

function serverEnvironment(name: string) {
  return (globalThis as VivaclinRuntime).process?.env?.[name];
}

function firstServerEnvironment(...names: string[]) {
  for (const name of names) {
    const value = serverEnvironment(name)?.trim();
    if (value) return value;
  }
  return undefined;
}

function database() {
  const runtime = globalThis as VivaclinRuntime;
  const databaseBinding = runtime.__VIVACLIN_ENV__?.DB;
  if (serverEnvironment("VIVACLIN_HOMOLOGACAO_LOCAL") === "1" && databaseBinding) {
    throw new Error("HOMOLOGACAO_LOCAL_D1_NOT_ALLOWED");
  }
  if (databaseBinding) return databaseBinding;

  if (!runtime.__VIVACLIN_SUPABASE_DB__) {
    const projectUrl = firstServerEnvironment(
      "SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_URL",
    );
    const serverKey = firstServerEnvironment(
      "SUPABASE_SERVICE_ROLE_KEY",
      "SUPABASE_SECRET_KEY",
      "SUPABASE_SERVICE_ROLE",
    );
    if (!projectUrl || !serverKey) {
      throw new Error("SUPABASE_CONFIG_MISSING");
    }
    runtime.__VIVACLIN_SUPABASE_DB__ = createSupabaseDatabase(
      projectUrl,
      serverKey,
    );
  }
  return runtime.__VIVACLIN_SUPABASE_DB__;
}

export async function patientPortalDatabase() {
  await ensureAuthDatabase();
  return database();
}

async function ensureAuthDatabase() {
  const runtime = globalThis as VivaclinRuntime;
  if (!runtime.__VIVACLIN_AUTH_READY__) {
    runtime.__VIVACLIN_AUTH_READY__ = (async () => {
      const db = database();
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS auth_users (
             id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
             username TEXT NOT NULL,
             display_name TEXT NOT NULL,
             role TEXT NOT NULL,
             active INTEGER DEFAULT 1 NOT NULL,
             password_hash TEXT NOT NULL,
             password_salt TEXT NOT NULL,
             must_change_password INTEGER DEFAULT 1 NOT NULL,
             created_at TEXT NOT NULL,
             updated_at TEXT NOT NULL
           )`,
        )
        .run();
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS password_recovery_codes (
             id TEXT PRIMARY KEY NOT NULL,
             user_id INTEGER NOT NULL,
             code_hash TEXT NOT NULL,
             expires_at INTEGER NOT NULL,
             attempts INTEGER DEFAULT 0 NOT NULL,
             used_at INTEGER,
             created_at INTEGER NOT NULL,
             FOREIGN KEY (user_id) REFERENCES auth_users(id) ON DELETE CASCADE
           )`,
        )
        .run();
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS first_access_codes (
             id TEXT PRIMARY KEY NOT NULL,
             user_id INTEGER NOT NULL,
             code_hash TEXT NOT NULL,
             expires_at INTEGER NOT NULL,
             attempts INTEGER DEFAULT 0 NOT NULL,
             used_at INTEGER,
             created_at INTEGER NOT NULL,
             FOREIGN KEY (user_id) REFERENCES auth_users(id) ON DELETE CASCADE
           )`,
        )
        .run();
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS clinic_state (
             state_key TEXT PRIMARY KEY NOT NULL,
             payload TEXT NOT NULL,
             updated_at TEXT NOT NULL,
             updated_by INTEGER,
             FOREIGN KEY (updated_by) REFERENCES auth_users(id)
           )`,
        )
        .run();
      await db
        .prepare(
          "CREATE UNIQUE INDEX IF NOT EXISTS auth_users_username_unique ON auth_users (username)",
        )
        .run();
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS auth_sessions (
             id TEXT PRIMARY KEY NOT NULL,
             user_id INTEGER NOT NULL,
             expires_at INTEGER NOT NULL,
             created_at INTEGER NOT NULL,
             FOREIGN KEY (user_id) REFERENCES auth_users(id) ON DELETE CASCADE
           )`,
        )
        .run();
    })().catch(error => {
      runtime.__VIVACLIN_AUTH_READY__ = undefined;
      throw error;
    });
  }
  await runtime.__VIVACLIN_AUTH_READY__;
}

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach(byte => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function base64ToBytes(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

async function passwordHash(password: string, salt: string, iterations = PBKDF2_ITERATIONS) {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: base64ToBytes(salt),
      iterations,
    },
    material,
    256,
  );
  return bytesToHex(new Uint8Array(derived));
}

async function tokenHash(token: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return bytesToHex(new Uint8Array(digest));
}

function safeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

function cookieValue(request: Request, name: string) {
  const cookies = request.headers.get("cookie") ?? "";
  for (const part of cookies.split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) {
      try { return decodeURIComponent(value.join("=")); } catch { return null; }
    }
  }
  return null;
}

function sessionCookie(request: Request, value: string, maxAge: number) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${AUTH_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Strict; Priority=High; Max-Age=${maxAge}${secure}`;
}

function publicUser(row: Pick<AuthUserRow, "id" | "username" | "display_name" | "role" | "must_change_password">): AuthenticatedUser {
  return {
    id: row.id,
    username: row.username,
    name: row.display_name,
    role: row.role,
    mustChangePassword: Boolean(row.must_change_password),
  };
}

export async function sendSystemEmail(to: string, subject: string, html: string) {
  if (serverEnvironment("VIVACLIN_HOMOLOGACAO_LOCAL") === "1") {
    throw new Error("EMAIL_NOT_CONFIGURED"); // Homologação local: envio externo bloqueado.
  }
  const runtime = (globalThis as VivaclinRuntime).__VIVACLIN_ENV__;
  const apiKey = runtime?.RESEND_API_KEY ?? serverEnvironment("RESEND_API_KEY");
  const emailFrom = runtime?.EMAIL_FROM ?? serverEnvironment("EMAIL_FROM");
  if (!apiKey || !emailFrom) {
    throw new Error("EMAIL_NOT_CONFIGURED");
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: emailFrom,
      to: [to],
      subject,
      html,
    }),
  });
  if (!response.ok) {
    console.error("Falha do provedor de e-mail.", {
      status: response.status,
      requestId: response.headers.get("x-request-id"),
    });
    throw new Error(response.status === 403 ? "EMAIL_SENDER_NOT_VERIFIED" : "EMAIL_SEND_FAILED");
  }
}

async function userByUsername(username: string) {
  const normalized = normalizeAuthUsername(username);
  return database()
    .prepare(
      `SELECT id, username, display_name, role, active, password_hash,
              password_salt, must_change_password
         FROM auth_users
        WHERE username = ?`,
    )
    .bind(normalized)
    .first<AuthUserRow>();
}

async function createSessionForUser(request: Request, user: AuthUserRow, sessionSeconds = SESSION_SECONDS) {
  const rawToken = `${crypto.randomUUID()}${crypto.randomUUID()}`;
  const sessionId = await tokenHash(rawToken);
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + sessionSeconds;
  const db = database();

  await db.batch([
    db.prepare("DELETE FROM auth_sessions WHERE expires_at <= ?").bind(now),
    db
      .prepare(
        "INSERT INTO auth_sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
      )
      .bind(sessionId, user.id, expiresAt, now),
  ]);

  return {
    user: publicUser(user),
    cookie: sessionCookie(request, rawToken, sessionSeconds),
  };
}

export async function createSession(request: Request, username: string, password: string) {
  await ensureAuthDatabase();
  const user = await userByUsername(username);
  if (!user || !user.active) return null;

  let authenticated = false;
  for (const candidatePassword of passwordCandidates(password, Boolean(user.must_change_password))) {
    const candidate = await passwordHash(candidatePassword, user.password_salt);
    if (safeEqual(candidate, user.password_hash)) {
      authenticated = true;
      break;
    }
  }
  if (!authenticated) return null;
  return createSessionForUser(request, user);
}

export function localPreviewAvailable(request: Request) {
  const hostname = new URL(request.url).hostname;
  return process.env.NODE_ENV === "development" && process.env.VIVACLIN_HOMOLOGACAO_LOCAL === "1" &&
    (hostname === "127.0.0.1" || hostname === "localhost") &&
    firstServerEnvironment("SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL") === "http://127.0.0.1:24170" &&
    !(globalThis as VivaclinRuntime).__VIVACLIN_ENV__?.DB;
}

export async function createPreviewSession(request: Request, requestedRole: "Administrador" | "AdministradorMedico" | "Profissional" | "Marketing") {
  if (!localPreviewAvailable(request)) return null;
  await ensureAuthDatabase();
  const accountRole = requestedRole === "AdministradorMedico" ? "Administrador" : requestedRole;
  const profile = requestedRole === "AdministradorMedico"
    ? { email: "medico.administrador.preview@vivaclinsaude.com.br", name: "Dra. Danielle Costa" }
    : requestedRole === "Administrador"
    ? { email: "administrador.preview@vivaclinsaude.com.br", name: "Administrador da Prévia" }
    : requestedRole === "Profissional"
      ? { email: "medico.preview@vivaclinsaude.com.br", name: "Dra. Danielle Costa" }
      : { email: "marketing.preview@vivaclinsaude.com.br", name: "Marketing da Prévia" };
  let account = await userByUsername(profile.email);
  const now = new Date().toISOString();
  if (!account) {
    const salt = bytesToBase64(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await passwordHash(generateProvisionalPassword(), salt);
    await database().prepare(
      `INSERT INTO auth_users
        (username, display_name, role, active, password_hash, password_salt,
         must_change_password, created_at, updated_at)
       VALUES (?, ?, ?, 1, ?, ?, 1, ?, ?)`,
    ).bind(profile.email, profile.name, accountRole, hash, salt, now, now).run();
    account = await userByUsername(profile.email);
  }
  if (!account) throw new Error("PREVIEW_ACCOUNT_NOT_CREATED");
  await database().prepare(
    "UPDATE auth_users SET role = ?, active = ?, updated_at = ? WHERE id = ?",
  ).bind(accountRole, 1, now, account.id).run();
  await database().prepare(
    "UPDATE auth_users SET password_hash = ?, password_salt = ?, must_change_password = ? , updated_at = ? WHERE id = ?",
  ).bind(account.password_hash, account.password_salt, 0, now, account.id).run();
  const updated = await userByUsername(profile.email);
  return updated ? createSessionForUser(request, updated, PREVIEW_SESSION_SECONDS) : null;
}

export async function authenticatedUser(request: Request) {
  const token = cookieValue(request, AUTH_COOKIE);
  if (!token) return null;
  await ensureAuthDatabase();

  const sessionId = await tokenHash(token);
  const now = Math.floor(Date.now() / 1000);
  const row = await database()
    .prepare(
      `SELECT u.id, u.username, u.display_name, u.role, u.active,
              u.must_change_password
         FROM auth_sessions s
         JOIN auth_users u ON u.id = s.user_id
        WHERE s.id = ? AND s.expires_at > ? AND u.active = 1`,
    )
    .bind(sessionId, now)
    .first<AuthUserRow>();

  return row ? publicUser(row) : null;
}

async function applicationUser(request: Request) {
  const user = await authenticatedUser(request);
  return user && !user.mustChangePassword ? user : null;
}

async function ensurePrivacyDatabase() {
  const runtime = globalThis as VivaclinRuntime;
  if (!runtime.__VIVACLIN_PRIVACY_READY__) {
    runtime.__VIVACLIN_PRIVACY_READY__ = (async () => {
      const db = database();
      await db.prepare(
        `CREATE TABLE IF NOT EXISTS privacy_requests (
           id TEXT PRIMARY KEY NOT NULL,
           protocol TEXT NOT NULL,
           request_type TEXT NOT NULL,
           full_name TEXT NOT NULL,
           email TEXT NOT NULL,
           phone TEXT DEFAULT '' NOT NULL,
           message TEXT NOT NULL,
           status TEXT DEFAULT 'Recebida' NOT NULL,
           created_at TEXT NOT NULL,
           updated_at TEXT NOT NULL,
           resolved_by INTEGER,
           FOREIGN KEY (resolved_by) REFERENCES auth_users(id)
         )`,
      ).run();
      await db.prepare(
        "CREATE UNIQUE INDEX IF NOT EXISTS privacy_requests_protocol_unique ON privacy_requests (protocol)",
      ).run();
      await db.prepare(
        "CREATE INDEX IF NOT EXISTS privacy_requests_status_created_idx ON privacy_requests (status, created_at)",
      ).run();
    })().catch(error => {
      runtime.__VIVACLIN_PRIVACY_READY__ = undefined;
      throw error;
    });
  }
  await runtime.__VIVACLIN_PRIVACY_READY__;
}

function privacyProtocol() {
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  const code = crypto.randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();
  return `VIV-${date}-${code}`;
}

export async function createPrivacyRequest(input: {
  requestType: string;
  fullName: string;
  email: string;
  phone?: string;
  message: string;
}) {
  await ensureAuthDatabase();
  await ensurePrivacyDatabase();
  const id = crypto.randomUUID();
  const protocol = privacyProtocol();
  const now = new Date().toISOString();
  await database().prepare(
    `INSERT INTO privacy_requests
       (id, protocol, request_type, full_name, email, phone, message, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'Recebida', ?, ?)`,
  ).bind(
    id,
    protocol,
    input.requestType,
    input.fullName,
    input.email,
    input.phone ?? "",
    input.message,
    now,
    now,
  ).run();
  return { protocol, createdAt: now };
}

export async function listPrivacyRequests(request: Request) {
  const user = await applicationUser(request);
  if (!user || !isAdministrativeRole(user.role)) return null;
  await ensurePrivacyDatabase();
  const result = await database().prepare(
    `SELECT id, protocol, request_type, full_name, email, phone, message,
            status, created_at, updated_at, resolved_by
       FROM privacy_requests
      ORDER BY created_at DESC`,
  ).all<{
    id: string; protocol: string; request_type: string; full_name: string;
    email: string; phone: string; message: string; status: PrivacyRequestRecord["status"];
    created_at: string; updated_at: string; resolved_by: number | null;
  }>();
  return result.results.map(row => ({
    id: row.id,
    protocol: row.protocol,
    requestType: row.request_type,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    message: row.message,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    resolvedBy: row.resolved_by,
  } satisfies PrivacyRequestRecord));
}

export async function updatePrivacyRequestStatus(
  request: Request,
  id: string,
  status: PrivacyRequestRecord["status"],
) {
  const user = await applicationUser(request);
  if (!user || !isAdministrativeRole(user.role)) return null;
  await ensurePrivacyDatabase();
  const now = new Date().toISOString();
  await database().prepare(
    `UPDATE privacy_requests
        SET status = ?, updated_at = ?, resolved_by = ?
      WHERE id = ?`,
  ).bind(status, now, user.id, id).run();
  return { id, status, updatedAt: now };
}

export async function createDatabaseBackup(request: Request) {
  const user = await applicationUser(request);
  if (!user || !isAdministrativeRole(user.role)) return null;

  const tables: Record<string, unknown[]> = {};
  const unavailableTables: string[] = [];
  const recordCounts: Record<string, number> = {};
  const db = database();

  for (const table of DATABASE_BACKUP_TABLES) {
    try {
      const result = await db.prepare(`SELECT * FROM ${table}`).all<Record<string, unknown>>();
      tables[table] = result.results;
      recordCounts[table] = result.results.length;
    } catch (error) {
      console.warn(`A tabela ${table} não foi incluída no backup.`, error);
      unavailableTables.push(table);
    }
  }

  if (!tables.auth_users || !tables.clinic_state) {
    throw new Error("BACKUP_CORE_TABLES_UNAVAILABLE");
  }

  return {
    format: "vivaclin-database-backup",
    formatVersion: 1,
    generatedAt: new Date().toISOString(),
    generatedBy: {
      id: user.id,
      name: user.name,
      username: user.username,
      role: user.role,
    },
    recordCounts,
    unavailableTables,
    tables,
  };
}

export async function changePassword(request: Request, nextPassword: string) {
  const user = await authenticatedUser(request);
  if (!user) return null;

  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const salt = bytesToBase64(saltBytes);
  const hash = await passwordHash(nextPassword, salt);
  const now = new Date().toISOString();

  const db = database();
  await db.batch([
    db.prepare(
      `UPDATE auth_users
          SET password_hash = ?, password_salt = ?,
              must_change_password = 0, updated_at = ?
        WHERE id = ?`,
    )
    .bind(hash, salt, now, user.id)
    ,
    db.prepare("DELETE FROM first_access_codes WHERE user_id = ?").bind(user.id),
    db.prepare("DELETE FROM auth_sessions WHERE user_id = ?").bind(user.id),
  ]);
  const updatedUser = await userByUsername(user.username);
  return updatedUser ? createSessionForUser(request, updatedUser) : null;
}

export async function destroySession(request: Request) {
  await ensureAuthDatabase();
  const token = cookieValue(request, AUTH_COOKIE);
  if (token) {
    await database()
      .prepare("DELETE FROM auth_sessions WHERE id = ?")
      .bind(await tokenHash(token))
      .run();
  }
  return sessionCookie(request, "", 0);
}

const emptyOrPreviewBookingState = () => ({});
const withPreviewBookingDefaults = (state: PublicBookingState): PublicBookingState => state;

export async function readPublicBookingSnapshot() {
  await ensureAuthDatabase();
  const row = await database()
    .prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'")
    .first<{ payload: string; updated_at: string }>();
  const version = row?.updated_at ?? null;
  try {
    const parsed = row?.payload ? JSON.parse(row.payload) as unknown : null;
    const state = parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? withPreviewBookingDefaults(parsed as PublicBookingState) : emptyOrPreviewBookingState();
    return { state, version };
  } catch {
    return { state: emptyOrPreviewBookingState(), version };
  }
}

export async function readPublicBookingState(): Promise<PublicBookingState> {
  return withLocalStructuredBookingPlans((await readPublicBookingSnapshot()).state);
}

async function withLocalStructuredBookingPlans<T extends PublicBookingState>(state: T): Promise<T> {
  if (serverEnvironment("VIVACLIN_HOMOLOGACAO_LOCAL") !== "1" ||
      (state as Record<string, unknown>).syntheticOrigin !== "HML-960-SINTETICO-v1" ||
      Object.hasOwn(state.configItems ?? {}, "Convênios")) return state;
  const { results } = await database().prepare("SELECT nome, ativo FROM convenios")
    .all<{ nome: string; ativo: boolean }>();
  const plans = results.filter(row => row.ativo).map(row => ({ name: row.nome, active: true }));
  return { ...state, configItems: { ...state.configItems, "Convênios": plans } };
}

type PublicBookingInput = {
  name: string;
  phone: string;
  email: string;
  cpf?: string;
  modality: string;
  specialty: string;
  professional: string;
  date: string;
  time: string;
  attendanceType: "Particular" | "Convênio";
  plan: string;
  consultationType: "Consulta" | "Retorno";
  protocol: string;
};

export async function writePublicBookingAppointment(input: PublicBookingInput) {
  await ensureAuthDatabase();
  const db = database();
  const portalAppointments = await import("./patient-appointment-management");
  const portalSnapshot = portalAppointments && await portalAppointments.readPatientAppointmentState();
  const snapshot = portalSnapshot || await readPublicBookingSnapshot();
  const original = snapshot.state as Record<string, unknown> & PublicBookingState;
  const state = await withLocalStructuredBookingPlans(original);
  const persisted = portalSnapshot ? portalSnapshot.persisted : original;
  if (!publicBookingModalities(state).includes(input.modality)) throw new Error("INVALID_BOOKING_MODALITY");
  if (input.attendanceType === "Convênio" && !publicBookingInsurancePlans(state).includes(input.plan)) {
    throw new Error("INVALID_PUBLIC_BOOKING_PLAN");
  }
  const identity = { name: input.name, cpf: input.cpf || "", email: input.email };
  const owns = portalAppointments && portalSnapshot
    ? (appointment: PublicBookingAppointment) => portalAppointments.patientOwnsAppointment(portalSnapshot.state, appointment, identity)
    : undefined;
  const returnReference = input.consultationType === "Retorno"
    ? publicReturnReference(state, input.name, input.specialty, input.professional, input.date, owns) : undefined;
  if (input.consultationType === "Retorno" && !returnReference) {
    throw new Error("RETURN_UNAVAILABLE");
  }
  if (!patientPortalAvailableTimes(state, input.specialty, input.professional, input.date, input.consultationType, Date.now(), input.modality).includes(input.time)) {
    throw new Error("SLOT_UNAVAILABLE");
  }
  const appointments = persisted.appointments || [];
  const doctorAuthorizedReturn = Boolean(returnReference && input.date > returnWindow(returnReference.date).lastDate);
  const patients = Array.isArray(state.patients) ? state.patients : [];
  const previousPatient = publicBookingPatient(patients, input.name, input.cpf);
  const markedAt = new Date();
  const price = publicBookingPrice(state, input.specialty, input.plan, input.consultationType, input.date, input.professional,
    previousPatient ? previousPatient.createdAt : markedAt.toISOString(), pricingDateInSaoPaulo(markedAt));
  const initials = input.name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toLocaleUpperCase("pt-BR");
  const appointment = {
    date: input.date,
    time: input.time,
    initials,
    patient: input.name,
    detail: `${input.specialty} • ${input.professional}`,
    attendanceType: input.attendanceType,
    plan: input.plan,
    consultationType: input.consultationType,
    modality: input.modality,
    price: price.amount,
    paymentMethod: "Não informada",
    paid: false,
    status: "Agendada",
    tone: "gray",
    publicBooking: true,
    ...(doctorAuthorizedReturn ? { doctorAuthorizedReturn: true } : {}),
    ...(returnReference ? { returnReferenceKey: returnConsultationKey(returnReference) } : {}),
    patientCpf: input.cpf,
    publicBookingPhone: input.phone,
    publicBookingEmail: input.email,
    publicBookingProtocol: input.protocol,
    publicBookingCreatedAt: markedAt.toISOString(),
  };
  if (bookingPatientConflict(state, { ...appointment, patientId: previousPatient?.id }, state.appointments || [], owns)) throw new Error("PATIENT_BOOKING_CONFLICT");
  const bookedPatient = previousPatient
    ? { ...previousPatient, name: input.name, phone: previousPatient.phone || input.phone, email: previousPatient.email || input.email, cpf: input.cpf || previousPatient.cpf }
    : {
      name: input.name,
      createdAt: markedAt.toISOString(),
      phone: input.phone,
      email: input.email,
      cpf: input.cpf || "Não informado",
      googleAdOrigin: "Não",
      acquisitionSource: "Agendamento pelo site",
      zipCode: "",
      street: "",
      number: "",
      complement: "",
      neighborhood: "",
      city: "",
      state: "MG",
      guardianName: "Não informado",
      guardianRelationship: "",
      guardianPhone: "",
      guardianCpf: "",
    };
  const previousIdentity = previousPatient ? {
    name: String(previousPatient.name),
    id: typeof previousPatient.id === "string" ? previousPatient.id : undefined,
    cpf: typeof previousPatient.cpf === "string" ? previousPatient.cpf : undefined,
  } : undefined;
  const [registeredPatient] = await assignPatientRegistrationNumbers(db, [{
    ...bookedPatient,
    id: previousIdentity?.id || crypto.randomUUID(),
    cpf: String(bookedPatient.cpf || ""),
  }], previousIdentity);
  const nextPatients = previousPatient
    ? patients.map(patient => patient === previousPatient ? registeredPatient : patient)
    : [...patients, registeredPatient];
  const nextState = {
    ...persisted,
    appointments: [...appointments, { ...appointment, patientId: registeredPatient.id }]
      .sort((left, right) => left.date.localeCompare(right.date) || left.time.localeCompare(right.time)),
    patients: nextPatients,
    administrativeAudits: {
      ...((state.administrativeAudits && typeof state.administrativeAudits === "object" && !Array.isArray(state.administrativeAudits)) ? state.administrativeAudits as Record<string, unknown[]> : {}),
      "Consultas e agenda": [{
        title: "Agendamento realizado pelo site",
        detail: `${input.name} • ${input.consultationType} • ${input.specialty} • ${input.professional} • ${input.date} às ${input.time} • ${input.attendanceType}${input.attendanceType === "Convênio" ? `: ${input.plan}` : ""} • Protocolo ${input.protocol}`,
        user: "Portal público",
        when: new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }),
      }, ...(((state.administrativeAudits as Record<string, unknown[]> | undefined)?.["Consultas e agenda"]) || [])],
    },
  };
  const serialized = JSON.stringify(nextState);
  if (serialized.length > clinicSnapshotCharacterLimit()) throw new Error("STATE_TOO_LARGE");
  await savePatientSnapshot(db, serialized, snapshot.version, null);
  return { doctorAuthorizedReturn, price };
}

async function loadRegisteredPatients(db: DatabaseLike, savedPayload: Record<string, unknown>, hasStructuredPatients: boolean, strict = false) {
  const result = hasStructuredPatients
    ? await db.prepare(
      `SELECT id, nome, cpf, rg, passaporte, nacionalidade, telefone, email, data_nascimento, cep,
              logradouro, numero, complemento, bairro, municipio, uf,
              responsavel_nome, responsavel_parentesco, created_at
         FROM pacientes
        WHERE ativo = 1
        ORDER BY nome`,
    )
    .all<Record<string, string | null>>().catch(error => {
      if (strict && !(error instanceof Error && error.message === "SUPABASE_SCHEMA_MISSING")) throw error;
      if (!(error instanceof Error && error.message === "SUPABASE_SCHEMA_MISSING")) console.error("Não foi possível carregar a tabela estruturada de pacientes.", error);
      return { results: [] };
    })
    : { results: [] as Array<Record<string, string | null>> };
  type PatientStateRecord = { name: string; cpf?: string; [key: string]: unknown };
  const persistedPatients = Array.isArray(savedPayload.patients)
    ? savedPayload.patients.filter((patient): patient is PatientStateRecord => Boolean(patient && typeof patient === "object" && "name" in patient && typeof patient.name === "string"))
    : [];
  const structuredPatients = result.results.map(patient => ({
      id: patient.id == null ? undefined : `db:${patient.id}`,
      name: patient.nome ?? "",
      phone: patient.telefone ?? "",
      cpf: patient.cpf ?? "Não informado",
      rg: patient.rg ?? "",
      passport: patient.passaporte ?? "",
      nationality: patient.nacionalidade ?? "Brasileira",
      email: patient.email ?? "",
      birthDate: patient.data_nascimento ?? "",
      createdAt: patient.created_at ?? undefined,
      googleAdOrigin: "Não",
      zipCode: patient.cep ?? "",
      street: patient.logradouro ?? "",
      number: patient.numero ?? "",
      complement: patient.complemento ?? "",
      neighborhood: patient.bairro ?? "",
      city: patient.municipio ?? "",
      state: patient.uf ?? "MG",
      guardianName: patient.responsavel_nome ?? "Não informado",
      guardianRelationship: patient.responsavel_parentesco ?? "",
      guardianPhone: "",
      guardianCpf: "",
    }));
  return mergePatientsWithPersistedState(structuredPatients, persistedPatients);
}

export async function marketingBirthdayOperation(request: Request, start: string, end: string, mark?: { id: string; date: string }) {
  const user = await applicationUser(request);
  if (!user) return { status: 401, error: "Sessão não autenticada." };
  if (user.role !== "Marketing" && !isAdministrativeRole(user.role) && user.role !== "Gerente") {
    return { status: 403, error: "Seu perfil não possui acesso aos aniversariantes." };
  }
  if (!birthdayPeriod(start, end)) return { status: 422, error: "Informe um período válido de até 366 dias." };
  const db = database();
  const snapshot = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'").first<ClinicSnapshotRow>();
  const payload = snapshot ? JSON.parse(snapshot.payload) as Record<string, unknown> : {};
  const patients = await loadRegisteredPatients(db, payload, true);
  const log = Array.isArray(payload.marketingBirthdayLog) ? payload.marketingBirthdayLog as { id: string; date: string; actorId: number; at: string }[] : [];
  const birthdays = marketingBirthdays(patients, start, end, new Set(log.map(entry => JSON.stringify([entry.id, entry.date]))));
  if (!mark) return { status: 200, birthdays };
  const birthday = birthdays.find(entry => entry.id === mark.id && entry.date === mark.date);
  if (!birthday) return { status: 404, error: "Aniversário elegível não encontrado no período." };
  if (!birthday.sent) {
    const serialized = JSON.stringify({ ...payload, marketingBirthdayLog: [...log, { ...mark, actorId: user.id, at: new Date().toISOString() }] });
    if (serialized.length > clinicSnapshotCharacterLimit()) return { status: 422, error: "O limite de registros foi atingido." };
    await savePatientSnapshot(db, serialized, snapshot?.updated_at ?? null, user.id);
  }
  return { status: 200, saved: true };
}

export async function exportMarketingPatients(request: Request) {
  const user = await applicationUser(request);
  if (!user) return { status: 401, error: "Sessão não autenticada." };
  if (!canExportMarketingPatients(user.role)) return { status: 403, error: "Exportação restrita aos perfis autorizados." };
  const filters = marketingExportFilters(new URL(request.url).searchParams);
  if (!filters) return { status: 422, error: "Confira os filtros de exportação." };
  const db = database();
  const snapshot = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'").first<ClinicSnapshotRow>();
  const payload = snapshot ? JSON.parse(snapshot.payload) as Record<string, unknown> : {};
  const patients = await loadRegisteredPatients(db, payload, true);
  const instant = new Date();
  const timestamp = instant.toISOString();
  const { bytes, count } = marketingPatientWorkbook(patients, filters, pricingDateInSaoPaulo(instant), timestamp);
  const audits = (payload.administrativeAudits || {}) as Record<string, unknown[]>;
  const category = "Exportações de Marketing";
  const serialized = JSON.stringify({ ...payload, administrativeAudits: { ...audits, [category]: [{
    title: "Exportação de pacientes", user: user.name, actorId: user.id, when: timestamp,
    detail: `${count} registro(s). Região: ${filters.region || "todas"}. Município: ${filters.city || "todos"}. Idade: ${filters.min || "livre"} a ${filters.max || "livre"}. Autorização: ${filters.authorization}.`,
    filters, count,
  }, ...(audits[category] || [])] } });
  if (serialized.length > clinicSnapshotCharacterLimit()) return { status: 422, error: "O limite de auditoria foi atingido." };
  await savePatientSnapshot(db, serialized, snapshot?.updated_at ?? null, user.id);
  return { status: 200, bytes };
}

export async function restoreClinicalBackup(
  request: Request,
  readBackup: () => Promise<{ payload: Record<string, unknown>; fingerprint: string }>,
  period: RestorePeriod,
  confirmation?: string,
) {
  const user = await applicationUser(request);
  if (!user || user.role !== "Master") return null;
  const { payload, fingerprint } = await readBackup();
  const db = database();
  const row = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'")
    .first<{ payload: string; updated_at: string }>();
  const current = row ? JSON.parse(row.payload) as Record<string, unknown> : {};
  if (!current || typeof current !== "object" || Array.isArray(current)) throw new Error("BACKUP_DATABASE_INVALID");
  const optional = (globalThis as VivaclinRuntime).__VIVACLIN_ENV__?.DB
    ? await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('pacientes', 'consultas', 'profissionais')")
      .all<{ name: string }>()
    : { results: [{ name: "pacientes" }, { name: "consultas" }] };
  const names = new Set(optional.results.map(item => item.name));
  const currentPatients = await loadRegisteredPatients(db, current, names.has("pacientes"));
  type Structured = {
    id: number; data_consulta: string; hora_consulta: string; status?: string;
    paciente_nome_snapshot?: string; especialidade_snapshot?: string; profissional_snapshot?: string;
    paciente?: { nome: string }; especialidade?: { nome: string }; profissional?: { nome: string };
  };
  const structured = names.has("consultas") ? (await db.prepare(
    "SELECT id, data_consulta, hora_consulta, status, paciente_nome_snapshot, especialidade_snapshot, profissional_snapshot FROM consultas ORDER BY data_consulta DESC, hora_consulta DESC",
  ).all<Structured>()).results.filter(item => !normalizeLookupValue(item.status).startsWith("exclu")).map(item => ({
    id: Number(item.id), date: item.data_consulta, time: item.hora_consulta,
    patient: item.paciente_nome_snapshot || item.paciente?.nome || "",
    detail: (item.especialidade_snapshot || item.especialidade?.nome || "") + " • " + (item.profissional_snapshot || item.profissional?.nome || ""),
  })) : [];
  const plan = buildBackupRestorePlan(payload, current, currentPatients, structured, period);
  const data = JSON.stringify([row?.updated_at, fingerprint, period, plan.summary, structured]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
  const token = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  if (!confirmation) return { summary: plan.summary, token, applied: false };
  if (confirmation !== token) throw new Error("BACKUP_PREVIEW_EXPIRED");
  const { appointments, notes, evolutions } = plan.summary;
  if (!appointments && !notes && !evolutions) return { summary: plan.summary, token, applied: false };
  const audits = current.administrativeAudits && typeof current.administrativeAudits === "object" && !Array.isArray(current.administrativeAudits)
    ? current.administrativeAudits as Record<string, unknown> : {};
  const restoreAudits = Array.isArray(audits["Importação de backups"]) ? audits["Importação de backups"] : [];
  const serialized = JSON.stringify({
    ...current, appointments: plan.appointments, savedMedicalNotes: plan.savedMedicalNotes, medicalEvolutions: plan.medicalEvolutions,
    administrativeAudits: { ...audits, "Importação de backups": [{
      title: "Recuperação seletiva do backup",
      detail: period.from + " a " + period.through + " • Consultas: " + appointments + " • Evoluções iniciais: " + notes + " • Complementares: " + evolutions,
      user: user.name, when: new Date().toISOString(),
    }, ...restoreAudits] },
  });
  if (serialized.length > clinicSnapshotCharacterLimit()) throw new Error("STATE_TOO_LARGE");
  await savePatientSnapshot(db, serialized, row?.updated_at ?? null, user.id);
  return { summary: plan.summary, token, applied: true };
}

type ClinicSnapshotRow = { payload: string; updated_at: string };

export async function clinicalRelink(request: Request, input: { patientId: string; legacyPatientKey?: string; sourceKey?: string; targetKey?: string; version?: string; viewFullText?: boolean; referenceQuery?: string }, loadBackup?: () => Promise<Record<string, unknown>>) {
  const user = await applicationUser(request);
  if (user?.role !== "Master") return null;
  const db = database();
  const row = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'")
    .first<{ payload: string; updated_at: string }>();
  const current = row ? JSON.parse(row.payload) as Record<string, unknown> : {};
  if (input.referenceQuery) return findClinicalReferences(loadBackup ? await loadBackup() : current, input.referenceQuery);
  const state = await readClinicState(request, undefined, row ?? null);
  if (!state?.payload) throw new Error("CLINICAL_RELINK_INVALID");
  const patients = Array.isArray(state.payload.patients) ? state.payload.patients : [];
  const matches = input.patientId
    ? patients.filter(item => item.id === input.patientId)
    : patients.filter(item => !item.id && input.legacyPatientKey && patientDirectoryKey(item) === input.legacyPatientKey);
  const patient = matches.length === 1 ? matches[0] : undefined;
  if (!patient) throw new Error("CLINICAL_RELINK_INVALID");
  const appointments = Array.isArray(state.payload.appointments) ? state.payload.appointments : [];
  const source = loadBackup ? await loadBackup() : current;
  const result = listClinicalRelink(current, source, appointments, patient, patients);
  // Unrelated clinic activity must not invalidate the patient's search results.
  const version = await clinicalRelinkVersion(input.patientId || input.legacyPatientKey || "", source, result);
  if (!input.sourceKey && !input.targetKey) return { ...result, version };
  if (input.version !== version) throw new Error("PATIENT_STATE_WRITE_CONFLICT");
  if (input.viewFullText) {
    if (!input.sourceKey || !result.clinicalEntries.some(item => item.key === input.sourceKey)) throw new Error("CLINICAL_RELINK_INVALID");
    return { fullTexts: readFullClinicalSource(source, input.sourceKey) };
  }
  const target = appointments.find(item => medicalRecordStorageKey(item) === input.targetKey);
  if (!input.sourceKey || !target || !result.clinicalEntries.some(item => item.key === input.sourceKey) ||
      !result.consultations.some(item => item.key === input.targetKey)) throw new Error("CLINICAL_RELINK_INVALID");
  const serialized = JSON.stringify(linkClinicalSource(current, source, input.sourceKey, target, user.name, new Date().toISOString()));
  if (serialized.length > clinicSnapshotCharacterLimit()) throw new Error("STATE_TOO_LARGE");
  await savePatientSnapshot(db, serialized, row?.updated_at ?? null, user.id);
  return { applied: true, appointmentKey: medicalRecordStorageKey(target) };
}

async function loadDoctorCorrections(db: DatabaseLike) {
  const row = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'appointment-doctor-corrections'")
    .first<{ payload: string; updated_at: string }>();
  return { corrections: row ? JSON.parse(row.payload) as DoctorCorrection[] : [], version: row?.updated_at ?? null };
}

export async function correctAppointmentDoctor(request: Request, input: { key: string; expectedDoctor: string; doctorId: number; reason: string }) {
  const user = await applicationUser(request);
  if (!user) return { status: 401, error: "Sessão não autenticada." };
  if (user.role !== "Master") return { status: 403, error: "Apenas o perfil Master pode corrigir o médico responsável." };
  const db = database();
  const { corrections, version } = await loadDoctorCorrections(db);
  const state = await readClinicState(request, corrections);
  const appointments = Array.isArray(state?.payload?.appointments) ? state.payload.appointments : [];
  const matches = appointments.filter(item => medicalRecordStorageKey(item) === input.key);
  if (matches.length !== 1 || normalizeAppointmentWorkflowStatus(matches[0].status) !== "Finalizada") {
    return { status: 409, error: "A consulta precisa estar finalizada e ser identificada sem ambiguidade." };
  }
  const appointment = matches[0];
  if (isExternalConsultation(appointment)) return { status: 409, error: "O vínculo da médica é fixo no controle de consultas externas." };
  const previous = responsibleDoctor(appointment);
  if (previous !== input.expectedDoctor) return { status: 409, error: "O médico responsável já mudou. Atualize a página e confira a consulta." };
  const professionals = Array.isArray(state?.payload?.professionals) ? state.payload.professionals : [];
  const doctors = professionals.filter(item => Number(item.id) === input.doctorId && item.active && item.isDoctor && typeof item.name === "string" && item.name.trim());
  if (doctors.length !== 1 || normalizeLookupValue(previous) === normalizeLookupValue(doctors[0].name)) {
    return { status: 422, error: "Escolha outro médico ativo no cadastro de profissionais." };
  }
  const when = nextClinicStateTimestamp(version);
  const correction = { key: input.key, originalDetail: appointment.detail, previous, doctor: doctors[0].name, actor: user.name, when, reason: input.reason };
  const payload = JSON.stringify([...corrections, correction]);
  if (payload.length > 2_000_000) return { status: 409, error: "O armazenamento das correções atingiu o limite." };
  const saved = version
    ? await db.prepare("UPDATE clinic_state SET payload = ?, updated_at = ?, updated_by = ? WHERE state_key = 'appointment-doctor-corrections' AND updated_at = ? RETURNING state_key")
      .bind(payload, when, user.id, version).first()
    : await db.prepare("INSERT INTO clinic_state (state_key, payload, updated_at, updated_by) VALUES ('appointment-doctor-corrections', ?, ?, ?) ON CONFLICT(state_key) DO NOTHING RETURNING state_key")
      .bind(payload, when, user.id).first();
  return saved
    ? { status: 200, doctor: correction.doctor, audit: doctorCorrectionAudit(correction) }
    : { status: 409, error: "Outro ajuste foi gravado ao mesmo tempo. Atualize a página e tente novamente." };
}

type PortalReturnState = PublicBookingState & { portalReturnRequests?: Record<string, PortalReturnRequest> };

export async function listPortalReturnRequests(request: Request) {
  const user = await applicationUser(request);
  if (!user) return { status: 401, error: "Sessão não autenticada." };
  if (!canApprovePortalReturn(user.role)) return { status: 403, error: "A lista é exclusiva de Gerente, Master e Administrador." };
  const db = database();
  const projection = serverEnvironment("VIVACLIN_PORTAL_RETURN_PROJECTION") === "1" && db.readPortalReturnProjection;
  const pending = projection
    ? await db.readPortalReturnProjection!() as Record<string, PortalReturnRequest>
    : ((await readPublicBookingSnapshot()).state as PortalReturnState).portalReturnRequests || {};
  return { status: 200, requests: Object.values(pending).sort((a, b) => a.requestedAt.localeCompare(b.requestedAt)) };
}

export async function managePortalReturn(request: Request, key: string, reason?: string) {
  const user = await applicationUser(request);
  if (!user) return { status: 401, error: "Sessão não autenticada." };
  const approving = reason === undefined;
  if (approving && !canApprovePortalReturn(user.role)) {
    return { status: 403, error: "Somente Gerente, Master ou Administrador pode autorizar o retorno." };
  }
  if (!approving && !canRequestPortalReturn(user.role)) {
    return { status: 403, error: "Somente a Recepção pode solicitar a autorização." };
  }
  const snapshot = await readPublicBookingSnapshot();
  const state = snapshot.state as PortalReturnState;
  const clinic = await readClinicState(request);
  if (!clinic?.payload || clinic.updatedAt !== snapshot.version) return { status: 409, error: "A agenda foi atualizada. Tente novamente." };
  const appointments = Array.isArray(clinic.payload.appointments) ? clinic.payload.appointments as PublicBookingAppointment[] : [];
  const selected = appointments.filter(item => returnConsultationKey(item) === key);
  const pending = { ...state.portalReturnRequests };
  const rescheduleKey = approving ? pending[key]?.rescheduleKey : selected.length === 1 && isReturnVisit(selected[0]) ? key : undefined;
  const reschedules = rescheduleKey ? appointments.filter(item => returnConsultationKey(item) === rescheduleKey) : [];
  const reschedule = reschedules.length === 1 ? reschedules[0] : undefined;
  if (rescheduleKey && (!reschedule || !isReturnVisit(reschedule) ||
      !["Agendada", "Aguardando Chegar", "Aguardando Atendimento"].includes(normalizeAppointmentWorkflowStatus(reschedule.status)))) {
    return { status: 409, error: "O retorno selecionado já foi alterado ou não está disponível para remarcação." };
  }
  const origin = !approving && reschedule
    ? returnOrigin(appointments, reschedule, sameScheduledReturnCare) : selected.length === 1 ? selected[0] : undefined;
  if (!origin || normalizeAppointmentWorkflowStatus(origin.status) !== "Finalizada" ||
      isReturnVisit(origin) || (reschedule && returnOrigin(appointments, reschedule, sameScheduledReturnCare) !== origin) ||
      returnBenefitTaken(appointments, origin, sameScheduledReturnCare, item => item === reschedule)) {
    return { status: 409, error: "A consulta de origem precisa estar finalizada e ter um retorno disponível." };
  }
  const originKey = returnConsultationKey(origin);
  const authorizations = state.doctorReturnAuthorizations || {};
  if (authorizations[originKey]) return { status: 200, authorized: true };

  const existing = pending[originKey];
  const matchesOrigin = existing?.date === origin.date && existing.time === origin.time &&
    existing.patient === origin.patient && existing.detail === origin.detail &&
    existing.rescheduleKey === rescheduleKey && existing.rescheduleDate === reschedule?.date && existing.rescheduleTime === reschedule?.time;
  const when = new Date().toISOString();
  if (approving) {
    if (!existing || !matchesOrigin) return { status: 409, error: "A solicitação não está disponível para esta consulta. Confira os dados e registre uma nova solicitação." };
    delete pending[originKey];
  } else {
    if (existing && matchesOrigin) return { status: 200, pending: true };
    pending[originKey] = { key: originKey, patient: origin.patient, detail: origin.detail, date: origin.date,
      time: origin.time, reason, requestedAt: when, requestedBy: user.name,
      ...(reschedule ? { rescheduleKey, rescheduleDate: reschedule.date, rescheduleTime: reschedule.time } : {}) };
  }
  const audit = approving && existing ? {
    title: portalReturnApprovalTitle, user: user.name, doctor: responsibleDoctor(origin), when, reason: existing.reason,
    detail: `${origin.patient} • ${origin.detail} • Consulta de origem em ${origin.date} às ${origin.time} ${existing.rescheduleDate ? `• Retorno a remarcar em ${existing.rescheduleDate} às ${existing.rescheduleTime}` : ""} • Solicitado por ${existing.requestedBy} em ${existing.requestedAt} • Justificativa: ${existing.reason} • Autorizado por ${user.name} (${user.role})`,
  } : undefined;
  const serialized = JSON.stringify({
    ...state, portalReturnRequests: pending,
    doctorReturnAuthorizations: audit ? { ...authorizations, [originKey]: audit } : authorizations,
  });
  if (serialized.length > clinicSnapshotCharacterLimit()) return { status: 409, error: "O armazenamento atingiu o limite." };
  try {
    await savePatientSnapshot(database(), serialized, snapshot.version, user.id);
  } catch (error) {
    if (!(error instanceof Error) || error.message !== "PATIENT_STATE_WRITE_CONFLICT") throw error;
    return { status: 409, error: "A agenda foi atualizada. Tente novamente." };
  }
  return { status: 200, authorized: approving, pending: !approving, audit };
}

export async function correctFinalizedReturn(request: Request, input: { key: string; originKey: string; reason: string; confirmPaidAdjustment: boolean }) {
  const user = await applicationUser(request);
  if (!user) return { status: 401, error: "Sessão não autenticada." };
  if (user.role !== "Master") return { status: 403, error: "Apenas o Master pode corrigir consultas finalizadas." };
  const db = database();
  const row = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'")
    .first<{ payload: string; updated_at: string }>();
  const snapshot = row ? JSON.parse(row.payload) as Record<string, unknown> : {};
  const state = await readClinicState(request);
  if ((state?.updatedAt ?? null) !== (row?.updated_at ?? null)) return { status: 409, error: "Os dados mudaram. Atualize a página e confira a consulta." };
  const appointments = (Array.isArray(state?.payload?.appointments) ? state.payload.appointments : []) as ReturnCorrectionAppointment[];
  const matches = appointments.filter(item => medicalRecordStorageKey(item) === input.key);
  const target = matches[0];
  if (target && invoiceIncludesConsultation(snapshot, input.key, target)) {
    return { status: 409, error: "A consulta integra uma fatura emitida. É necessária a conciliação antes do ajuste." };
  }
  const recordedAsPaid = target?.paid === true || (Array.isArray(snapshot.appointments) && snapshot.appointments.some(item =>
    item && typeof item.detail === "string" && medicalRecordStorageKey(item) === input.key && item.paid === true));
  const origins = target ? eligibleFinalizedReturnOrigins(appointments, target, Array.isArray(state?.payload?.patients) ? state.payload.patients : []).filter(item => medicalRecordStorageKey(item) === input.originKey) : [];
  if (matches.length !== 1 || origins.length !== 1) {
    return { status: 409, error: "A consulta precisa ser particular e finalizada, com uma consulta de origem elegível." };
  }
  if (recordedAsPaid && !input.confirmPaidAdjustment) {
    return { status: 409, error: "A consulta está marcada como paga. Confirme o ajuste para retorno sem pagamento." };
  }
  const origin = origins[0];
  const correction = {
    key: input.key, referenceKey: correctionReferenceKey(origin),
    date: target.date, time: target.time, detail: target.detail,
    audit: {
      title: returnCorrectionTitle,
      detail: `${target.patient} • ${target.date} às ${target.time} • Origem: ${origin.date} às ${origin.time} • Valor anterior: R$ ${(target.price || 0).toFixed(2)} • Situação financeira anterior: ${recordedAsPaid ? "Pago" : "Sem pagamento confirmado"} • Nova situação: Sem cobrança (R$ 0,00) • Forma de pagamento anterior: ${target.paymentMethod || "Não informada"} • Motivo: ${input.reason}`,
      user: user.name, when: new Date().toISOString(),
    },
  };
  const corrections = [...storedFinalizedReturnCorrections(snapshot), correction];
  const originals = Array.isArray(snapshot.appointments) ? snapshot.appointments as ReturnCorrectionAppointment[] : [];
  const persisted = [...originals.filter(item => medicalRecordStorageKey(item) !== input.key), target];
  const payload = JSON.stringify({ ...snapshot, appointments: applyFinalizedReturnCorrections(persisted, corrections), finalizedReturnCorrections: corrections });
  if (payload.length > clinicSnapshotCharacterLimit()) return { status: 409, error: "O armazenamento atingiu o limite." };
  try {
    await savePatientSnapshot(db, payload, row?.updated_at ?? null, user.id);
  } catch (error) {
    if (!(error instanceof Error) || error.message !== "PATIENT_STATE_WRITE_CONFLICT") throw error;
    return { status: 409, error: "Outro ajuste foi gravado ao mesmo tempo. Atualize a página e tente novamente." };
  }
  return { status: 200, correction };
}

export async function reopenMistakenAppointment(request: Request, input: { key: string; date: string; time: string; plan: string; reason: string; confirmPaidCorrection?: boolean; keepFinalized?: boolean; annul?: boolean }) {
  const user = await applicationUser(request);
  if (!user) return { status: 401, error: "Sessão não autenticada." };
  if (user.role !== "Master") return { status: 403, error: "Apenas o Master pode corrigir uma finalização indevida." };
  const db = database();
  const row = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'")
    .first<{ payload: string; updated_at: string }>();
  const stored = row ? JSON.parse(row.payload) as Record<string, unknown> : {};
  const state = await readClinicState(request, undefined, row ?? null);
  if (!state?.payload || state.updatedAt !== (row?.updated_at ?? null)) {
    return { status: 409, error: "Os dados mudaram. Atualize a página e tente novamente." };
  }
  const bookingState = state.payload as PublicBookingState;
  const appointments = (bookingState.appointments || []) as Array<ReturnCorrectionAppointment & { tone?: string }>;
  const matching = appointments.filter(item => medicalRecordStorageKey(item) === input.key);
  const original = matching[0];
  if (matching.length !== 1 || normalizeAppointmentWorkflowStatus(original.status) !== "Finalizada" || (!input.annul && normalizeLookupValue(original.consultationType) !== "consulta")) {
    return { status: 409, error: "Selecione uma consulta finalizada registrada como Consulta." };
  }
  const source = Array.isArray(stored.appointments) ? stored.appointments as typeof appointments : [];
  if (invoiceIncludesConsultation(stored, input.key, original)) {
    return { status: 409, error: "A consulta integra uma fatura emitida. É necessária a conciliação antes do ajuste." };
  }
  const previousPayment = original.paid || source.some(item => medicalRecordStorageKey(item) === input.key && item.paid);
  if (!input.keepFinalized && previousPayment && !input.confirmPaidCorrection) {
    return { status: 409, error: "A consulta está marcada como paga. Se a baixa foi lançada por engano, confirme o ajuste financeiro." };
  }
  const hasNote = medicalRecordHasContent(readMedicalRecordEntry((stored.savedMedicalNotes || {}) as Record<string, string>, original) || "");
  const hasClinicalEntries = ["medicalEvolutions", "medicalPrescriptions"].some(field =>
    (readMedicalRecordEntry((stored[field] || {}) as Record<string, unknown[]>, original) || []).length > 0);
  if (!input.annul && !input.keepFinalized && (hasNote || hasClinicalEntries)) {
    return { status: 409, error: "Esta consulta tem registros clínicos. Confira o prontuário antes de corrigir a finalização." };
  }
  const plan = input.annul ? original.plan : bookingState.configItems?.["Convênios"]?.find(item => item.active !== false && item.name === input.plan)?.name
    ?? (input.plan === "Particular" || (input.keepFinalized && input.plan === original.plan) ? input.plan : undefined);
  if (!plan) return { status: 422, error: "Escolha um convênio ativo cadastrado." };
  if (isExternalConsultation(original) ? plan !== original.plan : isExternalConsultationPlan(plan)) {
    return { status: 422, error: "O convênio fiscal deve ser definido no agendamento." };
  }
  if (input.annul && (input.date !== original.date || input.time !== original.time || input.plan !== original.plan)) {
    return { status: 409, error: "Os dados da consulta mudaram. Atualize a lista antes de anular." };
  }
  const planChanged = input.keepFinalized && plan !== original.plan;
  const resetPayment = !input.keepFinalized || planChanged;
  if (planChanged && previousPayment && !input.confirmPaidCorrection) {
    return { status: 409, error: "Confirme o ajuste da baixa anterior para aplicar o valor do novo convênio." };
  }
  const [specialty, professional] = [original.detail.split("•")[0].trim(), responsibleDoctor(original)];
  const others = appointments.filter(item => item !== original);
  const patientConflict = bookingPatientConflict(bookingState, { ...original, date: input.date, time: input.time }, others);
  if (!input.annul && !input.keepFinalized && (patientConflict || !publicAvailableTimes({ ...bookingState, appointments: others }, specialty, professional, input.date, original.consultationType || "Consulta", String(("modality" in original && original.modality) || "Presencial")).includes(input.time))) {
    return { status: 409, error: "O horário está indisponível. Confira a agenda do profissional e do paciente." };
  }
  if (input.keepFinalized && input.date > pricingDateInSaoPaulo()) {
    return { status: 422, error: "Informe a data em que o atendimento ocorreu." };
  }
  const samePrivatePlan = normalizeLookupValue(plan) === "particular" && normalizeLookupValue(original.plan) === "particular";
  const pricingPatients = (bookingState.patients || []).filter(patient => original.patientId
    ? patient.id === original.patientId : normalizeLookupValue(patient.name) === normalizeLookupValue(original.patient));
  const price = input.annul || isExternalConsultation(original) ? 0 : resetPayment && !samePrivatePlan
    ? publicBookingPrice(bookingState, specialty, plan, "Consulta", input.date, professional,
      pricingPatients.length === 1 ? pricingPatients[0].createdAt : undefined).amount : original.price;
  const next = { ...original, date: input.date, time: input.time, plan, price, ...(input.keepFinalized ? {} : { status: input.annul ? annulledAppointmentStatus : "Agendada", tone: "gray" }),
    ...(resetPayment ? { paid: false, paymentMethod: undefined, transferAmount: undefined, transferRuleLabel: undefined } : {}),
    attendanceType: plan === "Particular" ? "Particular" : "Convênio" };
  const nextKey = medicalRecordStorageKey(next);
  const previousLegacyKey = legacyMedicalRecordStorageKey(original);
  const clinicalFields = ["savedMedicalNotes", "medicalEvolutions", "medicalPrescriptions", "prescriptionSpecialties"];
  if (nextKey !== input.key && others.some(item => medicalRecordStorageKey(item) === nextKey || legacyMedicalRecordStorageKey(item) === nextKey)) {
    return { status: 409, error: "Já existe outra consulta deste paciente com essa data, horário e profissional." };
  }
  const moveClinicalKeys = input.keepFinalized && previousLegacyKey !== legacyMedicalRecordStorageKey(next);
  if (moveClinicalKeys && nextKey !== input.key && clinicalFields.some(field =>
      stored[field] && Object.hasOwn(stored[field] as object, nextKey))) {
    return { status: 409, error: "Há registros clínicos na referência de destino. Confira o prontuário antes de alterar a data ou o horário." };
  }
  const audit = {
    title: input.annul ? "Consulta finalizada anulada pelo Master" : input.keepFinalized ? "Dados da consulta finalizada corrigidos pelo Master" : "Finalização indevida corrigida pelo Master",
    detail: `${original.patient} • ${original.date} às ${original.time} (${original.plan}) → ${next.date} às ${next.time} (${plan}) • ${input.annul ? "Consulta anulada, prontuário preservado" : input.keepFinalized ? "Consulta mantida finalizada" : "Atendimento não realizado"} • Valor anterior: R$ ${(original.price || 0).toFixed(2)} • Valor corrigido: R$ ${(price ?? 0).toFixed(2)} • Situação anterior: ${previousPayment ? (resetPayment ? "Pago, baixa retirada" : "Pago, baixa preservada") : "Sem pagamento confirmado"} • Forma anterior: ${original.paymentMethod || "Não informada"} • Motivo: ${input.reason}`,
    user: user.name, when: new Date().toISOString(),
  };
  const serializeCorrection = (snapshot: Record<string, unknown>) => {
    const audits = snapshot.administrativeAudits as Record<string, unknown[]> | undefined;
    const savedAppointments = Array.isArray(snapshot.appointments) ? snapshot.appointments as typeof appointments : [];
    const migrated = { ...snapshot };
    if (moveClinicalKeys) {
      for (const field of clinicalFields) {
        const values = snapshot[field] as Record<string, unknown> | undefined;
        if (!values || !Object.hasOwn(values, previousLegacyKey) || previousLegacyKey === nextKey || Object.hasOwn(values, nextKey)) continue;
        const { [previousLegacyKey]: entry, ...untouched } = values;
        migrated[field] = { ...untouched, [nextKey]: entry };
      }
      if (snapshot.relinkedEvolutionSources && typeof snapshot.relinkedEvolutionSources === "object") {
        migrated.relinkedEvolutionSources = Object.fromEntries(Object.entries(snapshot.relinkedEvolutionSources)
          .map(([key, value]) => [key, value === input.key ? nextKey : value]));
      }
      if (Array.isArray(snapshot.medicalAudits) && previousLegacyKey !== nextKey) {
        migrated.medicalAudits = snapshot.medicalAudits.map(item => item?.consultationKey === previousLegacyKey ? { ...item, consultationKey: nextKey } : item);
      }
    }
    return JSON.stringify({ ...migrated, appointments: [...savedAppointments.filter(item => medicalRecordStorageKey(item) !== input.key), next],
      ...(input.annul ? { appointmentAnnulmentAudits: { ...snapshot.appointmentAnnulmentAudits as object, [input.key]: audit } } : {}),
      administrativeAudits: input.annul ? audits : { ...audits, "Consultas e agenda": [audit, ...(audits?.["Consultas e agenda"] || [])] } });
  };
  const payload = serializeCorrection(stored);
  if (payload.length > clinicSnapshotCharacterLimit()) return { status: 409, error: "O armazenamento atingiu o limite." };
  const structured = original.id ? await db.prepare("SELECT id, status FROM consultas WHERE id = ?").bind(original.id).first<{ id: number; status: string }>() : null;
  if ((structured && normalizeAppointmentWorkflowStatus(structured.status) !== "Finalizada") ||
      (original.id && !structured && (!input.annul || !source.some(item => medicalRecordStorageKey(item) === input.key)))) {
    return { status: 409, error: "A consulta foi alterada. Reabra a lista e confira o registro." };
  }
  try {
    if (structured) {
      const changed = !resetPayment
        ? await db.prepare("UPDATE consultas SET data_consulta = ?, hora_consulta = ?, tipo_convenio = ?, updated_at = ? WHERE id = ? AND status = ? RETURNING id")
          .bind(next.date, next.time, plan, audit.when, structured.id, structured.status).all<{ id: number }>()
        : await db.prepare("UPDATE consultas SET data_consulta = ?, hora_consulta = ?, tipo_convenio = ?, valor = ?, status = ?, forma_pagamento = ?, status_financeiro = ?, updated_at = ? WHERE id = ? AND status = ? RETURNING id")
        .bind(next.date, next.time, plan, price, input.keepFinalized ? structured.status : next.status, null, input.annul ? "Anulado" : "Pendente", audit.when, structured.id, structured.status).all<{ id: number }>();
      if (!changed.results.length) return { status: 409, error: "A consulta mudou durante a correção. Atualize a página." };
    }
    let version = row?.updated_at ?? null;
    let serialized = payload;
    for (let attempt = 0; ; attempt += 1) {
      try {
        await savePatientSnapshot(db, serialized, version, user.id);
        break;
      } catch (error) {
        if (!structured || attempt >= 3 || !(error instanceof Error) || error.message !== "PATIENT_STATE_WRITE_CONFLICT") throw error;
        const latest = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'")
          .first<{ payload: string; updated_at: string }>();
        version = latest?.updated_at ?? null;
        serialized = serializeCorrection(latest ? JSON.parse(latest.payload) as Record<string, unknown> : {});
        if (serialized.length > clinicSnapshotCharacterLimit()) throw new Error("STATE_TOO_LARGE");
      }
    }
  } catch (error) {
    if (!(error instanceof Error) || error.message !== "PATIENT_STATE_WRITE_CONFLICT") throw error;
    return { status: 409, error: "Houve outra gravação durante o ajuste. Atualize a agenda antes de tentar novamente." };
  }
  return { status: 200, appointment: next, audit };
}

function confirmedAttendanceKeys(state: Record<string, unknown>) {
  const audits = Array.isArray(state.medicalAudits) ? state.medicalAudits : [];
  return new Set(audits.filter(entry => entry?.action === "Alteração no prontuário salva na finalização do atendimento" ||
    entry?.action === "Recomposição histórica e encerramento da consulta pelo Master")
    .map(entry => entry.consultationKey));
}

const statusBeforeFinalization = (status: string) => ["Agendada", "Aguardando Chegar", "Aguardando Atendimento", "Em atendimento"]
  .includes(normalizeAppointmentWorkflowStatus(status));

export async function partnerFinanceMonth(request: Request, month: string, update?: {
  inputs?: PartnerFinanceInputs; movementAction?: CashMovementAction; revision: string | null;
}) {
  const user = await applicationUser(request);
  if (!user) return { status: 401, error: "Sessão não autenticada." };
  if (!isAdministrativeRole(user.role) && user.role !== "Gerente") {
    return { status: 403, error: "Seu perfil não possui acesso ao demonstrativo societário." };
  }
  const db = database();
  const row = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'")
    .first<ClinicSnapshotRow>();
  const payload = row ? JSON.parse(row.payload) as Record<string, unknown> : {};
  const months = (payload.partnerFinanceMonths ?? {}) as Record<string, PartnerFinanceRecord>;
  const saved = months[month] ?? null;
  if (!update) return { status: 200, record: saved, cashMovements: realizedCashMovements(months, month) };
  const conflict = { status: 409, error: "Os dados mudaram durante a edição. Recarregue a competência e confira os valores." };
  if ((saved?.revision ?? null) !== update.revision) return conflict;
  const updatedAt = new Date().toISOString();
  const nextMonths = { ...months };
  const makeRecord = (key: string, movements: CashMovement[], inputs?: PartnerFinanceInputs): PartnerFinanceRecord => ({
    ...(months[key] ?? partnerFinanceDefaults), ...(inputs ?? {}), movements,
    revision: crypto.randomUUID(), updatedAt, updatedBy: user.name,
  });
  let targetMonth = month;
  const action = update.movementAction;
  if (action) {
    const current = saved?.movements ?? [];
    if (action.action === "create") {
      // The due date, not the month currently visible on screen, selects the record.
      targetMonth = action.movement.date.slice(0, 7);
      const target = months[targetMonth]?.movements ?? [];
      if (Object.values(months).some(record => record.movements?.some(item => item.id === action.movement.id))) return conflict;
      if (target.length >= maxFinanceMovements) return { status: 422, error: "Limite de lançamentos da competência atingido." };
      nextMonths[targetMonth] = makeRecord(targetMonth, [...target, { ...action.movement, status: "pending" }]);
    } else {
      const id = action.action === "edit" ? action.movement.id : action.id;
      const existing = current.find(item => item.id === id);
      if (!existing) return conflict;
      if (existing.status === "confirmed") return { status: 409, error: "Lançamento confirmado não pode ser alterado ou removido." };
      if (action.action === "confirm") {
        if (existing.status !== "pending") return { status: 409, error: "Este lançamento já foi registrado no histórico." };
        nextMonths[month] = makeRecord(month, current.map(item => item.id === id
          ? { ...item, status: "confirmed", paidOn: action.paidOn, confirmedAt: updatedAt, confirmedBy: user.name } : item));
      } else if (action.action === "remove") {
        nextMonths[month] = makeRecord(month, current.filter(item => item.id !== id));
      } else {
        targetMonth = action.movement.date.slice(0, 7);
        const changed = { ...action.movement, ...(existing.status ? { status: existing.status } : {}) };
        if (targetMonth === month) nextMonths[month] = makeRecord(month, current.map(item => item.id === id ? changed : item));
        else {
          const target = months[targetMonth]?.movements ?? [];
          if (target.length >= maxFinanceMovements || target.some(item => item.id === id)) return conflict;
          nextMonths[month] = makeRecord(month, current.filter(item => item.id !== id));
          nextMonths[targetMonth] = makeRecord(targetMonth, [...target, changed]);
        }
      }
    }
  } else if (update.inputs) {
    // Consolidated adjustment saves cannot create, delete or confirm individual entries.
    if (update.inputs.movements !== undefined &&
        JSON.stringify(update.inputs.movements) !== JSON.stringify(saved?.movements ?? [])) {
      return { status: 422, error: "Utilize as ações específicas de lançamentos para modificar os registros." };
    }
    nextMonths[month] = makeRecord(month, saved?.movements ?? [], update.inputs);
  } else return { status: 422, error: "Operação inválida." };
  const serialized = JSON.stringify({ ...payload, partnerFinanceMonths: nextMonths });
  if (serialized.length > clinicSnapshotCharacterLimit()) {
    return { status: 413, error: "O conjunto de dados excede o limite permitido." };
  }
  try {
    await savePatientSnapshot(db, serialized, row?.updated_at ?? null, user.id);
  } catch (error) {
    if (error instanceof Error && error.message === "PATIENT_STATE_WRITE_CONFLICT") return conflict;
    throw error;
  }
  return { status: 200, record: nextMonths[targetMonth], month: targetMonth, cashMovements: realizedCashMovements(nextMonths, targetMonth) };
}

const fiscalLedgerKey = "external-consultations-ledger";

export async function attendedAgendaPatients(request: Request, professionalId?: number) {
  const user = await applicationUser(request);
  if (!user) return { status: 401, error: "Sessão não autenticada." };
  if (!isAdministrativeRole(user.role)) return { status: 403, error: "Acesso restrito a médicos administradores." };
  const state = (await readClinicState(request, undefined, undefined, true, true))?.payload;
  const professionals = (Array.isArray(state?.professionals) ? state.professionals : [])
    .filter(item => item.active && Number.isSafeInteger(item.id) && typeof item.name === "string");
  const accountEmail = normalizeLookupValue(user.username);
  const linked = professionals.filter(item => accountEmail && normalizeLookupValue(item.email) === accountEmail);
  if (linked.length !== 1 || !linked[0].isDoctor || !professionalHasRegisteredCrm(linked[0])) {
    return { status: 403, error: "Acesso restrito a médicos administradores vinculados." };
  }
  const professional = professionalId === undefined ? linked[0] : professionals.find(item => item.id === professionalId);
  if (!professional) return { status: 404, error: "Profissional ativo não encontrado." };
  type Patient = { id?: string; name: string; birthDate?: string; email?: string; phone?: string };
  const patients = (Array.isArray(state?.patients) ? state.patients : []) as Patient[];
  const byId = new Map(patients.filter(patient => patient.id).map(patient => [patient.id, patient]));
  const byName = new Map<string, Patient | null>();
  for (const patient of patients) {
    const name = normalizeLookupValue(patient.name);
    byName.set(name, byName.has(name) ? null : patient);
  }
  const lastVisit = new Map<Patient, string>();
  const uniqueProfessionalName = professionals.filter(item => professionalNameMatches(item.name, professional.name)).length === 1;
  const today = pricingDateInSaoPaulo();
  for (const visit of (Array.isArray(state?.appointments) ? state.appointments : []) as PublicBookingAppointment[]) {
    if (normalizeAppointmentWorkflowStatus(visit.status) !== "Finalizada" || !isFinanceDate(visit.date) || visit.date > today ||
        (visit.professionalId != null && !visit.responsibleDoctor ? Number(visit.professionalId) !== professional.id :
          !uniqueProfessionalName || !professionalNameMatches(responsibleDoctor(visit), professional.name))) continue;
    const patient = visit.patientId != null ? byId.get(String(visit.patientId)) : byName.get(normalizeLookupValue(visit.patient));
    if (patient && visit.date > (lastVisit.get(patient) ?? "")) lastVisit.set(patient, visit.date);
  }
  return { status: 200, professionalId: professional.id, professionals: professionals.map(({ id, name }) => ({ id, name })),
    patients: [...lastVisit].map(([patient, lastAttendedOn]) => ({
      id: patient.id, name: patient.name, birthDate: patient.birthDate, email: patient.email, phone: patient.phone, lastAttendedOn,
    })).sort((left, right) => left.name.localeCompare(right.name, "pt-BR")) };
}

const storedReceiptsLedger = (payload: Record<string, unknown>) =>
  (payload.receiptsLedger as ReceiptsLedger | undefined) ?? emptyReceiptsLedger();

function receiptAppointmentKey(appointment: PublicBookingAppointment) {
  return isExternalConsultation(appointment) && isExternalConsultationId(appointment.externalFiscalId)
    ? `external:${appointment.externalFiscalId}`
    : `clinic:${medicalRecordStorageKey(appointment as Parameters<typeof medicalRecordStorageKey>[0])}`;
}

function projectManagedPayment(appointment: PublicBookingAppointment, ledger: ReceiptsLedger) {
  const account = ledger.entries.find(entry => entry.account.key === receiptAppointmentKey(appointment))?.account;
  if (!account) return;
  const payment = accountPayment(ledger, account);
  appointment.managedReceipt = true;
  appointment.managedReceiptBalanceCents = payment.pendingCents;
  appointment.managedReceiptReceivedCents = payment.receivedCents;
  if (account.owner === "Clínica") {
    appointment.paid = payment.pendingCents === 0;
    appointment.paidOn = payment.paidOn;
    appointment.paymentMethod = "Recebimentos registrados";
  }
}

export async function receiptsOperation(request: Request, input?: Record<string, unknown>, month?: string) {
  const user = await applicationUser(request);
  if (!user) return { status: 401, error: "Sessão não autenticada." };
  const admin = isAdministrativeRole(user.role);
  const finance = admin || user.role === "Gerente";
  if (!finance && user.role !== "Profissional" && user.role !== "Usuário") return { status: 403, error: "Seu perfil não possui acesso a recebimentos." };
  const db = database();
  const snapshot = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'").first<ClinicSnapshotRow>();
  const payload = snapshot ? JSON.parse(snapshot.payload) as Record<string, unknown> : {};
  const ledger = storedReceiptsLedger(payload);
  const state = (await readClinicState(request, undefined, snapshot ?? null, true, true))?.payload;
  const professionals = Array.isArray(state?.professionals) ? state.professionals : [];
  const doctor = externalConsultationDoctor(professionals, { name: user.name, email: user.username });
  const configuredUser = (Array.isArray(payload.users) ? payload.users : [])
    .find(account => normalizeLookupValue(account?.email) === normalizeLookupValue(user.username));
  const reception = user.role === "Usuário" && roleCanScheduleAppointments({ role: user.role, active: true, clinicFunction: configuredUser?.clinicFunction });
  const canSee = (account: ReceiptAccount) => finance || (reception && account.owner === "Clínica") ||
    (user.role === "Profissional" && account.owner === "Médica" && account.doctorId === doctor?.id);
  if (!finance && !reception && !doctor) return { status: 403, error: "Recebimentos particulares são restritos à titular autorizada." };
  const visibleEntries = ledger.entries.filter(entry => canSee(entry.account));
  const visibleIds = new Set(visibleEntries.map(entry => entry.id));
  const visibleLedger = { entries: visibleEntries, events: ledger.events.filter(event => event.kind !== "rate" && visibleIds.has(event.receiptId)) };
  if (month) return finance ? { status: 200, csv: receiptAccountingCsv(visibleLedger, month) } : { status: 403, error: "Exportação contábil restrita à gestão." };

  const history = payload.externalConsultationReceipts as Record<string, unknown> | undefined;
  const historicalFiscal = await readExternalFiscalLedger(db, fiscalLedgerKey);
  const legacyFiscalIds = new Set([...Object.keys(history ?? {}), ...historicalFiscal.map(entry => entry.id)]);
  const appointments = (Array.isArray(state?.appointments) ? state.appointments : []) as PublicBookingAppointment[];
  const plans = (payload.configItems as { "Convênios"?: HealthPlanSetting[] } | undefined)?.["Convênios"] ?? [];
  const invoicedConsultations = invoiceReferences(storedPlanInvoices(payload)).consultations;
  const legacyPaid = new Map<string, { method: string; date?: string; principalCents: number }>();
  const receivable = (appointment: PublicBookingAppointment) =>
    ["Aguardando Chegar", "Aguardando Atendimento", "Em atendimento", "Finalizada"].includes(normalizeAppointmentWorkflowStatus(appointment.status)) ||
    (normalizeAppointmentWorkflowStatus(appointment.status) === "Agendada" && !isExternalConsultation(appointment));
  const accounts = appointments.flatMap(appointment => {
    const key = receiptAppointmentKey(appointment);
    const existing = visibleEntries.find(entry => entry.account.key === key)?.account;
    if (existing) return [{ ...existing, patient: appointment.patient }];
    if (!receivable(appointment)) return [];
    const professional = responsibleDoctor(appointment);
    const source: Omit<ReceiptAccount, "owner" | "ownerName" | "originalCents"> = {
      key, professional, serviceDate: appointment.date, patient: appointment.patient,
      ...(typeof appointment.aestheticService === "string" ? { service: appointment.aestheticService } : {}),
    };
    if (isExternalConsultation(appointment)) {
      if (!isExternalConsultationId(appointment.externalFiscalId) || legacyFiscalIds.has(appointment.externalFiscalId) || appointment.externalReceipt) return [];
      const owner = externalConsultationDoctor(professionals, {
        name: professional,
        email: professionals.find(item => professionalNameMatches(item.name || "", professional))?.email ?? "",
      });
      if (!owner) return [];
      const account: ReceiptAccount = { ...source, owner: "Médica", ownerName: owner.name, doctorId: owner.id, originalCents: 0 };
      return canSee(account) ? [account] : [];
    }
    const plan = String(appointment.plan ?? "");
    const originalCents = Math.round(Number(appointment.price) * 100);
    if ((!finance && !reception) || !isReceiptCents(originalCents, 1) ||
        planUsesMonthlyBilling(plans, plan) || invoicedConsultations.has(key.slice("clinic:".length))) return [];
    if (appointment.paid) legacyPaid.set(key, {
      method: typeof appointment.paymentMethod === "string" && appointment.paymentMethod ? appointment.paymentMethod : "Forma não informada",
      date: typeof appointment.paidOn === "string" ? appointment.paidOn : undefined,
      principalCents: originalCents,
    });
    return [{ ...source, owner: "Clínica" as const, ownerName: "Vivaclin Saúde", originalCents }];
  });
  const byKey = new Map(accounts.map(account => [account.key, account]));
  for (const entry of visibleEntries) if (!byKey.has(entry.account.key)) byKey.set(entry.account.key, entry.account);
  const legacyRates = (payload.configItems as Record<string, Array<Record<string, unknown>>> | undefined)?.["Taxas financeiras"];
  const defaults = (Array.isArray(legacyRates) ? legacyRates : []).flatMap(item => {
    if (!item || typeof item !== "object") return [];
    const configured = parseCardRate(item);
    if (configured) return [configured];
    const match = /^(Débito|Crédito)\s*[-–—]\s*(\d+(?:[.,]\d{1,2})?)%$/i.exec(String(item.name ?? "").trim());
    if (!match) return [];
    const feeBps = Math.round(Number(match[2].replace(",", ".")) * 100);
    const rate = parseCardRate({ acquirer: "Taxa padrão", method: `Cartão de ${match[1].toLowerCase()}`,
      installments: 1, feeBps, surchargeBps: feeBps, active: item.active !== false,
      ...(item.maxInstallments === undefined ? {} : { maxInstallments: item.maxInstallments }) });
    return rate ? [rate] : [];
  });
  const configuredRates = currentCardRates(ledger, defaults);
  const rates = availableCardRates(configuredRates);
  const canReceive = (account: ReceiptAccount) => !legacyPaid.has(account.key) &&
    (account.owner === "Médica" ? Boolean(doctor) && doctor?.id === account.doctorId : canSee(account));
  const rateVersion = (source: (typeof configuredRates)[number]) =>
    ledger.events.findLast(event => event.kind === "rate" && rateKey(event.rate) === rateKey(source))?.operationId ??
    (defaults.includes(source) ? JSON.stringify(source) : undefined);
  if (!input) return {
    status: 200,
    accounts: Array.from(byKey.values()).map(account => {
      const legacy = legacyPaid.get(account.key);
      const entries = visibleEntries.filter(entry => entry.account.key === account.key);
      return { ...account, canReceive: canReceive(account),
        payment: legacy ? { managed: false, receivedCents: legacy.principalCents, pendingCents: 0 } : accountPayment(ledger, account),
        history: legacy ? [legacy] : entries.map(entry => ({
          method: entry.method, date: entry.receivedOn, principalCents: entry.originalCents,
          reversed: Boolean(receiptHistory(ledger, entry).reversal),
        })),
      };
    }),
    ledger: reception ? emptyReceiptsLedger() : visibleLedger,
    rates: rates.map(({ rate, source }) => ({ ...rate, feeBps: reception ? 0 : rate.feeBps, version: rateVersion(source) })),
    ...(admin ? { configuredRates, rateHistory: ledger.events.filter(event => event.kind === "rate").map(({ rate, actor, at, reason }) => ({ rate, actor: actor.name, at, reason })) } : {}),
    permissions: { finance, admin, reception },
  };

  const operationId = receiptText(input.operationId, 36);
  if (!isExternalConsultationId(operationId)) return { status: 422, error: "Identificador de operação inválido." };
  const fingerprint = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(input)))).toString("hex");
  const audit = { operationId, fingerprint, actor: { id: user.id, name: user.name }, at: new Date().toISOString() };
  const previous = [...ledger.entries, ...ledger.events].find(item => item.operationId === operationId);
  if (previous) return previous.actor.id === user.id && previous.fingerprint === fingerprint
    ? { status: 200, saved: true } : { status: 409, error: "Identificador de operação em uso." };
  const today = pricingDateInSaoPaulo();
  const invalid = { status: 422, error: "Confira os dados, valores, datas e referências da operação." };
  const forbidden = { status: 403, error: "Operação restrita ao perfil autorizado." };
  if (input.action === "rate") {
    if (!admin) return forbidden;
    const rate = parseCardRate(input);
    const reason = receiptText(input.reason, 400);
    if (!rate || !reason) return invalid;
    ledger.events.push({ ...audit, kind: "rate", rate, reason });
  } else if (input.action === "receive") {
    const key = receiptText(input.key, 800);
    let account = byKey.get(key);
    if (finance && key === "external-other") {
      const ownerName = receiptText(input.ownerName);
      const professional = receiptText(input.professional);
      if (!ownerName || !professional || !isReceiptDate(input.serviceDate) || !isReceiptCents(input.originalCents, 1)) return invalid;
      account = { key: `other:${operationId}`, owner: "Externo", ownerName, professional, serviceDate: input.serviceDate, originalCents: input.originalCents };
    }
    if (account && !canReceive(account)) return forbidden;
    if (!account || !isReceiptDate(input.receivedOn) || input.receivedOn > today ||
        !Array.isArray(input.parts) || input.parts.length < 1 || input.parts.length > 12) return invalid;
    if (account.owner !== "Externo" && !appointments.some(appointment => receiptAppointmentKey(appointment) === account?.key &&
        receivable(appointment) && !planUsesMonthlyBilling(plans, appointment.plan))) return invalid;
    if (account.owner === "Médica" && (await readExternalFiscalLedger(db, `external-consultations-${account.serviceDate.slice(0, 7)}`))
      .some(entry => `external:${entry.id}` === account?.key)) {
      return { status: 409, error: "O recebimento já consta no histórico fiscal." };
    }
    if (!account.originalCents && !isReceiptCents(input.originalCents, 1)) return invalid;
    const stableAccount = { ...account, originalCents: account.originalCents || Number(input.originalCents) };
    delete stableAccount.patient;
    const pending = accountPayment(ledger, stableAccount).pendingCents;
    const entries: ReceiptEntry[] = [];
    for (const part of input.parts) {
      if (!part || !receiptMethods.some(method => method === part.method) || !isReceiptCents(part.originalCents, 1)) return invalid;
      const selectedRate = isCardMethod(part.method) ? rates.find(({ rate }) => rateKey(rate) === part.rateKey && rate.method === part.method) : undefined;
      const card = selectedRate?.rate;
      if (isCardMethod(part.method) && !card) return { status: 422, error: "Configure uma taxa ativa para este cartão em Configurações → Taxas financeiras." };
      if (selectedRate && rateVersion(selectedRate.source) !== part.rateVersion) return { status: 409, error: "A configuração do cartão mudou. Confira a taxa e o acréscimo antes de confirmar." };
      const passSurcharge = part.passSurcharge === true;
      if ((part.passSurcharge !== undefined && typeof part.passSurcharge !== "boolean") || (passSurcharge && !card)) return invalid;
      const adjustedCents = part.actualSurchargeCents;
      const reason = receiptText(part.surchargeReason, 400);
      if (adjustedCents !== undefined) {
        if (!admin) return forbidden;
        if (!card || !passSurcharge || !isReceiptCents(adjustedCents)) return invalid;
      } else if (reason) return invalid;
      const surchargeAdjustment = adjustedCents === undefined ? undefined : {
        configuredCents: receiptAmounts(part.originalCents, card, true).surchargeCents, reason: reason ?? "Motivo não informado",
      };
      entries.push({ ...audit, ...receiptAmounts(part.originalCents, card, passSurcharge, adjustedCents), card, surchargeAdjustment, method: part.method, account: stableAccount,
        id: crypto.randomUUID(), receivedOn: input.receivedOn, document: receiptText(input.document), reference: receiptText(part.reference) });
    }
    if (entries.reduce((sum, entry) => sum + entry.originalCents, 0) > pending) return { status: 409, error: "A composição excede o saldo pendente da consulta." };
    ledger.entries.push(...entries);
  } else {
    const entry = visibleEntries.find(item => item.id === input.receiptId);
    if (!entry) return { status: 404, error: "Recebimento não encontrado." };
    const reason = receiptText(input.reason, 400);
    if (!reason) return invalid;
    const recorded = receiptHistory(ledger, entry);
    if (input.action === "reverse") {
      if (!admin || input.authorized !== true) return forbidden;
      if (recorded.reversal) return { status: 409, error: "Lançamento já estornado." };
      ledger.events.push({ ...audit, kind: "reverse", receiptId: entry.id, date: today, reason });
    } else if (input.action === "reconcile") {
      if (!finance) return forbidden;
      const reference = receiptText(input.reference);
      const effectiveFee = input.effectiveFeeCents;
      if (!reference || !isReceiptCents(input.creditedCents) || !isReceiptDate(input.date) || input.date < entry.receivedOn ||
          input.date > today || typeof input.settled !== "boolean" ||
          (effectiveFee !== undefined && (!entry.card || !isReceiptCents(effectiveFee) || effectiveFee > entry.grossCents))) return invalid;
      ledger.events.push({ ...audit, kind: "reconcile", receiptId: entry.id, date: input.date, creditedCents: input.creditedCents,
        effectiveFeeCents: effectiveFee as number | undefined, settled: input.settled, reference, reason });
    } else if (input.action === "document") {
      if (!finance) return forbidden;
      ledger.events.push({ ...audit, kind: "document", receiptId: entry.id, document: receiptText(input.document), reason });
    } else return invalid;
  }
  const serialized = JSON.stringify({ ...payload, receiptsLedger: ledger });
  if (serialized.length > clinicSnapshotCharacterLimit()) throw new Error("STATE_TOO_LARGE");
  await savePatientSnapshot(db, serialized, snapshot?.updated_at ?? null, user.id);
  return { status: 200, saved: true };
}

async function readExternalFiscalLedger(db: ReturnType<typeof database>, key: string) {
  const row = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = ?")
    .bind(key).first<ClinicSnapshotRow>();
  return (row ? JSON.parse(row.payload) : []) as (ExternalConsultation & { paymentMethod?: string })[];
}

// Read-only fiscal report: no numbering, receipt creation or patient/appointment writes.
export async function dailyInvoiceReportOperation(request: Request, date: string, issuer: DailyInvoiceIssuer) {
  const user = await applicationUser(request);
  if (!user) return { status: 401, error: "Sessão não autenticada." };
  if (!isAdministrativeRole(user.role) && user.role !== "Gerente") return { status: 403, error: "Relatório restrito à gestão financeira." };
  const db = database();
  const snapshot = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'").first<ClinicSnapshotRow>();
  const raw = snapshot ? JSON.parse(snapshot.payload) as Record<string, unknown> : {};
  const state = (await readClinicState(request, undefined, snapshot ?? null, true, true, true))?.payload;
  if (!state) return { status: 503, error: "Não foi possível confirmar os dados do atendimento." };
  const ledger = issuer === "clinic" ? emptyReceiptsLedger() : storedReceiptsLedger(raw);
  const fiscal = issuer === "clinic" ? [] : [
    ...await readExternalFiscalLedger(db, `external-consultations-${date.slice(0, 7)}`),
    ...await readExternalFiscalLedger(db, fiscalLedgerKey),
    ...Object.values((raw.externalConsultationReceipts ?? {}) as Record<string, ExternalReceipt>),
  ];
  const report = buildDailyInvoiceReport(date, issuer,
    Array.isArray(state.appointments) ? state.appointments : [],
    Array.isArray(state.patients) ? state.patients : [],
    Array.isArray(state.professionals) ? state.professionals : [],
    ledger, fiscal);
  return { status: 200, report };
}

export async function externalConsultationsMonth(request: Request, month: string) {
  const user = await applicationUser(request);
  if (!user) return { status: 401, error: "Sessão não autenticada." };

  const financeAccess = isAdministrativeRole(user.role) || user.role === "Gerente";
  if (!financeAccess && user.role !== "Profissional") {
    return { status: 403, error: "Seu perfil não possui acesso ao controle fiscal." };
  }
  const db = database();
  const main = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'").first<ClinicSnapshotRow>();
  const state = financeAccess ? null : await readClinicState(request, undefined, main);
  const professionals = state?.payload?.professionals;
  const doctor = externalConsultationDoctor(Array.isArray(professionals) ? professionals : [], {
    name: user.name, email: user.username,
  });
  if (!financeAccess && !doctor) {
    return { status: 403, error: "O controle fiscal é restrito às médicas autorizadas e à gestão." };
  }

  const [legacy, ledger] = await Promise.all([
    readExternalFiscalLedger(db, `external-consultations-${month}`),
    readExternalFiscalLedger(db, fiscalLedgerKey),
  ]);
  const snapshot = main ? JSON.parse(main.payload) : {};
  const receipts = Object.values(snapshot.externalConsultationReceipts ?? {}) as ExternalReceipt[];
  const records = new Map<string, ExternalConsultation & { paymentMethod?: string }>();
  for (const receipt of [...legacy, ...ledger, ...receipts]) records.set(receipt.id, receipt);
  const managed = storedReceiptsLedger(snapshot);
  const managedAccounts = new Set<string>();
  for (const entry of managed.entries) {
    const { account } = entry;
    if (account.owner !== "Médica" || (account.doctorId !== "danielle" && account.doctorId !== "juliana") || !account.key.startsWith("external:") ||
        receiptHistory(managed, entry).reversal || (!financeAccess && account.doctorId !== doctor?.id)) continue;
    managedAccounts.add(account.key.slice("external:".length));
    records.set(entry.id, {
      id: entry.id, doctorId: account.doctorId, doctor: account.ownerName, date: account.serviceDate,
      amountCents: entry.grossCents, reference: entry.document || entry.reference || "",
      recordedAt: entry.at, paymentMethod: entry.method,
    });
  }
  const visible = Array.from(records.values()).filter(record => financeAccess || record.doctorId === doctor?.id);
  return {
    status: 200,
    records: visible.filter(record => record.date.startsWith(month)),
    registeredIds: [...new Set([...visible.map(record => record.id), ...managedAccounts])],
  };
}

async function confirmExternalConsultationPayment(request: Request, user: AuthenticatedUser, value: unknown) {
  const input = parseExternalPayment(value);
  if (!input) throw new Error("EXTERNAL_PAYMENT_INVALID");
  const db = database();
  const snapshot = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'").first<ClinicSnapshotRow>();
  if (!snapshot) throw new Error("EXTERNAL_PAYMENT_INVALID");
  const payload = JSON.parse(snapshot.payload);
  if (storedReceiptsLedger(payload).entries.some(entry => entry.account.key === `external:${input.id}`)) {
    throw new Error("EXTERNAL_PAYMENT_ALREADY_CONFIRMED");
  }
  const appointments = (Array.isArray(payload.appointments) ? payload.appointments : []) as (PublicBookingAppointment & {
    externalFiscalId?: string;
    externalReceipt?: Pick<ExternalReceipt, "amountCents" | "paymentMethod">;
  })[];
  const matches = appointments.filter(item => item.externalFiscalId === input.id && isExternalConsultation(item));
  if (matches.length !== 1) throw new Error("EXTERNAL_PAYMENT_INVALID");
  const appointment = matches[0];
  const state = await readClinicState(request, undefined, snapshot);
  const professionals = state?.payload?.professionals;
  const doctor = externalConsultationDoctor(Array.isArray(professionals) ? professionals : [], {
    name: user.name, email: user.username,
  });
  if (!doctor || !externalDoctorMatches(doctor, responsibleDoctor(appointment), Array.isArray(professionals) ? professionals : [])) throw new Error("STATE_ACCESS_DENIED");

  const receipts = (payload.externalConsultationReceipts ?? {}) as Record<string, ExternalReceipt>;
  const existing = receipts[input.id];
  if (existing) {
    if (existing.amountCents === input.amountCents && existing.paymentMethod === input.paymentMethod) return true;
    throw new Error("EXTERNAL_PAYMENT_ALREADY_CONFIRMED");
  }
  const previous = await readExternalFiscalLedger(db, fiscalLedgerKey);
  if (previous.some(record => record.id === input.id)) throw new Error("EXTERNAL_PAYMENT_ALREADY_CONFIRMED");

  const status = normalizeAppointmentWorkflowStatus(appointment.status);
  const date = pricingDateInSaoPaulo();
  const config = payload.configItems as PublicBookingState["configItems"];
  const methods = config?.["Formas de pagamento"];
  const defaultMethods = ["Pix", "Dinheiro", "Cartão de débito", "Cartão de crédito"];
  const allowed = Array.isArray(methods) ? methods.some(item => item.active !== false && item.name === input.paymentMethod)
    : defaultMethods.includes(input.paymentMethod);
  if (!allowed || normalizeLookupValue(input.paymentMethod).startsWith("fatura ") || date < appointment.date || status !== (input.checkIn ? "Aguardando Chegar" : "Finalizada")) {
    throw new Error("EXTERNAL_PAYMENT_INVALID");
  }
  const receipt: ExternalReceipt = {
    id: input.id, date, amountCents: input.amountCents, paymentMethod: input.paymentMethod,
    reference: "", doctorId: doctor.id, doctor: doctor.name, recordedAt: new Date().toISOString(),
  };
  payload.externalConsultationReceipts = { ...receipts, [receipt.id]: receipt };
  appointment.externalReceipt = { amountCents: receipt.amountCents, paymentMethod: receipt.paymentMethod };
  if (input.checkIn) Object.assign(appointment, { status: "Aguardando Atendimento", tone: "amber" });
  const serialized = JSON.stringify(payload);
  if (serialized.length > clinicSnapshotCharacterLimit()) throw new Error("STATE_TOO_LARGE");
  await savePatientSnapshot(db, serialized, snapshot.updated_at, user.id);
  return true;
}

export async function planInvoiceOperation(
  request: Request, plan: string, month: string, action?: "issue" | "pay", expected?: string,
) {
  const user = await applicationUser(request);
  if (!user) return { status: 401, error: "Sessão não autenticada." };
  if (!isAdministrativeRole(user.role) && user.role !== "Gerente") {
    return { status: 403, error: "Seu perfil não possui acesso ao faturamento." };
  }
  const db = database();
  const row = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'").first<ClinicSnapshotRow>();
  const payload = row ? JSON.parse(row.payload) as Record<string, unknown> : {};
  const invoices = storedPlanInvoices(payload);
  const key = invoiceKey(plan, month);
  const existing = invoices[key];
  const plans = (payload.configItems as Record<string, HealthPlanSetting[]> | undefined)?.["Convênios"] ?? [];
  const configured = plans.find(item => item.active !== false && normalizeLookupValue(item.name) === normalizeLookupValue(plan));
  const today = pricingDateInSaoPaulo();
  const mayIssue = configured && !isExternalConsultationPlan(configured.name) &&
    planUsesMonthlyBilling(plans, configured.name) && month === previousInvoiceMonth(today);
  if (!plan) return { status: 200, plans: [...new Set(Object.values(invoices).map(item => item.plan))] };
  if (!action && existing) return { status: 200, invoice: existing };
  if (action === "pay" && existing?.id === expected && existing?.paid) return { status: 200, invoice: existing };
  if ((!existing && !mayIssue) || (action === "pay" && (!existing || existing.id !== expected))) {
    return { status: 409, error: "Confira o convênio, a competência e a fatura selecionada." };
  }

  const state = await readClinicState(request, undefined, row ?? null, true);
  if (!state?.payload) return { status: 409, error: "A agenda está indisponível para faturamento." };
  const refs = invoiceReferences(invoices);
  const sourceAppointments = new Map(invoiceAppointments(payload).map(item => [medicalRecordStorageKey(item), item]));
  const appointments = invoiceAppointments(state.payload).map(item => {
    const stored = sourceAppointments.get(medicalRecordStorageKey(item));
    return stored?.paid || stored?.paidOn
      ? { ...item, paid: true, paidOn: stored.paidOn ?? item.paidOn }
      : item;
  });
  const requests = invoiceRequests(payload);
  const actor = { userId: user.id, userName: user.name, timestamp: new Date().toISOString() };
  let invoice: PlanInvoice;
  if (action === "pay" && existing) {
    const paid = { ...actor, date: today, amountCents: existing.totalCents };
    const { consultationReceipts, requestReceipts } = settlePlanInvoice(existing, appointments, requests, paid);
    const consultationUpdates = new Map(consultationReceipts.map(item => [medicalRecordStorageKey(item), item]));
    const requestUpdates = new Map(requestReceipts.map(item => [item.id, item]));
    payload.appointments = [
      ...invoiceAppointments(payload).map(item => {
        const payment = consultationUpdates.get(medicalRecordStorageKey(item));
        return payment ? { ...item, paid: true, paidOn: payment.paidOn, paymentMethod: payment.paymentMethod } : item;
      }),
      ...consultationReceipts.filter(item => !sourceAppointments.has(medicalRecordStorageKey(item))),
    ];
    payload.inventoryRequests = requests.map(item => requestUpdates.get(item.id) ?? item);
    invoice = { ...existing, paid };
  } else {
    const draft = buildPlanInvoiceDraft(configured?.name ?? existing!.plan, month,
      appointments.filter(item => !refs.consultations.has(medicalRecordStorageKey(item))),
      requests.filter(item => !refs.requests.has(item.id)),
      Array.isArray(state.payload.patients) ? state.payload.patients : []);
    const stamp = JSON.stringify([key, row?.updated_at ?? null, draft]);
    const token = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(stamp))),
      byte => byte.toString(16).padStart(2, "0")).join("");
    if (!action) return { status: 200, preview: { ...draft, token } };
    if (existing || token !== expected) {
      return { status: 409, error: "O fechamento mudou. Confira a composição atual antes de emitir a fatura." };
    }
    if (!draft.lines.length || !draft.totalCents || !configured) {
      return { status: 422, error: "Não há valores pendentes para emitir esta fatura." };
    }
    const id = crypto.randomUUID();
    const prefix = configured.name.replace(/[^A-Za-z0-9]/g, "").slice(0, 8).toUpperCase();
    invoice = { ...draft, id, plan: configured.name, month, issued: actor,
      number: `FAT-${prefix}-${month.replace("-", "")}-${id.slice(0, 8).toUpperCase()}` };
  }
  const serialized = JSON.stringify({ ...payload, planInvoices: { ...invoices, [key]: invoice } });
  if (serialized.length > clinicSnapshotCharacterLimit()) {
    return { status: 413, error: "O armazenamento atingiu o limite." };
  }
  await savePatientSnapshot(db, serialized, row?.updated_at ?? null, user.id);
  return { status: 200, invoice };
}

// Revision checks return no patient data when the main snapshot is unchanged.
export async function readClinicStateSync(request: Request, since?: string) {
  const user = await applicationUser(request);
  if (!user) return null;
  if (since !== undefined) {
    const row = await database().prepare("SELECT updated_at FROM clinic_state WHERE state_key = 'main'").first<{ updated_at: string }>();
    if (clinicVersionToken(row?.updated_at ?? null) === since) return { unchanged: true as const, updatedAt: row?.updated_at ?? null };
  }
  return readClinicState(request, undefined, undefined, true, true, false, true);
}

export async function readClinicState(request: Request, knownCorrections?: DoctorCorrection[], snapshot?: ClinicSnapshotRow | null, requireStructuredAppointments = false, skipPatientNumbering = false, includeInvoiceIdentity = false, readOnlySync = false): Promise<{ payload: Record<string, unknown> | null; updatedAt: string | null } | null> {
  const user = await applicationUser(request);
  if (!user) return null;
  const db = database();
  const usesD1 = Boolean((globalThis as VivaclinRuntime).__VIVACLIN_ENV__?.DB);
  const [row, optionalTableRows] = await Promise.all([
    snapshot === undefined ? db.readClinicSnapshotForProjection?.() ?? db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'")
      .first<ClinicSnapshotRow>() : snapshot,
    usesD1
      ? db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('pacientes', 'consultas', 'profissionais')")
        .all<{ name: string }>().catch(() => ({ results: [] as Array<{ name: string }> }))
      : { results: [] as Array<{ name: string }> },
  ]);
  const savedPayload = row ? JSON.parse(row.payload) as Record<string, unknown> : {};
  const receiptsLedger = storedReceiptsLedger(savedPayload);
  delete savedPayload.receiptsLedger;
  delete savedPayload.marketingBirthdayLog;
  const planInvoices = storedPlanInvoices(savedPayload);
  delete savedPayload.planInvoices;
  delete savedPayload.partnerFinanceMonths;
  const professionalPaymentAudits = Array.isArray(savedPayload.professionalPaymentAudits) ? savedPayload.professionalPaymentAudits : [];
  delete savedPayload.professionalPaymentAudits;
  if (!isAdministrativeRole(user.role) && user.role !== "Gerente") delete savedPayload.professionalPayments;
  delete savedPayload.externalConsultationReceipts;
  const optionalTables = new Set(optionalTableRows.results.map(table => table.name));
  const loadPatients = async () => {
    const patientsForRegistry = await loadRegisteredPatients(db, savedPayload, optionalTables.has("pacientes") || !usesD1, readOnlySync);
    savedPayload.patients = patientsForRegistry;
    try {
      if (readOnlySync && user.role !== "Marketing") savedPayload.patients = await readPatientRegistrationNumbers(db, patientsForRegistry);
      else if (!skipPatientNumbering && user.role !== "Marketing") savedPayload.patients = await assignPatientRegistrationNumbers(db, patientsForRegistry);
    } catch (error) {
      if (readOnlySync) throw error;
      console.error("Não foi possível carregar a numeração dos pacientes.", error);
    }
  };
  const loadAppointments = async () => {
    try {
      type RelatedName = { nome?: string | null; cpf?: string | null } | null;
      type ConsultationRow = {
        id: number;
        profissional_id: number | null;
        data_consulta: string;
        hora_consulta: string;
        status: string;
        tipo_convenio: string | null;
        forma_pagamento: string | null;
        valor: number | string | null;
        status_financeiro: string | null;
        tipo_consulta: string | null;
        modalidade: string | null;
        eh_retorno: boolean | null;
        paciente_nome_snapshot: string | null;
        cpf_snapshot?: string | null;
        especialidade_snapshot: string | null;
        profissional_snapshot: string | null;
        paciente: RelatedName;
        profissional: RelatedName;
        especialidade: RelatedName;
        convenio: RelatedName;
      };
      const result = (optionalTables.has("consultas") || !usesD1)
        ? await db.prepare(
          `SELECT id, data_consulta, hora_consulta, status, tipo_convenio,
                  forma_pagamento, valor, status_financeiro, tipo_consulta,
                  modalidade, eh_retorno, paciente_nome_snapshot,
                  especialidade_snapshot, profissional_snapshot${usesD1 ? "" : ", profissional_id"}${includeInvoiceIdentity ? ", cpf_snapshot" : ""}
             FROM consultas
            ORDER BY data_consulta DESC, hora_consulta DESC`,
        )
        .all<ConsultationRow>()
        : { results: [] as ConsultationRow[] };
      const visualStatus = (statusValue: string) => {
        const status = normalizeAppointmentWorkflowStatus(statusValue);
        return { status, tone: appointmentStatusTone(status) };
      };
      type AppointmentStateRecord = {
        id?: number;
        date: string;
        time: string;
        patient: string;
        detail: string;
        [key: string]: unknown;
      };
      const persistedAppointments = Array.isArray(savedPayload.appointments)
        ? savedPayload.appointments.filter((appointment): appointment is AppointmentStateRecord => Boolean(
          appointment && typeof appointment === "object" &&
          "date" in appointment && "time" in appointment && "patient" in appointment && "detail" in appointment
        ))
        : [];
      if (savedPayload.savedMedicalNotes && typeof savedPayload.savedMedicalNotes === "object" && !Array.isArray(savedPayload.savedMedicalNotes)) {
        savedPayload.savedMedicalNotes = migrateMedicalRecordEntriesToStableKeys(
          savedPayload.savedMedicalNotes as Record<string, string>,
          persistedAppointments,
        );
      }
      if (savedPayload.medicalEvolutions && typeof savedPayload.medicalEvolutions === "object" && !Array.isArray(savedPayload.medicalEvolutions)) {
        savedPayload.medicalEvolutions = migrateMedicalRecordEntriesToStableKeys(
          savedPayload.medicalEvolutions as Record<string, unknown[]>,
          persistedAppointments,
        );
      }
      if (savedPayload.medicalPrescriptions && typeof savedPayload.medicalPrescriptions === "object" && !Array.isArray(savedPayload.medicalPrescriptions)) {
        savedPayload.medicalPrescriptions = migrateMedicalRecordEntriesToStableKeys(
          savedPayload.medicalPrescriptions as Record<string, unknown[]>,
          persistedAppointments,
        );
      }
      const persistedPlans = new Map(persistedAppointments
        .filter(appointment => appointment.id != null)
        .map(appointment => [Number(appointment.id), appointment.plan]));
      const structuredAppointments = result.results
        .filter(consultation => !normalizeLookupValue(consultation.status || "").startsWith("exclu"))
        .map(consultation => {
        const patient = consultation.paciente_nome_snapshot || consultation.paciente?.nome || "Paciente não identificado";
        const specialty = consultation.especialidade_snapshot || consultation.especialidade?.nome || "Especialidade não informada";
        const professional = consultation.profissional_snapshot || consultation.profissional?.nome || "Profissional não informado";
        const status = visualStatus(consultation.status || "Agendada");
        const paymentStatus = normalizeLookupValue(consultation.status_financeiro);
        return {
          id: Number(consultation.id),
          ...(consultation.profissional_id != null ? { professionalId: Number(consultation.profissional_id) } : {}),
          date: consultation.data_consulta,
          time: consultation.hora_consulta.slice(0, 5),
          initials: patient.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toLocaleUpperCase("pt-BR"),
          patient,
          ...(includeInvoiceIdentity && (consultation.cpf_snapshot || consultation.paciente?.cpf) ? { patientCpf: consultation.cpf_snapshot || consultation.paciente?.cpf } : {}),
          detail: `${specialty} • ${professional}`,
          plan: structuredConsultationPlan(consultation.tipo_convenio, consultation.convenio?.nome, persistedPlans.get(Number(consultation.id))),
          consultationType: consultation.eh_retorno ? "Retorno" : consultation.tipo_consulta || "Consulta",
          modality: consultation.modalidade || "Presencial",
          price: Number(consultation.valor || 0),
          paymentMethod: consultation.forma_pagamento || "Não informada",
          paid: !paymentStatus.startsWith("nao ") && (paymentStatus.includes("pago") || paymentStatus.includes("quitad")),
          status: status.status,
          tone: status.tone,
        };
      });
      // A confirmed finalization may already be saved in the snapshot while a
      // concurrent update is still leaving the structured row at an earlier stage.
      const confirmedKeys = confirmedAttendanceKeys(savedPayload);
      const finalizedIds = new Set(persistedAppointments.filter(item =>
        normalizeAppointmentWorkflowStatus(String(item.status || "")) === "Finalizada" &&
        confirmedKeys.has(medicalRecordStorageKey(item))).map(item => item.id));
      const reconciled = structuredAppointments.map(item => finalizedIds.has(item.id) && statusBeforeFinalization(item.status)
        ? { ...item, status: "Finalizada", tone: "green" } : item);
      savedPayload.appointments = mergeAppointmentsWithPersistedState(reconciled, persistedAppointments)
        .map(appointment => {
          const status = normalizeAppointmentWorkflowStatus(String(appointment.status || "Agendada"));
          return { ...appointment, status, tone: appointmentStatusTone(status) };
        });
    } catch (error) {
      if (requireStructuredAppointments) throw error;
      console.error("Não foi possível carregar a tabela estruturada de consultas.", error);
    }
  };
  const loadProfessionals = async () => {
    try {
      type SavedProfessional = {
        id?: number;
        name?: string;
        email?: string;
        isDoctor?: boolean;
        [key: string]: unknown;
      };
      type ProfessionalSpecialty = { principal?: boolean; especialidade?: { nome?: string | null } | null };
      type ProfessionalRow = {
        id: number;
        nome: string;
        email: string | null;
        conselho: string | null;
        numero_conselho: string | null;
        telefone: string | null;
        ativo: boolean;
        profissional_especialidades?: ProfessionalSpecialty[];
      };
      const result = optionalTables.has("profissionais") || !usesD1
        ? await db.prepare("SELECT id, nome, email, conselho, numero_conselho, telefone, ativo FROM profissionais ORDER BY nome").all<ProfessionalRow>()
        : { results: [] as ProfessionalRow[] };
      const persistedProfessionals = Array.isArray(savedPayload.professionals)
        ? savedPayload.professionals.filter((item): item is SavedProfessional => Boolean(item && typeof item === "object"))
        : [];
      const structuredProfessionals = result.results.map(professional => {
        const specialties = (professional.profissional_especialidades || [])
          .sort((left, right) => Number(Boolean(right.principal)) - Number(Boolean(left.principal)))
          .map(item => item.especialidade?.nome)
          .filter((name): name is string => Boolean(name));
        return {
          id: Number(professional.id),
          name: professional.nome,
          cpf: "",
          rg: "",
          birthDate: "",
          phone: professional.telefone || "",
          email: professional.email || "",
          isDoctor: (professional.conselho || "").toLocaleUpperCase("pt-BR").includes("CRM"),
          professionalType: "Prestador de serviço",
          clinicRole: "Profissional",
          serviceProvided: specialties.length ? "Consultas e retornos" : "",
          council: professional.conselho || "",
          registration: professional.numero_conselho || "",
          specialty: specialties.join(" e "),
          zipCode: "",
          street: "",
          number: "",
          complement: "",
          neighborhood: "",
          city: "",
          state: "MG",
          active: Boolean(professional.ativo),
        };
      });
      savedPayload.professionals = mergeProfessionalsWithPersistedState(structuredProfessionals, persistedProfessionals);
    } catch (error) {
      if (readOnlySync) throw error;
      console.error("Não foi possível carregar a tabela estruturada de profissionais.", error);
    }
  };
  const loadUsers = async () => {
    try {
      type UserRow = { display_name: string; username: string; role: string; active: boolean };
      type PersistedUser = { email?: unknown; role?: unknown; clinicFunction?: unknown };
      const persistedUsers = Array.isArray(savedPayload.users)
        ? savedPayload.users.filter((account): account is PersistedUser => Boolean(account && typeof account === "object"))
        : [];
      const persistedUsersByEmail = new Map(persistedUsers.map(account => [
        normalizeAuthUsername(String(account.email || "")),
        account,
      ]));
      const result = await database()
        .prepare("SELECT display_name, username, role, active FROM auth_users ORDER BY display_name")
        .all<UserRow>();
      savedPayload.users = result.results.map(account => {
        const persisted = persistedUsersByEmail.get(normalizeAuthUsername(account.username));
        const clinicFunction = normalizeInventoryClinicFunction(persisted?.clinicFunction || persisted?.role);
        return {
          initials: account.display_name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toLocaleUpperCase("pt-BR"),
          name: account.display_name,
          email: account.username,
          role: account.role,
          active: Boolean(account.active),
          ...(clinicFunction ? { clinicFunction } : {}),
        };
      });
    } catch (error) {
      if (readOnlySync) throw error;
      console.error("Não foi possível carregar a tabela estruturada de usuários.", error);
    }
  };
  const isMarketing = user.role === "Marketing";
  const [corrections] = await Promise.all([
    isMarketing ? [] : knownCorrections ?? loadDoctorCorrections(db).then(result => result.corrections),
    loadPatients(),
    loadAppointments(),
    isMarketing ? undefined : loadProfessionals(),
    isMarketing ? undefined : loadUsers(),
  ]);
  if (user.role === "Marketing") {
    const requestUrl = new URL(request.url);
    const patients = Array.isArray(savedPayload.patients)
      ? savedPayload.patients.filter(patient => patient && typeof patient === "object") as Array<Record<string, unknown>>
      : [];
    const appointments = Array.isArray(savedPayload.appointments)
      ? savedPayload.appointments.filter(appointment => appointment && typeof appointment === "object") as Array<Record<string, unknown>>
      : [];
    const marketingAcquisitionStatistics = buildMarketingStatistics({
      patients,
      appointments,
      configItems: savedPayload.configItems && typeof savedPayload.configItems === "object"
        ? savedPayload.configItems as Record<string, unknown>
        : {},
      startDate: requestUrl.searchParams.get("marketingStart"),
      endDate: requestUrl.searchParams.get("marketingEnd"),
      sourceFilter: requestUrl.searchParams.get("marketingSource"),
    });
    return {
      payload: {
        appointments: [],
        appointmentScheduleChanges: [],
        patients: [],
        professionals: [],
        users: [],
        marketingAcquisitionStatistics,
      },
      updatedAt: row?.updated_at ?? null,
    };
  }
  if (Array.isArray(savedPayload.appointments)) {
    savedPayload.appointments = applyDoctorCorrections(savedPayload.appointments, corrections);
  }
  const returnCorrections = storedFinalizedReturnCorrections(savedPayload);
  delete savedPayload.finalizedReturnCorrections;
  if (Array.isArray(savedPayload.appointments)) {
    savedPayload.appointments = applyFinalizedReturnCorrections(savedPayload.appointments, returnCorrections);
    savedPayload.appointments = applyInvoiceConsultationPayments(invoiceAppointments(savedPayload), invoiceReferences(planInvoices).consultations);
    for (const appointment of savedPayload.appointments as PublicBookingAppointment[]) projectManagedPayment(appointment, receiptsLedger);
  }
  if ((isAdministrativeRole(user.role) || user.role === "Gerente") && Object.keys(planInvoices).length) {
    const audits = (savedPayload.administrativeAudits || {}) as Record<string, unknown[]>;
    const generated = Object.values(planInvoices).flatMap(invoice =>
      [invoice.issued, invoice.paid].flatMap((actor, index) => actor ? [{
        title: index === 0 ? "Fatura de convênio emitida" : "Pagamento de fatura de convênio registrado",
        detail: `${invoice.number} • ${invoice.plan} • ${invoice.month} • R$ ${(invoice.totalCents / 100).toFixed(2)}`,
        user: actor.userName,
        when: actor.timestamp,
      }] : []));
    savedPayload.administrativeAudits = { ...audits, "Financeiro e pagamentos": [
      ...generated, ...(audits["Financeiro e pagamentos"] || []).filter(item =>
        !generated.some(record => JSON.stringify(record) === JSON.stringify(item))),
    ] };
  }
  const lateReturnAudits = Array.isArray(savedPayload.lateReturnAudits) ? savedPayload.lateReturnAudits as ReturnType<typeof lateReturnAudit>[] : [];
  delete savedPayload.lateReturnAudits;
  const doctorReturnAudits = Object.values((savedPayload as PublicBookingState).doctorReturnAuthorizations || {});
  delete savedPayload.doctorReturnAuthorizations;
  delete savedPayload.portalReturnRequests;
  const annulmentAudits = Object.values(savedPayload.appointmentAnnulmentAudits || {});
  delete savedPayload.appointmentAnnulmentAudits;
  const audits = savedPayload.administrativeAudits as Record<string, unknown[]> | undefined;
  if (isAdministrativeRole(user.role) && (corrections.length || returnCorrections.length || lateReturnAudits.length || doctorReturnAudits.length || annulmentAudits.length)) {
    savedPayload.administrativeAudits = {
      ...audits,
      "Consultas e agenda": [
        ...annulmentAudits,
        ...doctorReturnAudits,
        ...lateReturnAudits,
        ...[...returnCorrections].reverse().map(item => item.audit),
        ...[...corrections].reverse().map(doctorCorrectionAudit),
        ...(audits?.["Consultas e agenda"] || []).filter(item =>
          Boolean(item && typeof item === "object" && "title" in item && item.title !== doctorCorrectionTitle && item.title !== returnCorrectionTitle && item.title !== lateReturnAuditTitle && item.title !== doctorReturnAuthorizationTitle && item.title !== portalReturnApprovalTitle && item.title !== "Consulta finalizada anulada pelo Master")),
      ],
    };
  }
  if (isAdministrativeRole(user.role) && professionalPaymentAudits.length) {
    const existing = (savedPayload.administrativeAudits || {}) as Record<string, unknown[]>;
    const generated = professionalPaymentAudits.map((entry: Record<string, unknown>) => ({
      title: "Repasse profissional registrado", detail: `${entry.key}: R$ ${entry.previous} → R$ ${entry.value}`,
      user: String(entry.userName || ""), when: String(entry.timestamp || ""),
    }));
    savedPayload.administrativeAudits = { ...existing, "Financeiro e pagamentos": [
      ...generated, ...(existing["Financeiro e pagamentos"] || []).filter(item => !generated.some(record => JSON.stringify(record) === JSON.stringify(item))),
    ] };
  }
  const restrictedPayload = restrictClinicalRecordState(savedPayload, {
    name: user.name,
    email: user.username,
    role: user.role,
  });
  return { payload: Object.keys(restrictedPayload).length ? restrictedPayload : null, updatedAt: row?.updated_at ?? null };
}

// D1 has a smaller per-row limit. Supabase stores the snapshot as PostgreSQL text.
export const clinicSnapshotCharacterLimit = () => (globalThis as VivaclinRuntime).__VIVACLIN_ENV__?.DB ? 2_000_000 : 8_000_000;

async function finishSingleAttendance(request: Request, user: AuthenticatedUser, input: Record<string, unknown>) {
  if (typeof input.key !== "string" || typeof input.evolution !== "string" || typeof input.previousEvolution !== "string") {
    throw new Error("ATTENDANCE_FINALIZATION_CONFLICT");
  }
  const saveOnly = input.mode === "save-evolution";
  const historical = input.mode === "finalize-historical";
  const evolution = normalizeMedicalRecordValue(input.evolution);
  if (!medicalRecordHasContent(evolution)) throw new Error("ATTENDANCE_EVOLUTION_REQUIRED");
  const db = database();
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const row = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'")
      .first<{ payload: string; updated_at: string }>();
    const current = row ? JSON.parse(row.payload) as Record<string, unknown> : {};
    let appointments = Array.isArray(current.appointments) ? current.appointments : [];
    const matchesKey = (item: Record<string, unknown>) => item && typeof item === "object" &&
      ["date", "time", "patient", "detail"].every(field => typeof item[field] === "string") &&
      medicalRecordStorageKey(item as Parameters<typeof medicalRecordStorageKey>[0]) === input.key;
    let matches = appointments.filter(matchesKey);
    // Legacy consultations may have a numeric identifier and live only in clinic_state.
    const currentAppointmentExists = matches.length === 1;
    let professionalState = current;
    if (!matches.length && input.key.startsWith("consulta-id::")) {
      const state = await readClinicState(request);
      if ((state?.updatedAt ?? null) !== (row?.updated_at ?? null)) continue;
      if (state?.payload && Array.isArray(state.payload.appointments)) {
        matches = state.payload.appointments.filter(matchesKey);
        appointments = [...appointments, ...matches];
        professionalState = state.payload;
      }
    }
    if (matches.length !== 1) throw new Error("ATTENDANCE_FINALIZATION_CONFLICT");
    const appointment = matches[0];
    const professional = activeProfessionalForUser(professionalState, { name: user.name, email: user.username, role: user.role });
    const assignedName = appointment.detail.split("•").at(-1)?.trim() || "";
    if (!professionalMayAttend(professional, assignedName, user.role) ||
      (user.role !== "Master" && professional?.isDoctor && !professionalHasRegisteredCrm(professional)) ||
      (historical && user.role !== "Master")) throw new Error("CLINICAL_ACCESS_DENIED");
    const notes = current.savedMedicalNotes && typeof current.savedMedicalNotes === "object" && !Array.isArray(current.savedMedicalNotes)
      ? current.savedMedicalNotes as Record<string, string> : {};
    const previous = normalizeMedicalRecordValue(readMedicalRecordEntry(notes, appointment) || "");
    const snapshotStatus = normalizeAppointmentWorkflowStatus(appointment.status);
    const structured = Number.isSafeInteger(appointment.id) && appointment.id > 0
      ? await db.prepare("SELECT id, status FROM consultas WHERE id = ?").bind(appointment.id).first<{ id: number; status: string }>()
      : null;
    if (!structured && !currentAppointmentExists) throw new Error("ATTENDANCE_FINALIZATION_CONFLICT");
    const status = structured ? normalizeAppointmentWorkflowStatus(structured.status) : snapshotStatus;
    const allowed = (value: string) => historical
      ? mayFinalizeHistoricalConsultation(user.role, appointment.date, value)
      : value === "Em atendimento";
    if (saveOnly && !mayEditMedicalEvolution(status, { role: user.role, isDoctor: professional?.isDoctor })) {
      throw new Error("CLINICAL_ACCESS_DENIED");
    }
    if (saveOnly && previous === evolution) return true;
    const alreadySavedFinalization = !saveOnly && snapshotStatus === "Finalizada" && previous === evolution;
    if (alreadySavedFinalization && status === "Finalizada") return true;
    const pendingStructuredFinalization = alreadySavedFinalization &&
      confirmedAttendanceKeys(current).has(input.key) && statusBeforeFinalization(status);
    if (!saveOnly && !allowed(status) && !pendingStructuredFinalization && !(status === "Finalizada" && allowed(snapshotStatus))) {
      throw new Error("ATTENDANCE_STATUS_CONFLICT");
    }
    if (previous !== normalizeMedicalRecordValue(input.previousEvolution) && previous !== evolution) {
      throw new Error("ATTENDANCE_EVOLUTION_CONFLICT");
    }
    if (!alreadySavedFinalization) {
      const audit = input.audit as Record<string, unknown> | undefined;
      if (!audit || !Number.isSafeInteger(audit.id) || audit.consultationKey !== input.key) throw new Error("ATTENDANCE_FINALIZATION_CONFLICT");
      const previousAudits = Array.isArray(current.medicalAudits) ? current.medicalAudits : [];
      if (previousAudits.some(entry => entry?.id === audit.id)) throw new Error("ATTENDANCE_FINALIZATION_CONFLICT");
      const updated = {
        ...current,
        appointments: saveOnly ? appointments : appointments.map(item => item === appointment ? { ...item, status: "Finalizada", tone: "green" } : item),
        savedMedicalNotes: writeMedicalRecordEntry(notes, appointment, evolution),
        medicalAudits: [{
          id: audit.id, consultationKey: input.key,
          patient: appointment.patient, consultationDate: appointment.date, consultationTime: appointment.time, timestamp: String(audit.timestamp || ""),
          changedBy: user.name, userName: user.name, professionalName: professional?.name || user.name,
          specialty: professional?.specialty || appointment.detail.split("•")[0].trim(),
          action: historical ? "Recomposição histórica e encerramento da consulta pelo Master" : saveOnly
            ? (user.role === "Master" ? "Alteração no prontuário pelo perfil Master" : status === "Em atendimento" ? "Alteração no prontuário da consulta" : "Alteração no prontuário por médico Administrador fora do atendimento")
            : "Alteração no prontuário salva na finalização do atendimento",
        }, ...previousAudits],
      };
      const serialized = JSON.stringify(updated);
      if (serialized.length > clinicSnapshotCharacterLimit()) throw new Error("STATE_TOO_LARGE");
      try {
        await savePatientSnapshot(db, serialized, row?.updated_at ?? null, user.id);
      } catch (error) {
        if (!(error instanceof Error) || error.message !== "PATIENT_STATE_WRITE_CONFLICT") throw error;
        continue;
      }
    }
    if (!saveOnly && structured && status !== "Finalizada") {
      const changed = await db.prepare("UPDATE consultas SET status = ?, updated_at = ? WHERE id = ? AND status = ? RETURNING id")
        .bind("Finalizada", new Date().toISOString(), structured.id, structured.status).all<{ id: number }>();
      if (!changed.results.length) continue;
    }
    return true;
  }
  throw new Error("ATTENDANCE_FINALIZATION_CONFLICT");
}

export async function writeClinicState(request: Request, payload: unknown, patientSnapshotVersion?: string | null, onLateReturnAudits?: (records: ReturnType<typeof lateReturnAudit>[]) => void, clientVersion?: string, onSavedVersion?: (version: string | null) => void) {
  const user = await applicationUser(request);
  if (!user) return false;
  const incomingPayload = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
  delete incomingPayload.receiptsLedger;
  delete incomingPayload.marketingBirthdayLog;
  const agendaBooking = incomingPayload.agendaBooking as { key?: unknown; professionalId?: unknown } | undefined;
  delete incomingPayload.agendaBooking;
  if (agendaBooking !== undefined && Object.keys(incomingPayload).some(key => key !== "appointments")) {
    throw new Error("AGENDA_BOOKING_INVALID");
  }
  if (Object.hasOwn(incomingPayload, "pricingRules") && !isAdministrativeRole(user.role)) {
    throw new Error("STATE_ACCESS_DENIED");
  }
  if (Object.hasOwn(incomingPayload, "professionalPaymentRegistration")) {
    if (!isAdministrativeRole(user.role) && user.role !== "Gerente") throw new Error("STATE_ACCESS_DENIED");
    const input = incomingPayload.professionalPaymentRegistration as { key?: unknown; value?: unknown; previous?: unknown } | null;
    if (!input || typeof input.key !== "string" || !/^\d{4}-(0[1-9]|1[0-2])-.+-.+$/.test(input.key) || input.key.length > 500 ||
        typeof input.value !== "number" || !Number.isFinite(input.value) || input.value <= 0 || input.value > 100000000 ||
        Math.abs(input.value * 100 - Math.round(input.value * 100)) > 0.000001 || typeof input.previous !== "number") throw new Error("PROFESSIONAL_PAYMENT_INVALID");
    const db = database();
    const row = await db.prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'").first<ClinicSnapshotRow>();
    const state = row ? JSON.parse(row.payload) as Record<string, unknown> : {};
    const payments = (state.professionalPayments ?? {}) as Record<string, number>;
    const previous = payments[input.key] ?? 0;
    if (previous !== input.previous) throw new Error("PATIENT_STATE_WRITE_CONFLICT");
    const value = Math.round(input.value * 100) / 100;
    const audits = Array.isArray(state.professionalPaymentAudits) ? state.professionalPaymentAudits : [];
    const serialized = JSON.stringify({ ...state, professionalPayments: { ...payments, [input.key]: value }, professionalPaymentAudits: [...audits, { id: crypto.randomUUID(), key: input.key, previous, value, userId: user.id, userName: user.name, timestamp: new Date().toISOString() }] });
    if (serialized.length > clinicSnapshotCharacterLimit()) throw new Error("STATE_TOO_LARGE");
    await savePatientSnapshot(db, serialized, row?.updated_at ?? null, user.id);
    const confirmed = await db.prepare("SELECT payload FROM clinic_state WHERE state_key = 'main'").first<{ payload: string }>();
    if (!confirmed || JSON.parse(confirmed.payload).professionalPayments?.[input.key] !== value) throw new Error("STATE_WRITE_NOT_CONFIRMED");
    return true;
  }
  delete incomingPayload.professionalPayments;
  delete incomingPayload.professionalPaymentAudits;
  if (Object.hasOwn(incomingPayload, "externalPaymentConfirmation")) {
    return confirmExternalConsultationPayment(request, user, incomingPayload.externalPaymentConfirmation);
  }
  const replacement = incomingPayload.appointmentReplacement as { previousKey?: unknown; nextKey?: unknown } | undefined;
  delete incomingPayload.appointmentReplacement;
  delete incomingPayload.planInvoices;
  delete incomingPayload.partnerFinanceMonths;
  delete incomingPayload.externalConsultationReceipts;
  delete incomingPayload.lateReturnAudits;
  delete incomingPayload.doctorReturnAuthorizations;
  delete incomingPayload.portalReturnRequests;
  delete incomingPayload.appointmentAnnulmentAudits;
  delete incomingPayload.finalizedReturnCorrections;
  delete incomingPayload.relinkedEvolutionSources;
  if (Array.isArray(incomingPayload.appointments)) {
    incomingPayload.appointments = incomingPayload.appointments.map(item => {
      if (!item || typeof item !== "object") return item;
      const appointment = { ...item };
      delete appointment.responsibleDoctor;
      delete appointment.doctorAuthorizedReturn;
      return appointment;
    });
  }
  const audits = incomingPayload.administrativeAudits as Record<string, unknown[]> | undefined;
  if (audits) delete audits["Exportações de Marketing"];
  if (Array.isArray(audits?.["Consultas e agenda"])) {
    audits["Consultas e agenda"] = audits["Consultas e agenda"].filter(item =>
      !(item && typeof item === "object" && "title" in item && [doctorCorrectionTitle, returnCorrectionTitle, lateReturnAuditTitle, doctorReturnAuthorizationTitle, portalReturnApprovalTitle, "Consulta finalizada anulada pelo Master"].includes(String(item.title))));
  }
  if (incomingPayload.attendanceFinalization && typeof incomingPayload.attendanceFinalization === "object") {
    return finishSingleAttendance(request, user, incomingPayload.attendanceFinalization as Record<string, unknown>);
  }
  const currentRow = await database().prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'").first<{ payload: string; updated_at: string }>();
  if (clientVersion !== undefined && clinicVersionToken(currentRow?.updated_at ?? null) !== clientVersion) {
    throw new Error("CLINIC_SYNC_CONFLICT");
  }
  if (patientSnapshotVersion !== undefined && (currentRow?.updated_at ?? null) !== patientSnapshotVersion) {
    throw new Error("PATIENT_STATE_WRITE_CONFLICT");
  }
  let currentPayload: Record<string, unknown> = {};
  if (currentRow?.payload) {
    try {
      const parsed = JSON.parse(currentRow.payload) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) currentPayload = parsed as Record<string, unknown>;
    } catch {
      throw new Error("STATE_WRITE_NOT_CONFIRMED");
    }
  }
  if (agendaBooking !== undefined) {
    if (!agendaBooking || typeof agendaBooking.key !== "string" || !Number.isSafeInteger(agendaBooking.professionalId) ||
        !Array.isArray(incomingPayload.appointments)) {
      throw new Error("AGENDA_BOOKING_INVALID");
    }
    const matches = incomingPayload.appointments.filter((item): item is PublicBookingAppointment =>
      item && typeof item.date === "string" && typeof item.time === "string" &&
      typeof item.patient === "string" && typeof item.detail === "string" &&
      medicalRecordStorageKey(item) === agendaBooking.key);
    const [visit] = matches;
    if (matches.length !== 1 || visit.id != null || visit.status !== "Agendada" || !visit.patient.trim() ||
        !/^\d{4}-\d{2}-\d{2}$/.test(visit.date) || !Number.isFinite(Date.parse(visit.date)) ||
        new Date(visit.date).toISOString().slice(0, 10) !== visit.date || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(visit.time)) {
      throw new Error("AGENDA_BOOKING_INVALID");
    }
    const state = (await readClinicState(request, undefined, currentRow, true, true))?.payload;
    if (!state) throw new Error("STATE_ACCESS_DENIED");
    const users = Array.isArray(currentPayload.users) ? currentPayload.users : [];
    const professionals = state.professionals as Array<{ id: number; name: string; active: boolean; specialty: string; email?: string; clinicRole?: string }> | undefined;
    const account = users.find(item => normalizeLookupValue(item?.email) === normalizeLookupValue(user.username));
    const linkedProfessional = professionals?.find(item => item.active && normalizeLookupValue(item.email) === normalizeLookupValue(user.username));
    const clinicFunction = account?.clinicFunction || linkedProfessional?.clinicRole;
    if (!roleCanScheduleAppointments({ role: user.role, active: true, clinicFunction }) &&
        !(user.role === "Profissional" && isExternalConsultation(visit))) {
      throw new Error("STATE_ACCESS_DENIED");
    }
    const [specialty, professional] = visit.detail.split("•").map(part => part.trim());
    const schedulingState = state as PublicBookingState;
    const assigned = professionals?.find(item => item.id === agendaBooking.professionalId && item.active && item.name === professional);
    const servesSpecialty = mergeProfessionalSpecialties(assigned?.specialty).split("•")
      .some(value => normalizeLookupValue(value) === normalizeLookupValue(specialty) ||
        (isAestheticSpecialty(value) && isAestheticSpecialty(specialty)));
    const configuration = schedulingState.configItems?.["Especialidades"];
    if (!assigned || !specialty || !servesSpecialty ||
        (configuration && !configuration.some(item => item.active !== false && (normalizeLookupValue(item.name?.split("—")[0]) === normalizeLookupValue(specialty) ||
          (isAestheticSpecialty(item.name) && isAestheticSpecialty(specialty))))) ||
        !agendaSlotAvailable(schedulingState, visit)) throw new Error("AGENDA_SLOT_UNAVAILABLE");
    if (bookingPatientConflict(schedulingState, visit, schedulingState.appointments || [])) throw new Error("PATIENT_BOOKING_CONFLICT");
    const stored = Array.isArray(currentPayload.appointments) ? currentPayload.appointments : [];
    if (stored.some(item => item && typeof item.detail === "string" && medicalRecordStorageKey(item) === agendaBooking.key)) {
      throw new Error("AGENDA_SLOT_UNAVAILABLE");
    }
    incomingPayload.appointments = [...stored, visit];
  }
  const invoiceRefs = invoiceReferences(storedPlanInvoices(currentPayload));
  if (invoiceRefs.requests.size && Array.isArray(incomingPayload.inventoryRequests)) {
    const submitted = invoiceRequests(incomingPayload);
    const incoming = new Map(submitted.map(item => [item.id, item]));
    if (incoming.size !== submitted.length) throw new Error("PLAN_INVOICE_ITEM_CONFLICT");
    const protectedFields = (item: ReturnType<typeof invoiceRequests>[number]) =>
      [item.requestedAt, item.plan, item.requestKind, item.billingStatus, item.paymentMethod,
        (item.careItems || []).map(line => [line.id, line.type, line.description, line.quantity, line.unitPrice]),
        item.patient || "", item.authorizedByDoctor || "", item.appointmentKey || ""];
    for (const stored of invoiceRequests(currentPayload)) {
      if (!invoiceRefs.requests.has(stored.id)) continue;
      const next = incoming.get(stored.id);
      if (!next || JSON.stringify(protectedFields(next)) !== JSON.stringify(protectedFields(stored))) {
        throw new Error("PLAN_INVOICE_ITEM_CONFLICT");
      }
    }
  }
  if (Array.isArray(incomingPayload.appointments) && Array.isArray(currentPayload.appointments)) {
    const revisions = new Set(incomingPayload.appointments.map(item => item?.patientPortalRevision));
    if (currentPayload.appointments.some(item => item?.patientPortalRevision && !revisions.has(item.patientPortalRevision))) {
      throw new Error("PATIENT_STATE_WRITE_CONFLICT");
    }
  }
  const returnCorrections = storedFinalizedReturnCorrections(currentPayload);
  if (returnCorrections.length && Array.isArray(incomingPayload.appointments)) {
    const correctedKeys = new Set(returnCorrections.map(item => item.key));
    const originals = (Array.isArray(currentPayload.appointments) ? currentPayload.appointments : [])
      .filter(item => item && typeof item.detail === "string" && correctedKeys.has(medicalRecordStorageKey(item)));
    incomingPayload.appointments = [
      ...incomingPayload.appointments.filter(item => !item || typeof item.detail !== "string" || !correctedKeys.has(medicalRecordStorageKey(item))),
      ...originals,
    ];
  }
  if (!clinicalRecordWriteIsAuthorized(currentPayload, incomingPayload, {
    name: user.name,
    email: user.username,
    role: user.role,
  })) {
    throw new Error("CLINICAL_ACCESS_DENIED");
  }
  if (!clinicStateWriteIsAuthorized(currentPayload, incomingPayload, user)) {
    throw new Error("STATE_ACCESS_DENIED");
  }
  if (Object.hasOwn(incomingPayload, "weeklySchedules")) {
    if (!isAdministrativeRole(user.role)) throw new Error("STATE_ACCESS_DENIED");
    const weekly = incomingPayload.weeklySchedules;
    const professionals = Array.isArray(currentPayload.professionals) ? currentPayload.professionals : [];
    if (!weekly || typeof weekly !== "object" || Array.isArray(weekly) ||
      !Object.entries(weekly).every(([key, value]) => {
        const [id, modality, extra] = key.split(":");
        return !extra && ["Presencial", "Teleconsulta"].includes(modality) &&
          professionals.some(item => item.active && String(item.id) === id) && validWeeklyAvailability(value);
      })) throw new Error("AGENDA_SLOT_UNAVAILABLE");
  }
  if (Object.hasOwn(incomingPayload, "clinicDetails")) {
    if (!isAdministrativeRole(user.role)) throw new Error("STATE_ACCESS_DENIED");
    const input = incomingPayload.clinicDetails;
    const hasNotice = input && typeof input === "object" && "portalAppointmentNoticeHours" in input;
    if (hasNotice && !isPortalAppointmentNoticeHours(input.portalAppointmentNoticeHours)) throw new Error("PORTAL_NOTICE_INVALID");
    const hasWindow = input && typeof input === "object" && "portalBookingWindowDays" in input;
    if (hasWindow && !isPortalBookingWindowDays(input.portalBookingWindowDays)) throw new Error("PORTAL_WINDOW_INVALID");
    const details = normalizeClinicDetails(input);
    if (!hasWindow) details.portalBookingWindowDays = readPortalBookingWindowDays(currentPayload.clinicDetails);
    if (!hasNotice) details.portalAppointmentNoticeHours = readPortalAppointmentNoticeHours(currentPayload.clinicDetails);
    const issue = clinicDetailsError(details);
    if (issue) throw new Error("CLINIC_DETAILS_INVALID");
    incomingPayload.clinicDetails = details;
  }
  const db = database();
  const appointments = incomingPayload.appointments as Array<Record<string, unknown>> | undefined;
  const persistedAppointments = Array.isArray(appointments)
    ? appointments.filter(appointment => Number.isFinite(Number(appointment.id)))
    : [];
  const newLateReturnAudits: ReturnType<typeof lateReturnAudit>[] = [];
  const currentStatuses = new Map<number, string>();
  const currentDates = new Map<number, string>();
  const currentStructured = new Map<number, Record<string, unknown>>();
  if (persistedAppointments.length) {
    // D1 legacy/test schemas may not have all structured columns. Keep their established path.
    const isSupabase = db.supportsStructuredWriteDiff === true;
    const currentRows = await db.prepare(isSupabase
      ? "SELECT id, status, data_consulta, hora_consulta, paciente_nome_snapshot, especialidade_snapshot, profissional_snapshot, tipo_convenio, tipo_consulta, modalidade, eh_retorno, valor, forma_pagamento, status_financeiro FROM consultas"
      : "SELECT id, status, data_consulta FROM consultas")
      .all<{ id: number; status: string; data_consulta: string } & Record<string, unknown>>();
    currentRows.results.forEach(row => {
      currentStatuses.set(Number(row.id), row.status);
      currentDates.set(Number(row.id), row.data_consulta);
      if (isSupabase) currentStructured.set(Number(row.id), row);
    });
  }
  if (Array.isArray(appointments)) {
    const snapshotAppointments = Array.isArray(currentPayload.appointments)
      ? currentPayload.appointments as Array<Record<string, unknown>>
      : [];
    const legacyKey = (appointment: Record<string, unknown>) =>
      JSON.stringify([appointment.date, appointment.time, appointment.patient, appointment.detail].map(normalizeLookupValue));
    const snapshotStatuses = new Map(snapshotAppointments.map(appointment =>
      [legacyKey(appointment), String(appointment.status || "")]
    ));
    const originals = new Map(snapshotAppointments.map(appointment => [
      appointment.id != null ? `id:${appointment.id}` : legacyKey(appointment), appointment,
    ]));
    // A general save can carry a consultation list from another tab. A
    // finalized visit can only be reopened by the dedicated correction flow.
    const snapshotIdentity = (item: Record<string, unknown>) => item.id != null ? `id:${item.id}` : legacyKey(item);
    const incomingKeys = new Set(appointments.map(snapshotIdentity));
    const fiscalIds = new Set<string>();
    const fiscalOriginals = new Map(snapshotAppointments.flatMap(item =>
      isExternalConsultationId(item.externalFiscalId) ? [[item.externalFiscalId, item] as const] : []));
    let fiscalAccessState: Awaited<ReturnType<typeof readClinicState>> | undefined;
    for (const appointment of appointments) {
      delete appointment.managedReceipt;
      delete appointment.managedReceiptBalanceCents;
      delete appointment.managedReceiptReceivedCents;
      projectManagedPayment(appointment as PublicBookingAppointment, storedReceiptsLedger(currentPayload));
      delete appointment.managedReceipt;
      delete appointment.managedReceiptBalanceCents;
      delete appointment.managedReceiptReceivedCents;
      const stored = originals.get(snapshotIdentity(appointment));
      if (invoiceRefs.consultations.size && typeof appointment.detail === "string") {
        const key = medicalRecordStorageKey(appointment as InvoiceAppointment);
        const invoice = invoiceRefs.consultations.get(key);
        const line = invoice?.lines.find(item => item.source === "consulta" && item.reference === key);
        if (invoice && line) {
          if (line.date !== appointment.date || line.time !== appointment.time ||
              normalizeLookupValue(appointment.plan) !== normalizeLookupValue(invoice.plan) ||
              normalizeAppointmentWorkflowStatus(String(appointment.status)) !== "Finalizada" ||
              Math.round(Number(appointment.price) * 100) !== line.amountCents ||
              (!invoice.paid && (appointment.paid || appointment.paidOn))) {
            throw new Error("PLAN_INVOICE_ITEM_CONFLICT");
          }
          if (invoice.paid) Object.assign(appointment, {
            paid: true, paidOn: stored?.paidOn ?? invoice.paid.date, paymentMethod: `Fatura ${invoice.plan}`,
          });
        }
      }
      if (isExternalConsultation(appointment)) {
        const fiscalId = appointment.externalFiscalId;
        if (!isExternalConsultationId(fiscalId) || fiscalIds.has(fiscalId) ||
            (stored && (!isExternalConsultation(stored) || stored.externalFiscalId !== fiscalId || normalizeLookupValue(stored.plan) !== normalizeLookupValue(appointment.plan)))) {
          throw new Error("EXTERNAL_CONSULTATION_INVALID");
        }
        fiscalIds.add(fiscalId);
        if (!stored) {
          fiscalAccessState ??= await readClinicState(request, undefined, currentRow, true, true);
          const state = fiscalAccessState?.payload;
          const professionals = Array.isArray(state?.professionals) ? state.professionals : [];
          const users = Array.isArray(state?.users) ? state.users : [];
          const account = users.find(item => normalizeLookupValue(item.email) === normalizeLookupValue(user.username));
          const linked = professionals.find(item => item.active && normalizeLookupValue(item.email) === normalizeLookupValue(user.username));
          const fiscalDoctor = externalConsultationDoctor(professionals, { name: user.name, email: user.username });
          const professional = String(appointment.detail || "").split("•").at(-1)?.trim() || "";
          const canSchedule = roleCanScheduleAppointments({ role: user.role, active: account?.active !== false, clinicFunction: account?.clinicFunction || linked?.clinicRole });
          const professionalId = appointment.professionalId;
          const eligibleProfessional = (professionalId === undefined || typeof professionalId === "number") &&
            isExternalBookingProfessional(professionals, professional, professionalId);
          const canClassify = eligibleProfessional && (canSchedule ||
            Boolean(fiscalDoctor && externalDoctorMatches(fiscalDoctor, professional, professionals)));
          const configuration = currentPayload.configItems as PublicBookingState["configItems"];
          const old = fiscalOriginals.get(fiscalId);
          if (!canClassify ||
              (!old && (appointment.status !== "Agendada" ||
                !(configuration?.["Convênios"] || []).some(plan => plan.active !== false &&
                  normalizeLookupValue(plan.name) === normalizeLookupValue(appointment.plan) &&
                  (isExternalConsultationPlan(plan.name) || isFacilConsultaPlan(plan.name))) ||
                (isFacilConsultaPlan(appointment.plan) && normalizeLookupValue(appointment.consultationType) === "retorno"))) ||
              (old && (!replacement || old.status !== appointment.status || old.detail !== appointment.detail ||
                normalizeLookupValue(old.plan) !== normalizeLookupValue(appointment.plan)))) {
            throw new Error("EXTERNAL_CONSULTATION_INVALID");
          }
        } else if (stored.detail !== appointment.detail) {
          throw new Error("EXTERNAL_CONSULTATION_INVALID");
        }
        appointment.externalReceipt = stored?.externalReceipt ?? fiscalOriginals.get(fiscalId)?.externalReceipt;
        Object.assign(appointment, { price: 0, paid: false, paidOn: undefined, paymentMethod: undefined, transferAmount: 0, transferRuleLabel: undefined });
      } else if (isExternalConsultation(stored) || appointment.externalFiscalId || appointment.externalReceipt) {
        throw new Error("EXTERNAL_CONSULTATION_INVALID");
      }
      if (appointment.paid !== true) delete appointment.paidOn;
      else if (isFinanceDate(stored?.paidOn)) appointment.paidOn = stored.paidOn;
      else if (!isFinanceDate(appointment.paidOn)) delete appointment.paidOn;
      if (stored?.doctorAuthorizedReturn === true && isReturnVisit(appointment) &&
          stored.returnReferenceKey === appointment.returnReferenceKey && stored.date === appointment.date &&
          stored.detail === appointment.detail && stored.patient === appointment.patient) {
        appointment.doctorAuthorizedReturn = true;
      }
      const databaseStatus = currentStatuses.get(Number(appointment.id));
      const status = normalizeAppointmentWorkflowStatus(String(stored?.status || ""));
      if (isAppointmentAnnulled(status) || (databaseStatus && isAppointmentAnnulled(databaseStatus))) {
        if (stored) Object.assign(appointment, stored);
        Object.assign(appointment, { status: annulledAppointmentStatus, tone: "gray", price: 0, paid: false,
          paymentMethod: undefined, transferAmount: undefined, transferRuleLabel: undefined });
        continue;
      }
      if (isAppointmentAnnulled(String(appointment.status)) && status !== "Finalizada" &&
          normalizeAppointmentWorkflowStatus(databaseStatus || "") !== "Finalizada") throw new Error("APPOINTMENT_CANCELLATION_DENIED");
      if (status === "Finalizada" || (databaseStatus && normalizeAppointmentWorkflowStatus(databaseStatus) === "Finalizada")) {
        if (stored && status === "Finalizada" && normalizeAppointmentWorkflowStatus(String(appointment.status || "")) !== "Finalizada") {
          Object.assign(appointment, stored);
        }
        appointment.status = "Finalizada";
        appointment.tone = "green";
      }
    }
    let replaced: Record<string, unknown> | undefined;
    let replacementTarget: Record<string, unknown> | undefined;
    if (replacement) {
      const storageKey = (item: Record<string, unknown>) => medicalRecordStorageKey(item as Parameters<typeof medicalRecordStorageKey>[0]);
      const previous = snapshotAppointments.filter(item => item.id == null && storageKey(item) === replacement.previousKey);
      const next = appointments.filter(item => item.id == null && storageKey(item) === replacement.nextKey);
      if (previous.length !== 1 || next.length !== 1 || incomingKeys.has(snapshotIdentity(previous[0])) ||
          isAppointmentCareLocked(String(previous[0].status || "")) ||
          (!["Master", "Administrador", "Gerente", "Usuário"].includes(user.role) &&
            !(user.role === "Profissional" && isExternalConsultation(previous[0])))) {
        throw new Error("PATIENT_STATE_WRITE_CONFLICT");
      }
      if (isExternalConsultation(previous[0]) !== isExternalConsultation(next[0]) ||
          (isExternalConsultation(previous[0]) && (previous[0].externalFiscalId !== next[0].externalFiscalId || normalizeLookupValue(previous[0].plan) !== normalizeLookupValue(next[0].plan)))) {
        throw new Error("EXTERNAL_CONSULTATION_INVALID");
      }
      replaced = previous[0];
      replacementTarget = next[0];
    }
    const ordinaryPrivate = (item: Record<string, unknown>) =>
      normalizeLookupValue(item.plan) === "particular" && normalizeLookupValue(item.consultationType) === "consulta" &&
      normalizeLookupValue(item.attendanceType) !== "convenio" && !isAestheticSpecialty(String(item.detail ?? "").split("•")[0]);
    const ordinaryInsurance = (item: Record<string, unknown>) =>
      Boolean(normalizeLookupValue(item.plan)) && normalizeLookupValue(item.plan) !== "particular" &&
      !isExternalConsultation(item) && normalizeLookupValue(item.consultationType) !== "retorno" &&
      !isAestheticSpecialty(String(item.detail ?? "").split("•")[0]);
    let pricingState: Awaited<ReturnType<typeof readClinicState>> | undefined;
    const markedOn = pricingDateInSaoPaulo();
    const validateInsurancePercentage = async (appointment: Record<string, unknown>) => {
      const [specialty, professional] = String(appointment.detail ?? "").split("•").map(part => part.trim());
      const rules = (currentPayload as PublicBookingState).pricingRules || [];
      const plan = String(appointment.plan ?? "");
      const type = String(appointment.consultationType ?? "");
      const date = String(appointment.date ?? "");
      const preliminary = consultationPriceQuote(rules, specialty, plan, type, date, professional);
      if (preliminary.kind !== "discount") return; // Fixed and unconfigured plans are unchanged.
      if (!isPricingDate(date)) throw new Error("BOOKING_PRICE_CHANGED");
      pricingState ??= await readClinicState(request, undefined, currentRow, true, true);
      const patients = Array.isArray(pricingState?.payload?.patients) ? pricingState.payload.patients : [];
      const matching = patients.filter(patient => (!appointment.patientId || patient.id === appointment.patientId) &&
        normalizeLookupValue(patient.name) === normalizeLookupValue(appointment.patient));
      const quote = consultationPriceQuote(rules, specialty, plan, type, date, professional,
        matching.length === 1 ? matching[0].createdAt : undefined);
      const finalCents = Math.round(quote.amount * 100);
      if (typeof appointment.price !== "number" || Math.round(appointment.price * 100) !== finalCents) {
        throw new Error("BOOKING_PRICE_CHANGED");
      }
      appointment.price = finalCents / 100;
    };
    for (const appointment of appointments) {
      const stored = originals.get(snapshotIdentity(appointment)) ?? (appointment === replacementTarget ? replaced : undefined);
      if (stored === appointment) continue;
      const discountRequest = appointment.requestedDiscount;
      delete appointment.requestedDiscount;
      delete appointment.consultationDiscount;
      if (stored) {
        if (discountRequest !== undefined) throw new Error("BOOKING_DISCOUNT_INVALID");
        if (stored.consultationDiscount) {
          const samePatient = stored.patientId
            ? stored.patientId === appointment.patientId
            : normalizeLookupValue(stored.patient) === normalizeLookupValue(appointment.patient);
          if (!samePatient || (!ordinaryPrivate(appointment) && !isAppointmentAnnulled(String(appointment.status)))) {
            throw new Error("BOOKING_DISCOUNT_INVALID");
          }
          appointment.consultationDiscount = stored.consultationDiscount;
        }
        if ((ordinaryPrivate(stored) && ordinaryPrivate(appointment) ||
          ordinaryInsurance(stored) && ordinaryInsurance(appointment) && sameAppointmentPriceBasis(stored, appointment)) &&
          !isAppointmentAnnulled(String(appointment.status))) {
          appointment.price = stored.price;
          appointment.transferAmount = stored.transferAmount;
          appointment.transferRuleLabel = stored.transferRuleLabel;
          projectManagedPayment(appointment as PublicBookingAppointment, storedReceiptsLedger(currentPayload));
          delete appointment.managedReceipt;
          delete appointment.managedReceiptBalanceCents;
          delete appointment.managedReceiptReceivedCents;
        } else if (ordinaryInsurance(appointment) && appointment.status === "Agendada" &&
          !sameAppointmentPriceBasis(stored, appointment)) {
          await validateInsurancePercentage(appointment);
        }
        continue;
      }
      if (appointment.id == null && appointment.status === "Agendada" && ordinaryInsurance(appointment)) {
        await validateInsurancePercentage(appointment);
      }
      const newBooking = appointment.id == null && appointment.status === "Agendada" && ordinaryPrivate(appointment);
      if (!newBooking && discountRequest === undefined) continue;
      const date = String(appointment.date ?? "");
      if (!newBooking || !isPricingDate(date)) throw new Error("BOOKING_DISCOUNT_INVALID");
      const [specialty, professional] = String(appointment.detail ?? "").split("•").map(part => part.trim());
      const rules = (currentPayload as PublicBookingState).pricingRules || [];
      if (discountRequest === undefined && datedPrivateConsultationPrice(rules, specialty, "Particular", "Consulta", date, professional, undefined, markedOn) === undefined) continue;
      pricingState ??= await readClinicState(request, undefined, currentRow, true, true);
      const state = pricingState?.payload;
      const patients = Array.isArray(state?.patients) ? state.patients : [];
      const matching = patients.filter(patient => (!appointment.patientId || patient.id === appointment.patientId) &&
        normalizeLookupValue(patient.name) === normalizeLookupValue(appointment.patient));
      const patient = matching.length === 1 ? matching[0] : undefined;
      const quote = publicBookingPrice(currentPayload as PublicBookingState, specialty, "Particular", "Consulta", date, professional, patient?.createdAt, markedOn);
      let finalCents = Math.round(quote.amount * 100);
      if (discountRequest !== undefined) {
        const users = Array.isArray(state?.users) ? state.users : [];
        const professionals = Array.isArray(state?.professionals) ? state.professionals : [];
        const account = users.find(item => normalizeLookupValue(item?.email) === normalizeLookupValue(user.username));
        const linked = professionals.find(item => item.active && normalizeLookupValue(item.email) === normalizeLookupValue(user.username));
        if (!roleCanScheduleAppointments({ role: user.role, active: account?.active !== false, clinicFunction: account?.clinicFunction || linked?.clinicRole })) {
          throw new Error("STATE_ACCESS_DENIED");
        }
        if (!patientEligibleForBookingDiscount(patient?.createdAt)) {
          throw new Error("BOOKING_DISCOUNT_INELIGIBLE");
        }
        const discount = calculateBookingDiscount(quote.amount, discountRequest as BookingDiscount | null);
        if (!discount) throw new Error("BOOKING_DISCOUNT_INVALID");
        finalCents = discount.finalCents;
        appointment.consultationDiscount = {
          ...discount, grantedBy: user.name, grantedById: user.id, grantedAt: new Date().toISOString(),
        } satisfies RecordedBookingDiscount;
      }
      if (typeof appointment.price !== "number" || Math.round(appointment.price * 100) !== finalCents) {
        throw new Error("BOOKING_PRICE_CHANGED");
      }
      appointment.price = finalCents / 100;
    }
    // Omission from a general save does not delete a booking from another session.
    // Explicit deletions use the appointment management endpoint.
    for (const stored of originals.values()) {
      if (stored !== replaced && !incomingKeys.has(snapshotIdentity(stored))) appointments.push(stored);
    }
    const incomingVisits = appointments.filter((item): item is PublicBookingAppointment =>
      Boolean(item && typeof item.date === "string" && typeof item.time === "string" &&
        typeof item.patient === "string" && typeof item.detail === "string" && typeof item.status === "string"));
    let aestheticState: PublicBookingState | undefined;
    for (const visit of incomingVisits) {
      if (!appointmentBlocksSchedule(visit.status)) continue;
      const previous = originals.get(snapshotIdentity(visit));
      if (previous?.aestheticService && (previous.aestheticService !== visit.aestheticService ||
        previous.aestheticServiceId !== visit.aestheticServiceId || previous.aestheticDuration !== visit.aestheticDuration || previous.price !== visit.price)) throw new Error("BOOKING_PRICE_CHANGED");
      const unchanged = previous && appointmentBlocksSchedule(String(previous.status || "")) && previous.date === visit.date && previous.time === visit.time && previous.detail === visit.detail && previous.patient === visit.patient;
      const structured = currentStructured.get(Number(visit.id));
      const unchangedStructured = !previous && structured && structured.data_consulta === visit.date && String(structured.hora_consulta).slice(0, 5) === visit.time.slice(0, 5) && normalizeLookupValue(structured.paciente_nome_snapshot) === normalizeLookupValue(visit.patient) && normalizeLookupValue(`${structured.especialidade_snapshot} • ${structured.profissional_snapshot}`) === normalizeLookupValue(visit.detail) && appointmentBlocksSchedule(String(structured.status || ""));
      if (unchanged || unchangedStructured) continue;
      const [specialty, name] = visit.detail.split("•").map(part => part.trim());
      if (isAestheticSpecialty(specialty)) {
        if (isReturnVisit(visit)) throw new Error("RETURN_BOOKING_INVALID");
        aestheticState ??= (await readClinicState(request, undefined, currentRow, true, true))?.payload as PublicBookingState | undefined;
        if (!aestheticState) throw new Error("AGENDA_BOOKING_INVALID");
        const professional = aestheticState.professionals?.find(item => item.active && item.name === name &&
          mergeProfessionalSpecialties(item.specialty).split("•").some(isAestheticSpecialty));
        const original = previous ?? (replaced?.aestheticService ? replaced : undefined);
        const recorded = original?.aestheticService && original.detail === visit.detail && original.patient === visit.patient;
        if (recorded) {
          if (visit.aestheticService !== original.aestheticService || visit.aestheticServiceId !== original.aestheticServiceId || visit.aestheticDuration !== original.aestheticDuration || visit.price !== original.price) {
            throw new Error("BOOKING_PRICE_CHANGED");
          }
        } else {
          const id = (professional as { id?: number } | undefined)?.id;
          const service = id === undefined ? undefined : aestheticServices(aestheticState.configItems?.["Especialidades"] ?? [], id, true)
            .find(item => item.name === visit.aestheticService && aestheticServiceKey(item) === (visit.aestheticServiceId ?? visit.aestheticService));
          const amount = service && aestheticServicePrice(service, aestheticState.pricingRules ?? [], String(visit.plan ?? ""), visit.date, name);
          if (!service || !Number.isFinite(amount) || visit.price !== amount || visit.aestheticDuration !== service.minutes) {
            throw new Error("BOOKING_PRICE_CHANGED");
          }
        }
        const appointments = (aestheticState.appointments ?? []).filter(item =>
          item !== previous && (!original || medicalRecordStorageKey(item) !== medicalRecordStorageKey(original as PublicBookingAppointment)));
        if (!agendaSlotAvailable({ ...aestheticState, appointments }, visit)) throw new Error("AGENDA_SLOT_UNAVAILABLE");
      }
      if (bookingPatientConflict({ ...currentPayload, ...incomingPayload } as PublicBookingState, visit, incomingVisits)) throw new Error("PATIENT_BOOKING_CONFLICT");
    }
    const visitKeys = new Map(incomingVisits.map(item => [returnConsultationKey(item), item]));
    for (const visit of incomingVisits) {
      if (!isReturnVisit(visit) || !appointmentBlocksSchedule(visit.status)) continue;
      const previous = originals.get(visit.id != null ? `id:${visit.id}` : legacyKey(visit));
      const unchangedBooking = previous && isReturnVisit(previous) && appointmentBlocksSchedule(String(previous.status || "")) &&
        previous.date === visit.date && previous.time === visit.time && previous.patient === visit.patient &&
        previous.detail === visit.detail && previous.returnReferenceKey === visit.returnReferenceKey &&
        previous.lateReturnJustification === visit.lateReturnJustification;
      if (unchangedBooking) continue;
      // Structured visits can predate the saved snapshot and arrive on its first write.
      if (!previous && visit.id != null && currentDates.get(Number(visit.id)) === visit.date && !visit.lateReturnJustification) {
        const structured = await db.prepare("SELECT hora_consulta, eh_retorno, tipo_consulta FROM consultas WHERE id = ?")
          .bind(Number(visit.id)).first<{ hora_consulta: string; eh_retorno: boolean; tipo_consulta: string }>();
        if (structured?.hora_consulta.slice(0, 5) === visit.time.slice(0, 5) &&
            (structured.eh_retorno || isReturnVisit({ consultationType: structured.tipo_consulta }))) continue;
      }
      const origin = typeof visit.returnReferenceKey === "string"
        ? visitKeys.get(visit.returnReferenceKey)
        : returnOrigin(incomingVisits, visit, sameScheduledReturnCare);
      if (!origin || origin === visit || isReturnVisit(origin) || !sameScheduledReturnCare(origin, visit)) {
        throw new Error("RETURN_BOOKING_INVALID");
      }
      const originId = Number(origin.id);
      const storedOrigin = originals.get(origin.id != null ? `id:${origin.id}` : legacyKey(origin));
      const originDate = String(currentDates.get(originId) ?? storedOrigin?.date ?? "");
      const originStatus = currentStatuses.get(originId) ?? String(storedOrigin?.status ?? "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(originDate) || normalizeAppointmentWorkflowStatus(originStatus) !== "Finalizada") {
        throw new Error("RETURN_BOOKING_INVALID");
      }
      if (isInReturnWindow(originDate, visit.date)) {
        delete visit.lateReturnJustification;
        delete visit.doctorAuthorizedReturn;
        continue;
      }
      const approved = (currentPayload as PublicBookingState).doctorReturnAuthorizations?.[returnConsultationKey(origin)];
      if (!canApprovePortalReturn(user.role) && !(canRequestPortalReturn(user.role) && approved)) {
        throw new Error("LATE_RETURN_APPROVAL_REQUIRED");
      }
      if (approved || canApprovePortalReturn(user.role)) visit.doctorAuthorizedReturn = true;
      const justification = approved
        ? approved.reason?.trim() || "Autorização registrada na auditoria em Consultas e agenda."
        : typeof visit.lateReturnJustification === "string" ? visit.lateReturnJustification.trim() : "";
      if (visit.date <= returnWindow(originDate).lastDate || !justification || justification.length > 1000 ||
          !roleCanScheduleAppointments({ role: user.role, active: true, clinicFunction: undefined }) ||
          returnBenefitTaken(incomingVisits, origin, sameScheduledReturnCare, item => item === visit)) {
        throw new Error("LATE_RETURN_CONFIRMATION_REQUIRED");
      }
      visit.lateReturnJustification = justification;
      newLateReturnAudits.push(lateReturnAudit(visit, justification, user, new Date()));
    }
    const canceledAt = Date.now();
    for (const appointment of appointments) {
      if (!isReturnVisit(appointment)) continue;
      const previous = originals.get(appointment.id != null ? `id:${appointment.id}` : legacyKey(appointment));
      const previousStatus = currentStatuses.get(Number(appointment.id)) ?? String(previous?.status || "");
      if (previous?.returnForfeited === true || normalizeAppointmentWorkflowStatus(previousStatus) === "Faltou" ||
          normalizeAppointmentWorkflowStatus(String(appointment.status || "")) === "Faltou") {
        appointment.returnForfeited = true;
        continue;
      }
      if (!isPatientCancellation(String(appointment.status || ""))) continue;
      if (isAppointmentCanceled(previousStatus)) {
        if (typeof previous?.returnForfeited === "boolean") appointment.returnForfeited = previous.returnForfeited;
        continue;
      }
      const previousSlot = previous ?? appointment;
      appointment.returnForfeited = returnCancellationIsLate(
        String(previousSlot.date || ""), String(previousSlot.time || ""), canceledAt,
        readPortalAppointmentNoticeHours(previousSlot.publicBooking === true ? currentPayload.clinicDetails : undefined),
      );
    }
    for (const appointment of appointments) {
      if (!isAppointmentCanceled(String(appointment.status || ""))) continue;
      const status = currentStatuses.get(Number(appointment.id)) ?? snapshotStatuses.get(legacyKey(appointment));
      if (status && !isAppointmentCanceled(status) && !canCancelAppointment(status, user.role)) {
        throw new Error("APPOINTMENT_CANCELLATION_DENIED");
      }
    }
  }
  if (patientSnapshotVersion === undefined && Array.isArray(incomingPayload.patients)) {
    const originals = await loadRegisteredPatients(database(), currentPayload, true);
    const patients = incomingPayload.patients.filter((patient): patient is PersistablePatient =>
      Boolean(patient && typeof patient === "object" && typeof patient.name === "string"),
    ).map(patient => {
      const original = originals.find(item => patient.id && item.id ? patient.id === item.id :
        normalizeLookupValue(patient.name) === normalizeLookupValue(item.name));
      return { ...patient, createdAt: original ? original.createdAt : new Date().toISOString() };
    });
    incomingPayload.patients = await assignPatientRegistrationNumbers(database(), patients);
  }
  const historicalFinalizations = new Set<number>();
  const previousAppointments = Array.isArray(currentPayload.appointments)
    ? currentPayload.appointments.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    : [];
  const previousAudits = new Set((Array.isArray(currentPayload.medicalAudits) ? currentPayload.medicalAudits : []).map(item => item?.id));
  const historicalAudits = (Array.isArray(incomingPayload.medicalAudits) ? incomingPayload.medicalAudits : [])
    .filter(item => item?.action === "Recomposição histórica e encerramento da consulta pelo Master" && !previousAudits.has(item.id));
  for (const audit of historicalAudits) {
    const appointment = appointments?.find(item => {
      const identity = {
        id: typeof item.id === "number" ? item.id : undefined,
        date: String(item.date || ""), time: String(item.time || ""),
        patient: String(item.patient || ""), detail: String(item.detail || ""),
      };
      return medicalRecordStorageKey(identity) === audit.consultationKey;
    });
    if (!appointment || appointment.status !== "Finalizada") throw new Error("HISTORICAL_FINALIZATION_DENIED");
    const identity = {
      id: typeof appointment.id === "number" ? appointment.id : undefined,
      date: String(appointment.date || ""), time: String(appointment.time || ""),
      patient: String(appointment.patient || ""), detail: String(appointment.detail || ""),
    };
    const previous = previousAppointments.find(item => identity.id !== undefined
      ? Number(item.id) === identity.id
      : item.date === identity.date && item.time === identity.time && item.patient === identity.patient && item.detail === identity.detail);
    const originalDate = currentDates.get(Number(identity.id)) ?? previous?.date;
    const structuredStatus = currentStatuses.get(Number(identity.id));
    const alreadyFinalizedInDatabase = normalizeAppointmentWorkflowStatus(String(structuredStatus || "")) === "Finalizada";
    const originalStatus = alreadyFinalizedInDatabase ? previous?.status : structuredStatus ?? previous?.status;
    const notes = { ...currentPayload.savedMedicalNotes as Record<string, string>, ...incomingPayload.savedMedicalNotes as Record<string, string> };
    if (originalDate !== identity.date || !mayFinalizeHistoricalConsultation(user.role, identity.date, normalizeAppointmentWorkflowStatus(String(originalStatus || ""))) ||
        !medicalRecordHasContent(readMedicalRecordEntry(notes, identity) || "")) {
      throw new Error("HISTORICAL_FINALIZATION_DENIED");
    }
    if (identity.id !== undefined && currentStatuses.has(identity.id)) historicalFinalizations.add(identity.id);
  }
  const mergedPayload = mergeClinicStatePayload(currentPayload, incomingPayload);
  const marketingAudits = (currentPayload.administrativeAudits as Record<string, unknown[]> | undefined)?.["Exportações de Marketing"];
  if (marketingAudits) mergedPayload.administrativeAudits = {
    ...(mergedPayload.administrativeAudits as Record<string, unknown[]> | undefined), "Exportações de Marketing": marketingAudits,
  };
  if (newLateReturnAudits.length) {
    const previousAudits = Array.isArray(currentPayload.lateReturnAudits) ? currentPayload.lateReturnAudits : [];
    mergedPayload.lateReturnAudits = [...newLateReturnAudits, ...previousAudits];
  }
  const serialized = JSON.stringify(mergedPayload);
  if (serialized.length > clinicSnapshotCharacterLimit()) throw new Error("STATE_TOO_LARGE");
  for (const id of historicalFinalizations) {
    const previousStatus = currentStatuses.get(id) || "";
    if (isAppointmentAnnulled(previousStatus)) throw new Error("HISTORICAL_FINALIZATION_DENIED");
    if (normalizeAppointmentWorkflowStatus(previousStatus) === "Finalizada") continue;
    const confirmed = await db.prepare(
      "UPDATE consultas SET status = ?, updated_at = ? WHERE id = ? AND status = ? RETURNING id",
    ).bind("Finalizada", new Date().toISOString(), id, currentStatuses.get(id)).all<{ id: number }>();
    if (!confirmed.results.length) throw new Error("HISTORICAL_FINALIZATION_DENIED");
  }
  // Confirm the structured cancellation before recording it in the snapshot and audit trail.
  for (const appointment of persistedAppointments) {
    const id = Number(appointment.id);
    const status = String(appointment.status || "");
    const previousStatus = currentStatuses.get(id);
    if (!previousStatus || isAppointmentCanceled(previousStatus) || !isAppointmentCanceled(status)) continue;
    const changed = await db.prepare(
      "UPDATE consultas SET status = ?, updated_at = ? WHERE id = ? AND status = ? RETURNING id",
    ).bind(status, new Date().toISOString(), id, previousStatus).all<{ id: number }>();
    if (!changed.results.length) throw new Error("APPOINTMENT_CANCELLATION_DENIED");
  }
  let confirmedVersion: string | null = currentRow?.updated_at ?? null;
  if (!Array.isArray(appointments) && currentRow?.payload && serialized === currentRow.payload) {
    // No data changed; the snapshot was already read and validated in this request.
  } else if (patientSnapshotVersion !== undefined) {
    confirmedVersion = await savePatientSnapshot(db, serialized, patientSnapshotVersion, user.id);
  } else {
    confirmedVersion = await savePatientSnapshot(db, serialized, currentRow?.updated_at ?? null, user.id);
    const confirmedRow = await db
      .prepare("SELECT payload FROM clinic_state WHERE state_key = 'main'")
      .first<{ payload: string }>();
    if (!confirmedRow?.payload) throw new Error("STATE_WRITE_NOT_CONFIRMED");
    let confirmedPayload: Record<string, unknown>;
    try {
      confirmedPayload = JSON.parse(confirmedRow.payload) as Record<string, unknown>;
    } catch {
      throw new Error("STATE_WRITE_NOT_CONFIRMED");
    }
    if (!clinicStateConfirmsClinicalWrite(confirmedPayload, incomingPayload)) {
      throw new Error("STATE_WRITE_NOT_CONFIRMED");
    }
  }
  if (Array.isArray(appointments)) {
    const now = new Date().toISOString();
    const statements = [];
    for (const appointment of persistedAppointments) {
      const id = Number(appointment.id);
      const currentStatusValue = currentStatuses.get(id);
      if (!currentStatusValue || historicalFinalizations.has(id) || returnCorrections.some(item => item.key === `consulta-id::${id}`)) continue;

      const requestedStatus = String(appointment.status || "Agendada");
      if (isAppointmentCanceled(requestedStatus)) continue;
      if (isAppointmentCanceled(currentStatusValue) && normalizeAppointmentWorkflowStatus(requestedStatus) !== "Agendada") continue;
      if (isAppointmentCareLocked(currentStatusValue)) {
        const currentStatus = normalizeLookupValue(currentStatusValue);
        const requestedFinalization = normalizeLookupValue(requestedStatus);
        const mayFinishAttendance = currentStatus.includes("em atendimento") && (
          requestedFinalization.includes("finaliz") ||
          requestedFinalization.includes("realiz") ||
          requestedFinalization === "atendido"
        );
        if (!consultationFieldsChanged(currentStructured.get(id), {
          status: mayFinishAttendance ? requestedStatus : currentStatusValue,
          forma_pagamento: appointment.paymentMethod || null,
          status_financeiro: appointment.paid ? "Pago" : "Pendente",
        })) continue;
        statements.push(db
          .prepare(
            `UPDATE consultas
                SET status = ?, forma_pagamento = ?, status_financeiro = ?, updated_at = ?
              WHERE id = ? AND status = ?`,
          )
          .bind(
            mayFinishAttendance ? requestedStatus : currentStatusValue,
            appointment.paymentMethod || null,
            appointment.paid ? "Pago" : "Pendente",
            now,
            id,
            currentStatusValue,
          ));
        continue;
      }

      const detail = String(appointment.detail || "");
      const detailParts = detail.split("•").map(part => part.trim()).filter(Boolean);
      const specialty = detailParts[0] || "Especialidade não informada";
      const professional = detailParts.at(-1) || "Profissional não informado";
      if (!consultationFieldsChanged(currentStructured.get(id), {
        data_consulta: appointment.date, hora_consulta: appointment.time,
        paciente_nome_snapshot: appointment.patient, especialidade_snapshot: specialty,
        profissional_snapshot: professional, tipo_convenio: appointment.plan || "Particular",
        tipo_consulta: appointment.consultationType || "Consulta", modalidade: appointment.modality || "Presencial",
        eh_retorno: appointment.consultationType === "Retorno" ? 1 : 0, valor: Number(appointment.price || 0),
        status: requestedStatus, forma_pagamento: appointment.paymentMethod || null,
        status_financeiro: appointment.paid ? "Pago" : "Pendente",
      })) continue;
      statements.push(db
        .prepare(
          `UPDATE consultas
              SET data_consulta = ?, hora_consulta = ?, paciente_nome_snapshot = ?,
                  especialidade_snapshot = ?, profissional_snapshot = ?, tipo_convenio = ?,
                  tipo_consulta = ?, modalidade = ?, eh_retorno = ?, valor = ?, status = ?,
                  forma_pagamento = ?, status_financeiro = ?, updated_at = ?
            WHERE id = ? AND status = ?`,
        )
        .bind(
          appointment.date,
          appointment.time,
          appointment.patient,
          specialty,
          professional,
          appointment.plan || "Particular",
          appointment.consultationType || "Consulta",
          appointment.modality || "Presencial",
          appointment.consultationType === "Retorno" ? 1 : 0,
          Number(appointment.price || 0),
          requestedStatus,
          appointment.paymentMethod || null,
          appointment.paid ? "Pago" : "Pendente",
          now,
          id,
          currentStatusValue,
        ));
    }
    if (statements.length) {
      await db.batch(statements);
    }
  }
  if (newLateReturnAudits.length && isAdministrativeRole(user.role)) onLateReturnAudits?.(newLateReturnAudits);
  onSavedVersion?.(confirmedVersion);
  return true;
}

async function saveClinicPatientAttempt(
  request: Request,
  patient: PersistablePatient,
  previousName?: string,
) {
  const user = await applicationUser(request);
  if (!user) return null;

  const row = await database()
    .prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'")
    .first<{ payload: string; updated_at: string }>();
  let currentPayload: Record<string, unknown> = {};
  if (row) {
    try {
      const parsed = JSON.parse(row.payload) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("PATIENT_STATE_INVALID");
      currentPayload = parsed as Record<string, unknown>;
    } catch {
      throw new Error("PATIENT_STATE_INVALID");
    }
  }

  const db = database();
  const currentPatients = await loadRegisteredPatients(db, currentPayload, false);
  const sameName = currentPatients.find(item =>
    normalizeLookupValue(item.name) === normalizeLookupValue(previousName || patient.name));
  let existingPatient = patient.id
    ? currentPatients.find(item => "id" in item && item.id === patient.id)
    : sameName;
  if (!existingPatient && previousName && sameName && !sameName.id) existingPatient = sameName;
  if (!previousName && sameName && !existingPatient) throw new Error("PATIENT_ALREADY_EXISTS");
  if (previousName && !existingPatient) {
    const tables = await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('pacientes', 'consultas', 'profissionais')")
      .all<{ name: string }>().catch(() => ({ results: [] }));
    if (tables.results.some(table => table.name === "pacientes") || !(globalThis as VivaclinRuntime).__VIVACLIN_ENV__?.DB) {
      const allPatients = await loadRegisteredPatients(db, currentPayload, true);
      existingPatient = allPatients.find(item => patient.id ? item.id === patient.id : normalizeLookupValue(item.name) === normalizeLookupValue(previousName));
    }
    if (!existingPatient) throw new Error("PATIENT_NOT_FOUND");
  }
  if (currentPatients.some(item => item !== existingPatient &&
    normalizeLookupValue(item.name) === normalizeLookupValue(patient.name) &&
    normalizeLookupValue(item.name) !== normalizeLookupValue(previousName))) {
    throw new Error("PATIENT_ALREADY_EXISTS");
  }
  const checkedPatient = { ...patient,
    createdAt: existingPatient ? existingPatient.createdAt : new Date().toISOString(),
    id: (existingPatient && "id" in existingPatient && typeof existingPatient.id === "string" ? existingPatient.id : undefined) || patient.id || crypto.randomUUID() };
  const [confirmedPatient] = await assignPatientRegistrationNumbers(db, [checkedPatient], existingPatient);
  const patients = upsertPatientByName(currentPatients, confirmedPatient, previousName);
  const incomingPayload: Record<string, unknown> = { patients };

  if (previousName && normalizeLookupValue(previousName) !== normalizeLookupValue(patient.name)) {
    const currentAppointments = Array.isArray(currentPayload.appointments)
      ? currentPayload.appointments.filter((item): item is Record<string, unknown> =>
          Boolean(item && typeof item === "object")
        )
      : [];
    // Convert legacy name-based clinical keys before the displayed name changes.
    for (const field of ["savedMedicalNotes", "medicalEvolutions", "medicalPrescriptions"] as const) {
      const entries = currentPayload[field];
      if (entries && typeof entries === "object" && !Array.isArray(entries)) {
        const migrated = migrateMedicalRecordEntriesToStableKeys(
          entries as Record<string, unknown>,
          currentAppointments.map(appointment => ({
            id: typeof appointment.id === "number" ? appointment.id : undefined,
            date: String(appointment.date || ""),
            time: String(appointment.time || ""),
            patient: String(appointment.patient || ""),
            detail: String(appointment.detail || ""),
          })),
        );
        for (const appointment of currentAppointments) {
          if (typeof appointment.id === "number" || normalizeLookupValue(appointment.patient) !== normalizeLookupValue(previousName)) continue;
          const oldIdentity = { date: String(appointment.date || ""), time: String(appointment.time || ""), patient: String(appointment.patient || ""), detail: String(appointment.detail || "") };
          const oldKey = legacyMedicalRecordStorageKey(oldIdentity);
          if (Object.prototype.hasOwnProperty.call(migrated, oldKey)) {
            migrated[legacyMedicalRecordStorageKey({ ...oldIdentity, patient: confirmedPatient.name })] = migrated[oldKey];
          }
        }
        incomingPayload[field] = migrated;
      }
    }
    let appointmentChanged = false;
    const appointments = currentAppointments.map(appointment => {
      if (appointment.patientId ? appointment.patientId !== confirmedPatient.id : normalizeLookupValue(appointment.patient) !== normalizeLookupValue(previousName)) return appointment;
      appointmentChanged = true;
      return {
        ...appointment,
        patient: patient.name,
        patientId: confirmedPatient.id,
        initials: patient.name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toLocaleUpperCase("pt-BR"),
      };
    });
    if (appointmentChanged) incomingPayload.appointments = appointments;
  }

  const saved = await writeClinicState(request, incomingPayload, row?.updated_at ?? null);
  return saved ? { patient: confirmedPatient } : null;
}

export async function upsertClinicPatient(request: Request, patient: PersistablePatient, previousName?: string) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      return await saveClinicPatientAttempt(request, patient, previousName);
    } catch (error) {
      if (!(error instanceof Error) || error.message !== "PATIENT_STATE_WRITE_CONFLICT" || attempt === 3) throw error;
    }
  }
  throw new Error("PATIENT_STATE_WRITE_CONFLICT");
}

type ScheduledAppointmentDeletionTarget = {
  id?: number;
  date: string;
  time: string;
  patient: string;
  detail: string;
};

export async function deleteScheduledAppointment(request: Request, target: ScheduledAppointmentDeletionTarget) {
  const user = await applicationUser(request);
  if (!user) return null;
  const mayDeleteSchedule = roleCanScheduleAppointments({ role: user.role, active: true });
  if (!mayDeleteSchedule && user.role !== "Profissional") return { deleted: false, error: "FORBIDDEN" };
  const db = database();
  const hasValidId = Number.isInteger(target.id) && Number(target.id) > 0;
  let current: { id: number; status: string } | null = null;
  if (hasValidId) {
    try {
      current = await db
        .prepare("SELECT id, status FROM consultas WHERE id = ?")
        .bind(Number(target.id))
        .first<{ id: number; status: string }>();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const optionalStructuredTableMissing = message.includes("no such table") ||
        message === "SUPABASE_SCHEMA_MISSING";
      if (!optionalStructuredTableMissing) throw error;
    }
  }

  const stateRow = await db
    .prepare("SELECT payload, updated_at FROM clinic_state WHERE state_key = 'main'")
    .first<{ payload: string; updated_at: string }>();
  const statePayload = stateRow?.payload ? JSON.parse(stateRow.payload) as Record<string, unknown> : {};
  if (invoiceIncludesConsultation(statePayload, medicalRecordStorageKey(target), target)) {
    return { deleted: false, error: "LOCKED" };
  }

  type PersistedAppointment = { id?: number; date?: string; time?: string; patient?: string; detail?: string; status?: string };
  const persistedAppointments = Array.isArray(statePayload.appointments)
    ? statePayload.appointments.filter((item): item is PersistedAppointment => Boolean(item && typeof item === "object"))
    : [];
  const matchesTarget = (appointment: PersistedAppointment) => {
    if (hasValidId && Number(appointment.id) === Number(target.id)) return true;
    return Boolean(target.date && target.time && target.patient && target.detail) &&
      appointment.date === target.date &&
      String(appointment.time || "").slice(0, 5) === target.time.slice(0, 5) &&
      normalizeLookupValue(String(appointment.patient || "")) === normalizeLookupValue(target.patient) &&
      normalizeLookupValue(String(appointment.detail || "")) === normalizeLookupValue(target.detail);
  };
  const persistedMatches = persistedAppointments.filter(matchesTarget);
  if (!mayDeleteSchedule) {
    const state = await readClinicState(request, undefined, stateRow ?? null);
    const professionals = state?.payload?.professionals;
    const doctor = externalConsultationDoctor(Array.isArray(professionals) ? professionals : [], {
      name: user.name, email: user.username,
    });
    const matching = invoiceAppointments(state?.payload ?? {}).filter(matchesTarget);
    if (!doctor || matching.length !== 1 || !isExternalConsultation(matching[0]) ||
        !externalDoctorMatches(doctor, responsibleDoctor(matching[0]), Array.isArray(professionals) ? professionals : [])) {
      return { deleted: false, error: "FORBIDDEN" };
    }
  }


  if (current && isAppointmentCareLocked(current.status)) return { deleted: false, error: "LOCKED" };
  if (persistedMatches.some(appointment => isAppointmentCareLocked(String(appointment.status || "")))) {
    return { deleted: false, error: "LOCKED" };
  }

  let deleted = false;
  if (current) {
    const confirmed = await db.prepare("UPDATE consultas SET status = ?, updated_at = ? WHERE id = ? AND status = ? RETURNING id")
      .bind("Excluída", new Date().toISOString(), current.id, current.status).all<{ id: number }>();
    if (confirmed.results.length !== 1) return { deleted: false, error: "LOCKED" };
    deleted = true;
  }
  if (persistedMatches.length) {
    statePayload.appointments = persistedAppointments.filter(appointment => !matchesTarget(appointment));
    await savePatientSnapshot(db, JSON.stringify(statePayload), stateRow?.updated_at ?? null, user.id);
    deleted = true;
  }
  return deleted ? { deleted: true } : { deleted: false, error: "NOT_FOUND" };
}

export async function updateUserAccess(
  request: Request,
  email: string,
  changes: { active?: boolean; role?: AuthenticatedUser["role"] },
) {
  const actor = await applicationUser(request);
  if (!actor || !isAdministrativeRole(actor.role)) return null;
  const target = await database()
    .prepare("SELECT id, role FROM auth_users WHERE username = ?")
    .bind(email.trim().toLocaleLowerCase("pt-BR"))
    .first<{ id: number; role: AuthenticatedUser["role"] }>();
  if (!target) return { updated: false };

  const role = changes.role ?? target.role;
  const active = changes.active === undefined ? null : changes.active ? 1 : 0;
  const db = database();
  const statements = [
    active === null
      ? db.prepare("UPDATE auth_users SET role = ?, updated_at = ? WHERE id = ?").bind(role, new Date().toISOString(), target.id)
      : db.prepare("UPDATE auth_users SET role = ?, active = ?, updated_at = ? WHERE id = ?").bind(role, active, new Date().toISOString(), target.id),
  ];
  if (active === 0) statements.push(db.prepare("DELETE FROM auth_sessions WHERE user_id = ?").bind(target.id));
  await db.batch(statements);
  return { updated: true };
}

function validEmail(email: string) {
  return email.trim().length <= 254
    && /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(email.trim())
    && !email.trim().toLocaleLowerCase("pt-BR").endsWith(".local");
}

function generateProvisionalPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = crypto.getRandomValues(new Uint8Array(14));
  return Array.from(bytes, value => alphabet[value % alphabet.length]).join("");
}

export async function createUserAccount(
  request: Request,
  input: { name: string; email: string; role: AuthenticatedUser["role"] },
) {
  const actor = await applicationUser(request);
  if (!actor || !isAdministrativeRole(actor.role)) return null;
  const name = input.name.trim();
  const email = input.email.trim().toLocaleLowerCase("pt-BR");
  if (!name || name.length > 120 || !validEmail(email)) return { updated: false, error: "INVALID_DATA" };
  const existing = await userByUsername(email);
  if (existing) return { updated: false, error: "EMAIL_IN_USE" };

  const salt = bytesToBase64(crypto.getRandomValues(new Uint8Array(16)));
  const provisionalPassword = generateProvisionalPassword();
  const hash = await passwordHash(provisionalPassword, salt);
  const now = new Date().toISOString();
  try {
    await database()
      .prepare(
        `INSERT INTO auth_users
          (username, display_name, role, active, password_hash, password_salt,
           must_change_password, created_at, updated_at)
         VALUES (?, ?, ?, 1, ?, ?, 1, ?, ?)`,
      )
      .bind(email, name, input.role, hash, salt, now, now)
      .run();
  } catch (error) {
    // Dois cliques ou duas abas podem passar pela consulta inicial ao mesmo
    // tempo. Confirme o cadastro antes de classificar a falha como indisponibilidade.
    if (await userByUsername(email)) return { updated: false, error: "EMAIL_IN_USE" };
    throw error;
  }
  return { updated: true, provisionalPassword };
}

export async function resetUserPassword(request: Request, emailInput: string) {
  const actor = await applicationUser(request);
  if (!actor || !isAdministrativeRole(actor.role)) return null;
  const email = normalizeAuthUsername(emailInput);
  const target = await userByUsername(email);
  if (!target) return { updated: false, error: "NOT_FOUND" };
  if (!target.active) return { updated: false, error: "INACTIVE_USER" };

  const provisionalPassword = generateProvisionalPassword();
  const salt = bytesToBase64(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await passwordHash(provisionalPassword, salt);
  const now = new Date().toISOString();
  const db = database();
  await db.batch([
    db.prepare(
      "UPDATE auth_users SET password_hash = ?, password_salt = ?, must_change_password = 1, updated_at = ? WHERE id = ?",
    ).bind(hash, salt, now, target.id),
    db.prepare("DELETE FROM auth_sessions WHERE user_id = ?").bind(target.id),
    db.prepare("DELETE FROM first_access_codes WHERE user_id = ?").bind(target.id),
  ]);

  const updatedTarget = await userByUsername(target.username);
  if (!updatedTarget || !updatedTarget.active || !updatedTarget.must_change_password) {
    return { updated: false, error: "RESET_NOT_APPLIED" };
  }
  const verificationHash = await passwordHash(provisionalPassword, updatedTarget.password_salt);
  if (!safeEqual(verificationHash, updatedTarget.password_hash)) {
    return { updated: false, error: "RESET_NOT_APPLIED" };
  }

  return { updated: true, provisionalPassword, login: updatedTarget.username };
}

export async function editUserAccount(
  request: Request,
  originalEmail: string,
  input: { name: string; email: string; role: AuthenticatedUser["role"] },
) {
  const actor = await applicationUser(request);
  if (!actor || !isAdministrativeRole(actor.role)) return null;
  const name = input.name.trim();
  const email = input.email.trim().toLocaleLowerCase("pt-BR");
  if (!name || name.length > 120 || !validEmail(email)) return { updated: false, error: "INVALID_DATA" };

  const target = await userByUsername(originalEmail);
  if (!target) return { updated: false, error: "NOT_FOUND" };
  if (email !== target.username && await userByUsername(email)) {
    return { updated: false, error: "EMAIL_IN_USE" };
  }
  await database()
    .prepare(
      `UPDATE auth_users
          SET username = ?, display_name = ?, role = ?, updated_at = ?
        WHERE id = ?`,
    )
    .bind(email, name, input.role, new Date().toISOString(), target.id)
    .run();
  return { updated: true };
}
