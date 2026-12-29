export type PreparedStatementLike = {
  bind(...values: unknown[]): PreparedStatementLike;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
};

export type DatabaseLike = {
  readonly supportsStructuredWriteDiff?: boolean;
  readPortalReturnProjection?(): Promise<unknown>;
  readClinicSnapshotForProjection?(): Promise<ClinicSnapshot | null>;
  prepare(query: string): PreparedStatementLike;
  batch(statements: PreparedStatementLike[]): Promise<unknown[]>;
};

type JsonRecord = Record<string, unknown>;
type ClinicSnapshot = { payload: string; updated_at: string };

const BACKUP_TABLES = new Set([
  "auth_users",
  "auth_sessions",
  "password_recovery_codes",
  "first_access_codes",
  "clinic_state",
  "privacy_requests",
  "patient_portal_accounts",
  "patient_portal_sessions",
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
]);

function normalizedSql(query: string) {
  return query.replace(/\s+/g, " ").trim().replace(/;$/, "").toLowerCase();
}

function numberValue(value: unknown) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error("SUPABASE_INVALID_NUMBER");
  return number;
}

class SupabaseStatement implements PreparedStatementLike {
  constructor(
    private readonly database: SupabaseDatabase,
    private readonly query: string,
    private readonly values: unknown[] = [],
  ) {}

  bind(...values: unknown[]) {
    return new SupabaseStatement(this.database, this.query, values);
  }

  first<T>() {
    return this.database.first<T>(this.query, this.values);
  }

  all<T>() {
    return this.database.all<T>(this.query, this.values);
  }

  run() {
    return this.database.run(this.query, this.values);
  }
}

class SupabaseDatabase implements DatabaseLike {
  readonly supportsStructuredWriteDiff = true;
  private mainSnapshot: ClinicSnapshot | null = null;
  private productionSnapshot: { fingerprint: string; payload: string } | null = null;

  async readClinicSnapshotForProjection(): Promise<ClinicSnapshot | null> {
    if (this.productionProjectionCache) return this.readProductionProjectionSnapshot();
    const condition = { state_key: "eq.main" };
    const previous = this.localHomologation ? this.mainSnapshot : null;
    if (previous) {
      const version = await this.selectOne("clinic_state", "updated_at", condition);
      if (!version) {
        this.mainSnapshot = null;
        return null;
      }
      if (version.updated_at === previous.updated_at) return { ...previous };
    }
    const row = await this.selectOne("clinic_state", "payload,updated_at", condition) as ClinicSnapshot | null;
    if (this.localHomologation) {
      this.mainSnapshot = row && typeof row.payload === "string" &&
        typeof row.updated_at === "string" && row.updated_at.length > 0 && row.payload.length <= 8_000_000
        ? { ...row }
        : null;
    }
    return row;
  }

  private async readProductionProjectionSnapshot(): Promise<ClinicSnapshot | null> {
    const cached = this.productionSnapshot;
    try {
      const [row] = await this.request("rpc/vivaclin_clinic_state_cache_probe", {
        method: "POST",
        body: { known_fingerprint: cached?.fingerprint ?? null },
      });
      if (!row) {
        this.productionSnapshot = null;
        return null;
      }
      const { fingerprint, payload, updated_at } = row;
      if (typeof fingerprint !== "string" || !/^[a-f0-9]{64}$/.test(fingerprint) ||
          typeof updated_at !== "string" || !updated_at) {
        throw new Error("INVALID_PROJECTION_SNAPSHOT");
      }
      if (payload === null && cached?.fingerprint === fingerprint) {
        return { payload: cached.payload, updated_at };
      }
      if (typeof payload !== "string") throw new Error("INVALID_PROJECTION_PAYLOAD");
      this.productionSnapshot = payload.length <= 8_000_000 ? { fingerprint, payload } : null;
      return { payload, updated_at };
    } catch {
      this.productionSnapshot = null;
      return await this.selectOne("clinic_state", "payload,updated_at", { state_key: "eq.main" }) as ClinicSnapshot | null;
    }
  }

