import { strToU8, zipSync } from "fflate";
import { medicalRecordPlainText } from "./medical-record-rich-text";

type JsonRecord = Record<string, unknown>;

export type DatabaseBackup = {
  format: string;
  formatVersion: number;
  generatedAt: string;
  generatedBy: { id: number; name: string; username: string; role: string };
  recordCounts: Record<string, number>;
  unavailableTables: string[];
  tables: Record<string, unknown[]>;
};

type CellValue = string | number | boolean | null;
type SheetSpec = { name: string; title: string; headers: string[]; rows: CellValue[][]; rowHeight?: number; columnWidths?: number[] };
type LongContentPart = {
  sheet: string;
  row: number;
  column: string;
  part: number;
  totalParts: number;
  content: string;
};

const MAX_CELL_TEXT = 30_000;
const CORE_SHEET_NAMES = new Map<string, string>([
  ["auth_users", "BD usuarios_acesso"],
  ["auth_sessions", "BD sessoes"],
  ["password_recovery_codes", "BD recuperacao_senha"],
  ["first_access_codes", "BD primeiro_acesso"],
  ["clinic_state", "BD estado_sistema"],
  ["configuracoes", "BD configuracoes"],
  ["pacientes", "BD pacientes"],
  ["especialidades", "BD especialidades"],
  ["profissionais", "BD profissionais"],
  ["profissional_especialidades", "BD prof_especialidades"],
  ["convenios", "BD convenios"],
  ["formas_pagamento", "BD formas_pagamento"],
  ["consultas", "BD consultas"],
  ["bloqueios_agenda", "BD bloqueios_agenda"],
  ["pagamentos", "BD pagamentos"],
  ["prontuarios", "BD prontuarios"],
  ["evolucoes_prontuario", "BD evolucoes"],
  ["faturas", "BD faturas"],
  ["itens_fatura", "BD itens_fatura"],
  ["usuario_profissional", "BD usuario_profissional"],
  ["auditoria", "BD auditoria"],
  ["pendencias_migracao", "BD pendencias_migracao"],
]);

const isRecord = (value: unknown): value is JsonRecord =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));

function safeJson(value: unknown) {
  try {
    return JSON.stringify(value, (_, item) => typeof item === "bigint" ? String(item) : item);
  } catch {
    return String(value ?? "");
  }
}

function parseClinicPayload(backup: DatabaseBackup) {
  const stateRow = (backup.tables.clinic_state || []).find(row =>
    isRecord(row) && (row.state_key === "main" || row.stateKey === "main")
  );
  if (!isRecord(stateRow)) return {} as JsonRecord;
  const payload = stateRow.payload;
  if (isRecord(payload)) return payload;
  if (typeof payload !== "string") return {} as JsonRecord;
  try {
    const parsed = JSON.parse(payload) as unknown;
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {} as JsonRecord;
  }
}

const recordList = (value: unknown) => Array.isArray(value) ? value.filter(isRecord) : [];

function recordsSheet(name: string, title: string, records: JsonRecord[]): SheetSpec {
  if (!records.length) {
    return { name, title, headers: ["Informação"], rows: [["Nenhum registro encontrado."]] };
  }
  const headers: string[] = [];
  const seen = new Set<string>();
  for (const record of records) {
    for (const key of Object.keys(record)) {
      if (!seen.has(key)) {
        seen.add(key);
        headers.push(key);
      }
    }
  }
  return {
    name,
    title,
    headers,
    rows: records.map(record => headers.map(header => record[header] as CellValue)),
  };
}

function settingsRecords(payload: JsonRecord) {
  const records: JsonRecord[] = [];
  const add = (category: string, value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => records.push({ categoria: category, item: index + 1, valor: item }));
    } else if (isRecord(value)) {
      Object.entries(value).forEach(([key, item]) => records.push({ categoria: category, item: key, valor: item }));
    } else if (value !== undefined) {
      records.push({ categoria: category, item: "valor", valor: value });
    }
  };
  add("Itens de configuração", payload.configItems);
  add("Intervalos de consulta", payload.consultationIntervals);
  add("Regras de preços", payload.pricingRules);
  add("Repasses profissionais", payload.transferRules);
  add("Demonstrativo societário", payload.partnerFinanceMonths);
  return records;
}

