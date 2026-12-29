export type PersistablePatient = {
  id?: string;
  name: string;
  [key: string]: unknown;
};

type PatientSaveResponse<T extends PersistablePatient> = {
  patient?: T;
  error?: string;
  retryable?: boolean;
};

type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

class PatientSaveAttemptError extends Error {
  constructor(message: string, readonly retryable: boolean) {
    super(message);
  }
}

const normalizePatientName = (value: unknown) => String(value ?? "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .trim()
  .replace(/\s+/g, " ")
  .toLocaleLowerCase("pt-BR");

export function upsertPatientByName<T extends PersistablePatient>(
  currentPatients: T[],
  patient: T,
  previousName?: string,
) {
  const targetName = normalizePatientName(previousName || patient.name);
  const patientName = normalizePatientName(patient.name);
  let replaced = false;
  const nextPatients = currentPatients
    .filter(current => {
      const currentName = normalizePatientName(current.name);
      if (patient.id && current.id === patient.id) return true;
      if (currentName === targetName) return true;
      return currentName !== patientName;
    })
    .map(current => {
      if (patient.id && current.id ? current.id !== patient.id : normalizePatientName(current.name) !== targetName) return current;
      replaced = true;
      return patient;
    });

  return replaced ? nextPatients : [...nextPatients, patient];
}

const retryableStatus = (status: number) =>
  [408, 425, 429, 500, 502, 503, 504].includes(status);

const defaultSleep = (milliseconds: number) =>
  new Promise<void>(resolve => globalThis.setTimeout(resolve, milliseconds));

export async function savePatientWithRetry<T extends PersistablePatient>({
  patient,
  previousName,
  attempts = 3,
  timeoutMs = 12_000,
  fetcher = globalThis.fetch.bind(globalThis),
  sleep = defaultSleep,
}: {
  patient: T;
  previousName?: string;
  attempts?: number;
  timeoutMs?: number;
  fetcher?: FetchLike;
  sleep?: (milliseconds: number) => Promise<void>;
}) {
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const controller = new AbortController();
    const timeout = globalThis.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetcher("/api/patients/manage", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patient, ...(previousName ? { previousName } : {}) }),
        signal: controller.signal,
      });
      const result = await response.json().catch(() => null) as PatientSaveResponse<T> | null;
      if (response.ok && result?.patient) return result.patient;
      if (response.status === 401) {
        throw new PatientSaveAttemptError("Sua sessão expirou. Entre novamente no sistema e tente salvar o paciente.", false);
      }
      const failure = new PatientSaveAttemptError(
        result?.error || "Não foi possível salvar o paciente.",
        result?.retryable !== false && retryableStatus(response.status),
      );
      if (!failure.retryable || attempt === attempts) throw failure;
      lastError = failure;
    } catch (error) {
      if (error instanceof PatientSaveAttemptError && !error.retryable) throw error;
      lastError = error;
      if (attempt === attempts) break;
    } finally {
      globalThis.clearTimeout(timeout);
    }
    await sleep(attempt === 1 ? 350 : 900);
  }

  if (lastError instanceof Error && !/fetch|network|abort/i.test(lastError.message)) {
    throw lastError;
  }
  throw new Error("A conexão oscilou e o cadastro ainda não foi confirmado. Os dados continuam no formulário; aguarde alguns segundos e tente salvar novamente.");
}