  async readPortalReturnProjection(): Promise<unknown> {
    const rows = await this.request("rpc/vivaclin_portal_return_projection", { method: "POST", body: {} });
    return rows[0]?.pending ?? {};
  }
  private readonly restUrl: string;
  private readonly serverKey: string;
  private readonly localHomologation: boolean;
  private readonly productionProjectionCache: boolean;

  constructor(
    projectUrl: string,
    serverKey: string,
  ) {
    let url: URL;
    try {
      url = new URL(projectUrl.trim());
    } catch {
      throw new Error("SUPABASE_URL_INVALID");
    }
    this.localHomologation = typeof process !== "undefined" && process.env.VIVACLIN_HOMOLOGACAO_LOCAL === "1";
    if (this.localHomologation) {
      if (process.env.VERCEL === "1" || url.protocol !== "http:" || url.hostname !== "127.0.0.1" ||
          !url.port || url.pathname !== "/" || url.username || url.password || url.search || url.hash) {
        throw new Error("HOMOLOGACAO_LOCAL_URL_INVALID");
      }
    } else if (url.protocol !== "https:") {
      throw new Error("SUPABASE_URL_INVALID");
    }
    this.productionProjectionCache = typeof process !== "undefined" &&
      process.env.VIVACLIN_CLINIC_STATE_CACHE === "1" && process.env.VERCEL === "1" &&
      process.env.VERCEL_ENV === "production" && !this.localHomologation &&
      url.href === "https://kklgqxxjygekzubfxkvz.supabase.co/";
    const normalizedKey = serverKey.trim();
    if (!normalizedKey || normalizedKey.startsWith("sb_publishable_")) {
      throw new Error("SUPABASE_AUTH_FAILED");
    }
    this.restUrl = `${url.toString().replace(/\/+$/, "")}/rest/v1`;
    this.serverKey = normalizedKey;
  }

  prepare(query: string) {
    return new SupabaseStatement(this, query);
  }

  async batch(statements: PreparedStatementLike[]) {
    const results: unknown[] = [];
    for (const statement of statements) results.push(await statement.run());
    return results;
  }

  private async request(
    table: string,
    options: {
      method?: "GET" | "POST" | "PATCH" | "DELETE";
      query?: Record<string, string>;
      body?: JsonRecord;
      prefer?: string;
    } = {},
  ) {
    const url = new URL(`${this.restUrl}/${table}`);
    Object.entries(options.query ?? {}).forEach(([key, value]) => {
      url.searchParams.set(key, value);
    });
    const headers: Record<string, string> = {
      apikey: this.serverKey,
      "Content-Type": "application/json",
      Accept: "application/json",
      Prefer: options.prefer ?? "return=representation",
    };
    // A chave legada service_role é um JWT. A nova chave sb_secret_ é opaca
    // e deve ser enviada apenas no cabeçalho apikey.
    if (!this.serverKey.startsWith("sb_secret_")) {
      headers.Authorization = `Bearer ${this.serverKey}`;
    }
    let response: Response;
    try {
      response = await fetch(url, {
        method: options.method ?? "GET",
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
        cache: "no-store",
        redirect: this.localHomologation || this.productionProjectionCache ? "error" : "follow",
      });
    } catch (error) {
      console.error("Supabase indisponível para a aplicação.", error);
      throw new Error("SUPABASE_UNREACHABLE");
    }
    if (!response.ok) {
      const detail = await response.text();
      console.error("Falha na consulta protegida ao Supabase.", response.status);
      if (detail.includes("42501") || /permission denied/i.test(detail)) {
        throw new Error("SUPABASE_PERMISSION_DENIED");
      }
      if (detail.includes("23514") && /auth_users_role_check/i.test(detail)) {
        throw new Error("SUPABASE_ROLE_CONSTRAINT");
      }
      if (response.status === 401 || response.status === 403) {
        throw new Error("SUPABASE_AUTH_FAILED");
      }
      if (
        response.status === 404 ||
        detail.includes("PGRST205") ||
        detail.includes("Could not find the table")
      ) {
        throw new Error("SUPABASE_SCHEMA_MISSING");
      }
      throw new Error("SUPABASE_QUERY_FAILED");
    }
    if (response.status === 204) return [];
    const text = await response.text();
    return text ? JSON.parse(text) as JsonRecord[] : [];
  }