function medicalRecordRows(backup: DatabaseBackup, payload: JsonRecord) {
  const rows: JsonRecord[] = [];
  for (const row of recordList(backup.tables.prontuarios)) rows.push({ origem: "Banco — prontuários", ...row });
  for (const row of recordList(backup.tables.evolucoes_prontuario)) rows.push({ origem: "Banco — evoluções", ...row });
  if (isRecord(payload.savedMedicalNotes)) {
    Object.entries(payload.savedMedicalNotes).forEach(([reference, content]) => {
      rows.push({ origem: "Sistema — anotação clínica", referencia: reference, conteudo: medicalRecordPlainText(String(content ?? "")) });
    });
  }
  if (isRecord(payload.medicalEvolutions)) {
    Object.entries(payload.medicalEvolutions).forEach(([reference, evolutions]) => {
      if (Array.isArray(evolutions)) {
        evolutions.forEach((evolution, index) => {
          const record: JsonRecord = isRecord(evolution) ? { ...evolution } : { conteudo: evolution };
          if (typeof record.text === "string") record.text = medicalRecordPlainText(record.text);
          rows.push({
            origem: "Sistema — evolução clínica",
            referencia: reference,
            sequencia: index + 1,
            ...record,
          });
        });
      }
    });
  }
  return rows;
}

function financeRows(backup: DatabaseBackup) {
  const rows: JsonRecord[] = [];
  for (const table of ["pagamentos", "faturas", "itens_fatura"] as const) {
    recordList(backup.tables[table]).forEach(row => rows.push({ origem: table, ...row }));
  }
  return rows;
}

function scheduleChangeRows(appointments: JsonRecord[]) {
  const rows: JsonRecord[] = [];
  for (const appointment of appointments) {
    recordList(appointment.scheduleChanges).forEach(change => rows.push({
      consulta_id: appointment.id,
      paciente: appointment.patient,
      tipo: change.kind,
      solicitado_por: change.requestedBy,
      registrado_em: change.recordedAt,
      registrado_por: change.recordedBy,
      data_anterior: change.previousDate,
      horario_anterior: change.previousTime,
      profissional_anterior: change.previousProfessional,
      nova_data: change.nextDate,
      novo_horario: change.nextTime,
      novo_profissional: change.nextProfessional,
    }));
  }
  return rows;
}

function storedScheduleChangeRows(changes: JsonRecord[]) {
  return changes.map(change => ({
    consulta_id: change.appointmentId,
    paciente: change.patient,
    tipo: change.kind,
    solicitado_por: change.requestedBy,
    registrado_em: change.recordedAt,
    registrado_por: change.recordedBy,
    data_anterior: change.previousDate,
    horario_anterior: change.previousTime,
    profissional_anterior: change.previousProfessional,
    nova_data: change.nextDate,
    novo_horario: change.nextTime,
    novo_profissional: change.nextProfessional,
  }));
}

function auditRows(backup: DatabaseBackup, payload: JsonRecord) {
  const rows: JsonRecord[] = recordList(backup.tables.auditoria).map(row => ({ origem: "Banco — auditoria", ...row }));
  recordList(payload.medicalAudits).forEach(row => rows.push({ origem: "Sistema — auditoria clínica", ...row }));
  if (isRecord(payload.administrativeAudits)) {
    Object.entries(payload.administrativeAudits).forEach(([folder, entries]) => {
      recordList(entries).forEach(row => rows.push({ origem: "Sistema — auditoria administrativa", pasta: folder, ...row }));
    });
  }
  return rows;
}