  private async selectOne(
    table: string,
    select: string,
    filters: Record<string, string>,
  ) {
    const rows = await this.request(table, {
      query: { select, ...filters, limit: "1" },
    });
    return rows[0] ?? null;
  }

  private async selectAll(table: string) {
    const pageSize = 1_000;
    const rows: JsonRecord[] = [];
    let offset = 0;
    while (true) {
      const page = await this.request(table, {
        query: {
          select: "*",
          limit: String(pageSize),
          offset: String(offset),
        },
      });
      rows.push(...page);
      if (page.length < pageSize) return rows;
      offset += pageSize;
    }
  }

  private insert(table: string, body: JsonRecord, prefer = "return=minimal") {
    return this.request(table, { method: "POST", body, prefer });
  }

  private update(table: string, body: JsonRecord, filters: Record<string, string>) {
    return this.request(table, {
      method: "PATCH",
      query: filters,
      body,
      prefer: "return=minimal",
    });
  }

  private delete(table: string, filters: Record<string, string>) {
    return this.request(table, {
      method: "DELETE",
      query: filters,
      prefer: "return=minimal",
    });
  }

  async first<T>(query: string, values: unknown[]): Promise<T | null> {
    const sql = normalizedSql(query);

    if (sql.includes("from auth_users") && sql.includes("where username = ?")) {
      return await this.selectOne(
        "auth_users",
        "id,username,display_name,role,active,password_hash,password_salt,must_change_password",
        { username: `eq.${String(values[0])}` },
      ) as T | null;
    }

    if (sql.includes("from password_recovery_codes") && sql.includes("where id = ?")) {
      return await this.selectOne(
        "password_recovery_codes",
        "id,user_id,code_hash,expires_at,attempts,used_at",
        { id: `eq.${String(values[0])}` },
      ) as T | null;
    }

    if (sql.includes("from first_access_codes c") && sql.includes("join auth_users")) {
      const code = await this.selectOne(
        "first_access_codes",
        "id,user_id,code_hash,expires_at,attempts,used_at",
        { id: `eq.${String(values[0])}` },
      );
      if (!code) return null;
      const user = await this.selectOne(
        "auth_users",
        "id,username,display_name,role,active,password_hash,password_salt,must_change_password",
        { id: `eq.${String(code.user_id)}` },
      );
      if (!user) return null;
      return {
        ...code,
        ...user,
        verification_id: code.id,
        user_id: code.user_id,
      } as T;
    }

    if (sql.includes("from auth_sessions s") && sql.includes("join auth_users")) {
      const session = await this.selectOne(
        "auth_sessions",
        "id,user_id,expires_at",
        {
          id: `eq.${String(values[0])}`,
          expires_at: `gt.${numberValue(values[1])}`,
        },
      );
      if (!session) return null;
      return await this.selectOne(
        "auth_users",
        "id,username,display_name,role,active,must_change_password",
        { id: `eq.${String(session.user_id)}`, active: "eq.true" },
      ) as T | null;
    }

    if (sql.includes("from patient_portal_sessions s") && sql.includes("join patient_portal_accounts")) {
      const session = await this.selectOne(
        "patient_portal_sessions",
        "id,account_id,expires_at",
        { id: `eq.${String(values[0])}`, expires_at: `gt.${numberValue(values[1])}` },
      );
      if (!session) return null;
      return await this.selectOne(
        "patient_portal_accounts",
        "id,cpf,patient_name,birth_date,email,phone,password_hash,password_salt,active",
        { id: `eq.${String(session.account_id)}`, active: "eq.true" },
      ) as T | null;
    }

    if (sql === "update patient_portal_accounts set phone = ?, updated_at = ? where id = ? and active = 1 returning phone") {
      const rows = await this.request("patient_portal_accounts", {
        method: "PATCH",
        query: { id: `eq.${numberValue(values[2])}`, active: "eq.true", select: "phone" },
        body: { phone: values[0], updated_at: values[1] },
        prefer: "return=representation",
      });
      return ((rows as T[] | null)?.[0] ?? null);
    }

    if (sql.includes("from patient_portal_accounts") && sql.includes("where cpf = ?")) {
      const select = sql.startsWith("select id from")
        ? "id"
        : "id,cpf,patient_name,birth_date,email,phone,password_hash,password_salt,active";
      return await this.selectOne("patient_portal_accounts", select, { cpf: `eq.${String(values[0])}` }) as T | null;
    }

    if (sql.includes("'patient-registration'")) {
      const key = "patient-registration";
      if (sql.startsWith("select payload, updated_at from clinic_state")) {
        return await this.selectOne("clinic_state", "payload,updated_at", { state_key: `eq.${key}` }) as T | null;
      }
      const body = { payload: values[0], updated_at: values[1] };
      const rows = sql.startsWith("update clinic_state")
        ? await this.request("clinic_state", {
          method: "PATCH",
          query: { state_key: `eq.${key}`, updated_at: `eq.${String(values[2])}`, select: "state_key" },
          body,
        })
        : await this.request("clinic_state", {
          method: "POST",
          query: { on_conflict: "state_key", select: "state_key" },
          body: { state_key: key, ...body },
          prefer: "resolution=ignore-duplicates,return=representation",
        });
      return rows[0] as T ?? null;
    }

    if (sql === "select payload, updated_at from clinic_state where state_key = ?") {
      const key = String(values[0]);
      if (!/^external-consultations-(?:ledger|\d{4}-(?:0[1-9]|1[0-2]))$/.test(key)) return null;
      return await this.selectOne("clinic_state", "payload,updated_at", { state_key: `eq.${key}` }) as T | null;
    }

    const versionedStateKey = ["main", "appointment-doctor-corrections"].find(key =>
      sql.includes(`state_key = '${key}' and updated_at = ? returning state_key`) ||
      sql.includes(`values ('${key}', ?, ?, ?) on conflict(state_key) do nothing returning state_key`),
    );
    if (versionedStateKey) {
      if (versionedStateKey === "main") {
        this.mainSnapshot = null;
        this.productionSnapshot = null;
      }
      const body = { payload: values[0], updated_at: values[1], updated_by: values[2] == null ? null : numberValue(values[2]) };
      const rows = sql.startsWith("update clinic_state")
        ? await this.request("clinic_state", {
          method: "PATCH",
          query: { state_key: `eq.${versionedStateKey}`, updated_at: "eq." + String(values[3]), select: "state_key" },
          body,
        })
        : await this.request("clinic_state", {
          method: "POST",
          query: { on_conflict: "state_key", select: "state_key" },
          body: { state_key: versionedStateKey, ...body },
          prefer: "resolution=ignore-duplicates,return=representation",
        });
      return rows[0] as T ?? null;
    }

    if (sql.startsWith("select payload, updated_at from clinic_state where state_key = 'appointment-doctor-corrections'")) {
      return await this.selectOne("clinic_state", "payload,updated_at", { state_key: "eq.appointment-doctor-corrections" }) as T | null;
    }

    if (sql === "select updated_at from clinic_state where state_key = 'main'") {
      return await this.selectOne("clinic_state", "updated_at", { state_key: "eq.main" }) as T | null;
    }

    if (sql.includes("from clinic_state") && sql.includes("state_key = 'main'")) {
      return await this.selectOne(
        "clinic_state",
        "payload,updated_at",
        { state_key: "eq.main" },
      ) as T | null;
    }

    if (sql.includes("from consultas") && sql.includes("where id = ?")) {
      return await this.selectOne(
        "consultas",
        "id,status",
        { id: `eq.${numberValue(values[0])}` },
      ) as T | null;
    }

    throw new Error("SUPABASE_QUERY_NOT_SUPPORTED");
  }

  async all<T>(query: string, _values: unknown[]): Promise<{ results: T[] }> {
    const sql = normalizedSql(query);
    if (sql === "update consultas set data_consulta = ?, hora_consulta = ?, status = ?, updated_at = ? where id = ? and updated_at = ? returning id") {
      const [data_consulta, hora_consulta, status, updated_at, id, previousVersion] = _values;
      const rows = await this.request("consultas", {
        method: "PATCH", body: { data_consulta, hora_consulta, status, updated_at },
        query: { id: `eq.${numberValue(id)}`, updated_at: `eq.${String(previousVersion)}`, select: "id" },
      });
      return { results: rows as T[] };
    }
    if (sql === "update consultas set status = ?, updated_at = ? where id = ? and status = ? returning id") {
      const [status, updatedAt, id, previousStatus] = _values;
      const rows = await this.request("consultas", {
        method: "PATCH",
        body: { status, updated_at: updatedAt },
        query: { id: `eq.${numberValue(id)}`, status: `eq.${String(previousStatus)}`, select: "id" },
      });
      return { results: rows as T[] };
    }
    if (sql === "update consultas set data_consulta = ?, hora_consulta = ?, tipo_convenio = ?, valor = ?, status = ?, forma_pagamento = ?, status_financeiro = ?, updated_at = ? where id = ? and status = ? returning id") {
      const [data_consulta, hora_consulta, tipo_convenio, valor, status, forma_pagamento, status_financeiro, updated_at, id, previousStatus] = _values;
      const rows = await this.request("consultas", {
        method: "PATCH", body: { data_consulta, hora_consulta, tipo_convenio, valor, status, forma_pagamento, status_financeiro, updated_at },
        query: { id: `eq.${numberValue(id)}`, status: `eq.${String(previousStatus)}`, select: "id" },
      });
      return { results: rows as T[] };
    }
    if (sql === "update consultas set data_consulta = ?, hora_consulta = ?, tipo_convenio = ?, updated_at = ? where id = ? and status = ? returning id") {
      const [data_consulta, hora_consulta, tipo_convenio, updated_at, id, status] = _values;
      const rows = await this.request("consultas", {
        method: "PATCH", body: { data_consulta, hora_consulta, tipo_convenio, updated_at },
        query: { id: `eq.${numberValue(id)}`, status: `eq.${String(status)}`, select: "id" },
      });
      return { results: rows as T[] };
    }
    const backupSelection = sql.match(/^select \* from ([a-z_]+)$/);
    if (backupSelection && BACKUP_TABLES.has(backupSelection[1])) {
      const rows = await this.selectAll(backupSelection[1]);
      return { results: rows as T[] };
    }
    if (sql.includes("from privacy_requests")) {
      const rows = await this.request("privacy_requests", {
        query: {
          select: "id,protocol,request_type,full_name,email,phone,message,status,created_at,updated_at,resolved_by",
          order: "created_at.desc",
        },
      });
      return { results: rows as T[] };
    }
    if (sql.includes("from consultas")) {
      const rows: JsonRecord[] = [];
      const pageSize = 500;
      for (let offset = 0; ; offset += pageSize) {
        const page = await this.request("consultas", {
          query: {
            select: sql.startsWith("select id, cpf_snapshot, paciente_id,")
              ? "id,cpf_snapshot,paciente_id,paciente_nome_snapshot,especialidade_snapshot,profissional_snapshot,data_consulta,hora_consulta,status,tipo_consulta,eh_retorno,updated_at,paciente:pacientes(cpf)"
              : sql.startsWith("select id, status, data_consulta, hora_consulta, paciente_nome_snapshot") ? "id,status,data_consulta,hora_consulta,paciente_nome_snapshot,especialidade_snapshot,profissional_snapshot,tipo_convenio,tipo_consulta,modalidade,eh_retorno,valor,forma_pagamento,status_financeiro"
              : sql.startsWith("select id, status, data_consulta from consultas") ? "id,status,data_consulta" : sql.startsWith("select id, status from consultas") ? "id,status" : "id,data_consulta,hora_consulta,status,tipo_convenio,forma_pagamento,valor,status_financeiro,tipo_consulta,modalidade,eh_retorno,paciente_nome_snapshot,especialidade_snapshot,profissional_snapshot,profissional_id,paciente:pacientes(nome,cpf,telefone),profissional:profissionais(nome),especialidade:especialidades(nome),convenio:convenios(nome)" + (sql.includes(", cpf_snapshot") ? ",cpf_snapshot" : ""),
            order: "data_consulta.desc,hora_consulta.desc,id.desc",
            limit: String(pageSize),
            offset: String(offset),
          },
        });
        rows.push(...page);
        if (page.length < pageSize) break;
      }
      return { results: rows as T[] };
    }
    if (sql === "select nome, ativo from convenios") {
      return { results: await this.selectAll("convenios") as T[] };
    }
    if (sql.includes("from profissionais")) {
      const rows = await this.request("profissionais", {
        query: {
          select: "id,nome,email,conselho,numero_conselho,telefone,ativo,profissional_especialidades(principal,especialidade:especialidades(nome))",
          order: "nome.asc",
        },
      });
      return { results: rows as T[] };
    }
    if (sql.includes("from auth_users")) {
      const rows = await this.request("auth_users", {
        query: {
          select: "display_name,username,role,active",
          order: "display_name.asc",
        },
      });
      return { results: rows as T[] };
    }
    if (sql.includes("from pacientes")) {
      const rows: JsonRecord[] = [];
      const pageSize = 500;
      for (let offset = 0; ; offset += pageSize) {
        const page = await this.request("pacientes", {
          query: {
            select: "id,nome,cpf,rg,passaporte,nacionalidade,telefone,email,data_nascimento,cep,logradouro,numero,complemento,bairro,municipio,uf,responsavel_nome,responsavel_parentesco,created_at",
            ativo: "eq.true",
            order: "nome.asc,id.asc",
            limit: String(pageSize),
            offset: String(offset),
          },
        });
        rows.push(...page);
        if (page.length < pageSize) break;
      }
      return { results: rows as T[] };
    }
    throw new Error("SUPABASE_QUERY_NOT_SUPPORTED");
  }