function userRows(backup: DatabaseBackup, payload: JsonRecord) {
  const saved = recordList(payload.users);
  if (saved.length) return saved;
  return recordList(backup.tables.auth_users).map(row => ({
    id: row.id,
    nome: row.display_name,
    usuario: row.username,
    perfil: row.role,
    ativo: row.active,
    troca_senha_obrigatoria: row.must_change_password,
    criado_em: row.created_at,
    atualizado_em: row.updated_at,
  }));
}

function humanReadableSheets(backup: DatabaseBackup, payload: JsonRecord) {
  const counts = Object.entries(backup.recordCounts).map(([table, count]) => ({
    categoria: "Tabela do banco",
    item: table,
    valor: count,
  }));
  const summary: JsonRecord[] = [
    { categoria: "Backup", item: "Formato", valor: "Excel (.xlsx)" },
    { categoria: "Backup", item: "Gerado em", valor: backup.generatedAt },
    { categoria: "Backup", item: "Gerado por", valor: backup.generatedBy.name },
    { categoria: "Backup", item: "Perfil", valor: backup.generatedBy.role },
    { categoria: "Segurança", item: "Classificação", valor: "CONFIDENCIAL — contém dados pessoais e de saúde" },
    { categoria: "Banco", item: "Tabelas indisponíveis", valor: backup.unavailableTables.join(", ") || "Nenhuma" },
    ...counts,
  ];
  const patients = recordList(payload.patients).length ? recordList(payload.patients) : recordList(backup.tables.pacientes);
  const appointments = recordList(payload.appointments).length ? recordList(payload.appointments) : recordList(backup.tables.consultas);
  const storedScheduleChanges = recordList(payload.appointmentScheduleChanges);
  const scheduleChanges = storedScheduleChanges.length
    ? storedScheduleChangeRows(storedScheduleChanges)
    : scheduleChangeRows(appointments);
  const countScheduleChanges = (kind: string, requestedBy: string) => scheduleChanges.filter(change =>
    change.tipo === kind && change.solicitado_por === requestedBy
  ).length;
  summary.push(
    { categoria: "Estatísticas da agenda", item: "Cancelamentos solicitados pelo Paciente", valor: countScheduleChanges("Cancelamento", "Paciente") },
    { categoria: "Estatísticas da agenda", item: "Cancelamentos solicitados pela Clínica", valor: countScheduleChanges("Cancelamento", "Clínica") },
    { categoria: "Estatísticas da agenda", item: "Remarcações solicitadas pelo Paciente", valor: countScheduleChanges("Remarcação", "Paciente") },
    { categoria: "Estatísticas da agenda", item: "Remarcações solicitadas pela Clínica", valor: countScheduleChanges("Remarcação", "Clínica") },
  );
  const professionals = recordList(payload.professionals).length ? recordList(payload.professionals) : recordList(backup.tables.profissionais);
  const scheduleBlocks = [
    ...recordList(payload.scheduleBlocks).map(row => ({ origem: "Sistema", ...row })),
    ...recordList(backup.tables.bloqueios_agenda).map(row => ({ origem: "Banco", ...row })),
  ];

  return [
    recordsSheet("Resumo", "Resumo e conferência do backup", summary),
    recordsSheet("Pacientes", "Cadastro completo de pacientes", patients),
    recordsSheet("Historico Consultas", "Histórico de consultas e atendimentos", appointments),
    recordsSheet("Movimentacoes Agenda", "Cancelamentos e remarcações para análise estatística", scheduleChanges),
    recordsSheet("Prontuarios", "Prontuários, anotações e evoluções clínicas", medicalRecordRows(backup, payload)),
    recordsSheet("Profissionais", "Profissionais e especialidades", professionals),
    recordsSheet("Usuarios", "Usuários, perfis e situação de acesso", userRows(backup, payload)),
    recordsSheet("Financeiro", "Pagamentos, faturas e itens financeiros", financeRows(backup)),
    recordsSheet("Configuracoes", "Configurações, preços, intervalos e repasses", settingsRecords(payload)),
    recordsSheet("Agenda Bloqueios", "Bloqueios e indisponibilidades de agenda", scheduleBlocks),
    recordsSheet("Auditoria", "Registros de auditoria administrativa e clínica", auditRows(backup, payload)),
  ];
}