  async run(query: string, values: unknown[]) {
    const sql = normalizedSql(query);

    // O Supabase é inicializado uma única vez por supabase/schema.sql.
    if (
      sql.startsWith("create table") ||
      sql.startsWith("create unique index") ||
      sql.startsWith("create index") ||
      sql.startsWith("insert or ignore into auth_users") ||
      (sql.startsWith("update auth_users") && sql.includes("password_salt = 'v0rxk3ayhqg8vof7hy2cig=='"))
    ) {
      return { success: true };
    }

    if (sql.startsWith("insert into privacy_requests")) {
      return this.insert("privacy_requests", {
        id: values[0],
        protocol: values[1],
        request_type: values[2],
        full_name: values[3],
        email: values[4],
        phone: values[5],
        message: values[6],
        status: "Recebida",
        created_at: values[7],
        updated_at: values[8],
      });
    }

    if (sql.startsWith("update privacy_requests set status = ?")) {
      return this.update(
        "privacy_requests",
        { status: values[0], updated_at: values[1], resolved_by: numberValue(values[2]) },
        { id: `eq.${String(values[3])}` },
      );
    }

    if (sql.startsWith("delete from password_recovery_codes where id = ?")) {
      return this.delete("password_recovery_codes", {
        id: `eq.${String(values[0])}`,
      });
    }

    if (sql.startsWith("delete from password_recovery_codes")) {
      return this.delete("password_recovery_codes", {
        or: `(user_id.eq.${numberValue(values[0])},expires_at.lte.${numberValue(values[1])})`,
      });
    }

    if (sql.startsWith("insert into password_recovery_codes")) {
      return this.insert("password_recovery_codes", {
        id: values[0],
        user_id: numberValue(values[1]),
        code_hash: values[2],
        expires_at: numberValue(values[3]),
        attempts: 0,
        created_at: numberValue(values[4]),
      });
    }

    if (sql.startsWith("update password_recovery_codes set attempts = attempts + 1")) {
      const row = await this.selectOne(
        "password_recovery_codes",
        "attempts",
        { id: `eq.${String(values[0])}` },
      );
      return this.update(
        "password_recovery_codes",
        { attempts: numberValue(row?.attempts ?? 0) + 1 },
        { id: `eq.${String(values[0])}` },
      );
    }

    if (sql.startsWith("update password_recovery_codes set used_at = ?")) {
      return this.update(
        "password_recovery_codes",
        { used_at: numberValue(values[0]) },
        { id: `eq.${String(values[1])}` },
      );
    }

    if (sql.startsWith("delete from first_access_codes where user_id = ? or expires_at <= ?")) {
      return this.delete("first_access_codes", {
        or: `(user_id.eq.${numberValue(values[0])},expires_at.lte.${numberValue(values[1])})`,
      });
    }

    if (sql.startsWith("delete from first_access_codes where user_id = ?")) {
      return this.delete("first_access_codes", {
        user_id: `eq.${numberValue(values[0])}`,
      });
    }

    if (sql.startsWith("delete from first_access_codes where id = ?")) {
      return this.delete("first_access_codes", {
        id: `eq.${String(values[0])}`,
      });
    }

    if (sql.startsWith("insert into first_access_codes")) {
      return this.insert("first_access_codes", {
        id: values[0],
        user_id: numberValue(values[1]),
        code_hash: values[2],
        expires_at: numberValue(values[3]),
        attempts: 0,
        created_at: numberValue(values[4]),
      });
    }

    if (sql.startsWith("update first_access_codes set attempts = attempts + 1")) {
      const row = await this.selectOne(
        "first_access_codes",
        "attempts",
        { id: `eq.${String(values[0])}` },
      );
      return this.update(
        "first_access_codes",
        { attempts: numberValue(row?.attempts ?? 0) + 1 },
        { id: `eq.${String(values[0])}` },
      );
    }

    if (sql.startsWith("update first_access_codes set used_at = ?")) {
      return this.update(
        "first_access_codes",
        { used_at: numberValue(values[0]) },
        { id: `eq.${String(values[1])}` },
      );
    }

    if (sql.startsWith("delete from auth_sessions where expires_at <= ?")) {
      return this.delete("auth_sessions", {
        expires_at: `lte.${numberValue(values[0])}`,
      });
    }

    if (sql.startsWith("delete from auth_sessions where user_id = ?")) {
      return this.delete("auth_sessions", {
        user_id: `eq.${numberValue(values[0])}`,
      });
    }

    if (sql.startsWith("delete from auth_sessions where id = ?")) {
      return this.delete("auth_sessions", { id: `eq.${String(values[0])}` });
    }

    if (sql.startsWith("insert into auth_sessions")) {
      return this.insert("auth_sessions", {
        id: values[0],
        user_id: numberValue(values[1]),
        expires_at: numberValue(values[2]),
        created_at: numberValue(values[3]),
      });
    }

    if (sql.startsWith("delete from patient_portal_sessions where expires_at <= ?")) {
      return this.delete("patient_portal_sessions", { expires_at: `lte.${numberValue(values[0])}` });
    }

    if (sql.startsWith("delete from patient_portal_sessions where id = ?")) {
      return this.delete("patient_portal_sessions", { id: `eq.${String(values[0])}` });
    }

    if (sql.startsWith("insert into patient_portal_sessions")) {
      return this.insert("patient_portal_sessions", {
        id: values[0], account_id: numberValue(values[1]), expires_at: numberValue(values[2]), created_at: numberValue(values[3]),
      });
    }

    if (sql.startsWith("insert into patient_portal_accounts")) {
      return this.insert("patient_portal_accounts", {
        cpf: values[0], patient_name: values[1], birth_date: values[2], email: values[3], phone: values[4],
        password_hash: values[5], password_salt: values[6], active: true, created_at: values[7], updated_at: values[8],
      });
    }

    if (
      sql.startsWith("update auth_users set password_hash = ?") &&
      sql.includes("must_change_password = ?")
    ) {
      return this.update(
        "auth_users",
        {
          password_hash: values[0],
          password_salt: values[1],
          must_change_password: Boolean(numberValue(values[2])),
          updated_at: values[3],
        },
        { id: `eq.${numberValue(values[4])}` },
      );
    }

    if (
      sql.startsWith("update auth_users set password_hash = ?") &&
      sql.includes("must_change_password = 1")
    ) {
      return this.update(
        "auth_users",
        {
          password_hash: values[0],
          password_salt: values[1],
          must_change_password: true,
          updated_at: values[2],
        },
        { id: `eq.${numberValue(values[3])}` },
      );
    }

    if (
      sql.startsWith("update auth_users set password_hash = ?") &&
      sql.includes("where id = ? and active = 1")
    ) {
      return this.update(
        "auth_users",
        {
          password_hash: values[0],
          password_salt: values[1],
          must_change_password: false,
          updated_at: values[2],
        },
        { id: `eq.${numberValue(values[3])}`, active: "eq.true" },
      );
    }

    if (
      sql.startsWith("update auth_users set password_hash = ?") &&
      sql.includes("where id = ?")
    ) {
      return this.update(
        "auth_users",
        {
          password_hash: values[0],
          password_salt: values[1],
          must_change_password: false,
          updated_at: values[2],
        },
        { id: `eq.${numberValue(values[3])}` },
      );
    }

    if (sql.startsWith("update auth_users set role = ?, active = ?")) {
      return this.update(
        "auth_users",
        {
          role: values[0],
          active: Boolean(numberValue(values[1])),
          updated_at: values[2],
        },
        { id: `eq.${numberValue(values[3])}` },
      );
    }

    if (sql.startsWith("update auth_users set role = ?")) {
      return this.update(
        "auth_users",
        { role: values[0], updated_at: values[1] },
        { id: `eq.${numberValue(values[2])}` },
      );
    }

    if (sql.startsWith("insert into auth_users")) {
      return this.insert("auth_users", {
        username: values[0],
        display_name: values[1],
        role: values[2],
        active: true,
        password_hash: values[3],
        password_salt: values[4],
        must_change_password: true,
        created_at: values[5],
        updated_at: values[6],
      });
    }

    if (sql.startsWith("delete from auth_users where username = ?")) {
      return this.delete("auth_users", { username: `eq.${String(values[0])}` });
    }

    if (sql.startsWith("update auth_users set username = ?")) {
      return this.update(
        "auth_users",
        {
          username: values[0],
          display_name: values[1],
          role: values[2],
          updated_at: values[3],
        },
        { id: `eq.${numberValue(values[4])}` },
      );
    }

    if (sql.startsWith("insert into clinic_state")) {
      this.mainSnapshot = null;
      this.productionSnapshot = null;
      const updatedBy = sql.includes("updated_by) values ('main', ?, ?, null)") ? null : numberValue(values[2]);
      return this.request("clinic_state", {
        method: "POST",
        query: { on_conflict: "state_key" },
        body: {
          state_key: "main",
          payload: values[0],
          updated_at: values[1],
          updated_by: updatedBy,
        },
        prefer: "resolution=merge-duplicates,return=minimal",
      });
    }

    if (sql.startsWith("update consultas set status = ?")) {
      if (sql.includes("updated_at = ? where id = ?") && values.length === 3) {
        return this.update(
          "consultas",
          { status: values[0], updated_at: values[1] },
          { id: `eq.${numberValue(values[2])}` },
        );
      }
      return this.update(
        "consultas",
        {
          status: values[0],
          forma_pagamento: values[1],
          status_financeiro: values[2],
          updated_at: values[3],
        },
        { id: `eq.${numberValue(values[4])}`, ...(values.length > 5 ? { status: `eq.${String(values[5])}` } : {}) },
      );
    }

    if (sql.startsWith("update consultas set data_consulta = ?")) {
      return this.update(
        "consultas",
        {
          data_consulta: values[0],
          hora_consulta: values[1],
          paciente_nome_snapshot: values[2],
          especialidade_snapshot: values[3],
          profissional_snapshot: values[4],
          tipo_convenio: values[5],
          tipo_consulta: values[6],
          modalidade: values[7],
          eh_retorno: Boolean(numberValue(values[8])),
          valor: numberValue(values[9]),
          status: values[10],
          forma_pagamento: values[11],
          status_financeiro: values[12],
          updated_at: values[13],
        },
        { id: `eq.${numberValue(values[14])}`, ...(values.length > 15 ? { status: `eq.${String(values[15])}` } : {}) },
      );
    }

    if (sql.startsWith("delete from consultas where id = ?")) {
      return this.delete("consultas", { id: `eq.${numberValue(values[0])}` });
    }

    throw new Error("SUPABASE_QUERY_NOT_SUPPORTED");
  }
}

export function createSupabaseDatabase(
  projectUrl: string,
  serverKey: string,
): DatabaseLike {
  return new SupabaseDatabase(projectUrl, serverKey);
}