function xmlEscape(value: string) {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function columnName(index: number) {
  let value = index + 1;
  let result = "";
  while (value) {
    value -= 1;
    result = String.fromCharCode(65 + (value % 26)) + result;
    value = Math.floor(value / 26);
  }
  return result;
}

function safeSheetName(name: string, used: Set<string>) {
  const base = name.replace(/[\\/?*\[\]:]/g, " ").replace(/\s+/g, " ").trim().slice(0, 31) || "Planilha";
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate.toLocaleLowerCase("pt-BR"))) {
    const marker = ` ${suffix++}`;
    candidate = `${base.slice(0, 31 - marker.length)}${marker}`;
  }
  used.add(candidate.toLocaleLowerCase("pt-BR"));
  return candidate;
}

function normalizeCell(
  value: unknown,
  context: { sheet: string; row: number; column: string },
  longContent: LongContentPart[],
): CellValue {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : String(value);
  if (typeof value === "boolean") return value;
  const text = typeof value === "string" ? value : safeJson(value);
  if (text.length <= MAX_CELL_TEXT) return text;
  const parts = Array.from({ length: Math.ceil(text.length / MAX_CELL_TEXT) }, (_, index) =>
    text.slice(index * MAX_CELL_TEXT, (index + 1) * MAX_CELL_TEXT)
  );
  parts.forEach((content, index) => longContent.push({ ...context, part: index + 1, totalParts: parts.length, content }));
  return `[Conteúdo preservado em ${parts.length} partes na aba Conteudo Completo]`;
}

function cellXml(reference: string, value: CellValue, style = 3) {
  if (value === null) return `<c r="${reference}" s="${style}"/>`;
  if (typeof value === "number") return `<c r="${reference}" s="${style}"><v>${value}</v></c>`;
  if (typeof value === "boolean") return `<c r="${reference}" s="${style}" t="b"><v>${value ? 1 : 0}</v></c>`;
  return `<c r="${reference}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
}

function worksheetXml(sheet: SheetSpec) {
  const columnCount = Math.max(1, sheet.headers.length);
  const lastColumn = columnName(columnCount - 1);
  const allRows = [sheet.headers, ...sheet.rows];
  const widths = Array.from({ length: columnCount }, (_, columnIndex) => {
    const longest = Math.max(
      sheet.headers[columnIndex]?.length || 0,
      ...sheet.rows.slice(0, 250).map(row => String(row[columnIndex] ?? "").split("\n")[0].length),
    );
    return sheet.columnWidths?.[columnIndex] ?? Math.max(12, Math.min(columnIndex === 0 ? 36 : 42, longest + 2));
  });
  const columns = widths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join("");
  const rows = [
    `<row r="1" ht="28" customHeight="1">${cellXml("A1", sheet.title, 2)}</row>`,
    `<row r="2" ht="24" customHeight="1">${sheet.headers.map((header, index) => cellXml(`${columnName(index)}2`, header, 1)).join("")}</row>`,
    ...sheet.rows.map((row, rowIndex) => `<row r="${rowIndex + 3}" ht="${sheet.rowHeight ?? 30}" customHeight="1">${row.map((value, columnIndex) => cellXml(`${columnName(columnIndex)}${rowIndex + 3}`, value)).join("")}</row>`),
  ].join("");
  const endRow = allRows.length + 1;
  const merge = columnCount > 1 ? `<mergeCells count="1"><mergeCell ref="A1:${lastColumn}1"/></mergeCells>` : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="A1:${lastColumn}${endRow}"/>
  <sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
  <sheetFormatPr defaultRowHeight="18"/>
  <cols>${columns}</cols>
  <sheetData>${rows}</sheetData>
  <autoFilter ref="A2:${lastColumn}${Math.max(2, endRow)}"/>
  ${merge}
</worksheet>`;
}

const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="3"><font><sz val="10"/><name val="Aptos"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="10"/><name val="Aptos"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="15"/><name val="Aptos Display"/></font></fonts>
  <fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF4511E"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF17243B"/><bgColor indexed="64"/></patternFill></fill></fills>
  <borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFE3E7EC"/></left><right style="thin"><color rgb="FFE3E7EC"/></right><top style="thin"><color rgb="FFE3E7EC"/></top><bottom style="thin"><color rgb="FFE3E7EC"/></bottom><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

function normalizeSheets(specs: SheetSpec[]) {
  const usedNames = new Set<string>();
  const longContent: LongContentPart[] = [];
  const normalized = specs.map(spec => {
    const name = safeSheetName(spec.name, usedNames);
    return {
      ...spec,
      name,
      rows: spec.rows.map((row, rowIndex) => spec.headers.map((header, columnIndex) =>
        normalizeCell(row[columnIndex], { sheet: name, row: rowIndex + 3, column: header }, longContent)
      )),
    };
  });
  if (longContent.length) {
    normalized.push(recordsSheet(
      safeSheetName("Conteudo Completo", usedNames),
      "Conteúdos extensos preservados integralmente em partes",
      longContent,
    ));
  }
  return normalized;
}

export function buildDatabaseBackupWorkbook(backup: DatabaseBackup): Uint8Array {
  const payload = parseClinicPayload(backup);
  const rawSheets = Object.entries(backup.tables)
    .filter(([, rows]) => Array.isArray(rows) && rows.length > 0)
    .map(([table, rows]) => recordsSheet(
      CORE_SHEET_NAMES.get(table) || `BD ${table}`,
      `Dados integrais da tabela ${table}`,
      recordList(rows),
    ));
  const sheets = normalizeSheets([...humanReadableSheets(backup, payload), ...rawSheets]);
  return buildClinicWorkbook(sheets, {
    title: "Backup do banco de dados — Vivaclin Saúde",
    creator: backup.generatedBy.name,
    createdAt: backup.generatedAt,
    description: "Arquivo confidencial com dados administrativos e clínicos.",
  });
}

export function buildClinicWorkbook(sheets: SheetSpec[], metadata: {
  title: string; creator: string; createdAt: string; description: string;
}): Uint8Array<ArrayBuffer> {
  const sheetEntries = sheets.map((sheet, index) => `<sheet name="${xmlEscape(sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join("");
  const sheetRelationships = sheets.map((_, index) => `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join("");
  const sheetOverrides = sheets.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("");
  const appSheetNames = sheets.map(sheet => `<vt:lpstr>${xmlEscape(sheet.name)}</vt:lpstr>`).join("");

  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>${sheetOverrides}</Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`),
    "docProps/core.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xmlEscape(metadata.title)}</dc:title><dc:creator>${xmlEscape(metadata.creator)}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${xmlEscape(metadata.createdAt)}</dcterms:created><dc:description>${xmlEscape(metadata.description)}</dc:description></cp:coreProperties>`),
    "docProps/app.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Vivaclin Saúde</Application><TitlesOfParts><vt:vector size="${sheets.length}" baseType="lpstr">${appSheetNames}</vt:vector></TitlesOfParts></Properties>`),
    "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheetEntries}</sheets><calcPr calcId="191029"/></workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheetRelationships}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    "xl/styles.xml": strToU8(stylesXml),
  };
  sheets.forEach((sheet, index) => {
    files[`xl/worksheets/sheet${index + 1}.xml`] = strToU8(worksheetXml(sheet));
  });
  return Uint8Array.from(zipSync(files, { level: 6 }));
}
