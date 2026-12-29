import { Uint8ArrayReader, Uint8ArrayWriter, ZipReader } from "@zip.js/zip.js";
import officeCrypto from "officecrypto-tool";

export const BACKUP_IMPORT_LIMIT = 4_000_000;
const maxExpandedEntry = 20_000_000;

const decodeXml = (value: string) => value.replace(/&(amp|lt|gt|quot|apos|#13);/g, (_, name: string) =>
  ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#13": "\r" })[name] ?? ""
);

function worksheetRows(xml: string) {
  const rows = [...xml.matchAll(/<row\b[^>]*\br="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)].map(([, number, content]) => {
    const columns: Record<string, string> = {};
    for (const [, column, value] of content.matchAll(/<c\b[^>]*\br="([A-Z]+)\d+"[^>]*?(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const text = value?.match(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/)?.[1] ?? value?.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      if (text !== undefined) columns[column] = decodeXml(text);
    }
    return { number: Number(number), columns };
  });
  const headers = rows.find(row => row.number === 2)?.columns ?? {};
  return rows.filter(row => row.number > 2).map(row => ({
    number: row.number,
    fields: Object.fromEntries(Object.entries(headers).map(([column, name]) => [name, row.columns[column] ?? ""])),
  }));
}

export async function readDatabaseBackupState(bytes: Uint8Array, password: string) {
  if (!bytes.length || bytes.length > BACKUP_IMPORT_LIMIT || !password || password.length > 128) throw new Error("BACKUP_INVALID");
  const outer = new ZipReader(new Uint8ArrayReader(bytes));
  try {
    const entries = await outer.getEntries();
    if (entries.length !== 1 || entries[0].directory || !entries[0].encrypted ||
      !/^vivaclin-backup-[^/\\]+\.xlsx$/i.test(entries[0].filename) || entries[0].uncompressedSize > maxExpandedEntry) {
      throw new Error("BACKUP_INVALID");
    }
    const encryptedWorkbook = await entries[0].getData(new Uint8ArrayWriter(), { password, checkSignature: true });
    const workbook = await officeCrypto.decrypt(Buffer.from(encryptedWorkbook), { password });
    if (workbook.length > maxExpandedEntry) throw new Error("BACKUP_INVALID");
    const inner = new ZipReader(new Uint8ArrayReader(workbook));
    try {
      const sheets = await inner.getEntries();
      if (sheets.length > 128) throw new Error("BACKUP_INVALID");
      const readText = async (path: string) => {
        const entry = sheets.find(item => item.filename === path && !item.directory);
        if (!entry || entry.directory || entry.uncompressedSize > maxExpandedEntry) throw new Error("BACKUP_INVALID");
        return new TextDecoder().decode(await entry.getData(new Uint8ArrayWriter(), { checkSignature: true }));
      };
      const manifest = await readText("xl/workbook.xml");
      const names = [...manifest.matchAll(/<sheet name="([^"]+)" sheetId="(\d+)" r:id="rId\d+"\/>/g)];
      const mainSheet = names.find(([, name]) => name === "BD estado_sistema");
      if (!mainSheet) throw new Error("BACKUP_STATE_MISSING");
      const rows = worksheetRows(await readText("xl/worksheets/sheet" + mainSheet[2] + ".xml"));
      const main = rows.find(row => (row.fields.state_key ?? row.fields.stateKey) === "main");
      if (!main?.fields.payload) throw new Error("BACKUP_STATE_MISSING");
      let json = main.fields.payload;
      const preserved = json.match(/^\[Conteúdo preservado em (\d+) partes na aba Conteudo Completo\]$/);
      if (preserved) {
        const longSheet = names.find(([, name]) => name === "Conteudo Completo");
        if (!longSheet) throw new Error("BACKUP_INVALID");
        const parts = worksheetRows(await readText("xl/worksheets/sheet" + longSheet[2] + ".xml"))
          .map(row => row.fields)
          .filter(row => row.sheet === "BD estado_sistema" && Number(row.row) === main.number && row.column === "payload")
          .sort((a, b) => Number(a.part) - Number(b.part));
        if (parts.length !== Number(preserved[1]) || !parts.every((row, index) => Number(row.part) === index + 1 && Number(row.totalParts) === parts.length)) throw new Error("BACKUP_INVALID");
        json = parts.map(row => row.content).join("");
      }
      const payload = JSON.parse(json) as unknown;
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("BACKUP_INVALID");
      return payload as Record<string, unknown>;
    } finally {
      await inner.close();
    }
  } finally {
    await outer.close();
  }
}

export async function readClinicalWorkbook(bytes: Uint8Array, password: string) {
  if (!bytes.length || bytes.length > BACKUP_IMPORT_LIMIT || password.length > 128) throw new Error("BACKUP_INVALID");
  const workbook = bytes[0] === 0x50 && bytes[1] === 0x4b ? bytes : await officeCrypto.decrypt(Buffer.from(bytes), { password });
  if (workbook.length > maxExpandedEntry) throw new Error("BACKUP_INVALID");
  const zip = new ZipReader(new Uint8ArrayReader(workbook));
  try {
    const entries = await zip.getEntries();
    if (entries.length > 256) throw new Error("BACKUP_INVALID");
    const read = async (path: string, optional = false) => {
      const entry = entries.find(item => item.filename === path && !item.directory);
      if (!entry && optional) return "";
      if (!entry || entry.directory || entry.uncompressedSize > maxExpandedEntry) throw new Error("BACKUP_INVALID");
      return new TextDecoder().decode(await entry.getData(new Uint8ArrayWriter(), { checkSignature: true }));
    };
    const attribute = (tag: string, key: string) => tag.match(new RegExp(`(?:^|\\s)${key}="([^"]*)"`))?.[1] || "";
    const sheetPath = async (name: RegExp) => {
      const manifest = await read("xl/workbook.xml");
      const sheet = [...manifest.matchAll(/<sheet\b[^>]*>/g)].find(([tag]) => name.test(decodeXml(attribute(tag, "name"))));
      const id = sheet && attribute(sheet[0], "r:id");
      if (!id) return null;
      const relations = await read("xl/_rels/workbook.xml.rels");
      const relation = [...relations.matchAll(/<Relationship\b[^>]*>/g)].find(([tag]) => attribute(tag, "Id") === id);
      const target = relation ? attribute(relation[0], "Target") : "";
      const path = target.startsWith("/") ? target.slice(1) : "xl/" + target;
      if (!/^xl\/worksheets\/[\w.-]+\.xml$/.test(path)) throw new Error("BACKUP_INVALID");
      return path;
    };
    const textParts = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(match => decodeXml(match[1])).join("");
    const shared = [...(await read("xl/sharedStrings.xml", true)).matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(match => textParts(match[1]));
    const rows = async (path: string) => {
      const xml = await read(path);
      return [...xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)].map(([, attrs, content]) => {
        const cells = new Map<string, string>();
        for (const [, cellAttrs, value] of content.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
          const col = attribute(cellAttrs, "r").match(/^[A-Z]+/)?.[0];
          const raw = value?.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/)?.[1] || "";
          if (col) cells.set(col, attribute(cellAttrs, "t") === "s" ? shared[Number(raw)] || "" : textParts(value || "") || decodeXml(raw));
        }
        return { number: Number(attribute(attrs, "r")), cells };
      });
    };
    const path = await sheetPath(/^Prontu[aá]rios$/i);
    if (!path) throw new Error("CLINICAL_SHEET_MISSING");
    const records = await rows(path);
    const normalizeHeader = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
    const header = records.find(row => [...row.cells.values()].some(item => normalizeHeader(item) === "referencia"));
    if (!header) throw new Error("CLINICAL_SHEET_MISSING");
    const headers = new Map([...header.cells].map(([col, name]) => [normalizeHeader(name), col]));
    if (!headers.has("conteudo") && !headers.has("text")) throw new Error("CLINICAL_SHEET_MISSING");
    const longPath = await sheetPath(/^Conte[uú]do Completo$/i);
    const longRows = longPath ? worksheetRows(await read(longPath)) : [];
    const fullContents = (content: string, number: number, column: string) => {
      const split = /^\[Conteúdo preservado em (\d+) partes na aba Conteudo Completo\]$/.exec(content);
      if (!split) return content;
      const parts = longRows.map(item => item.fields).filter(item => /^Prontu[aá]rios$/i.test(item.sheet) &&
        Number(item.row) === number && item.column === column).sort((left, right) => Number(left.part) - Number(right.part));
      if (parts.length !== Number(split[1]) || !parts.every((item, index) => Number(item.part) === index + 1 && Number(item.totalParts) === parts.length)) {
        throw new Error("CLINICAL_SHEET_SPLIT");
      }
      return parts.map(item => item.content).join("");
    };
    const savedMedicalNotes: Record<string, string> = {};
    const medicalEvolutions: Record<string, Record<string, string>[]> = {};
    for (const row of records.filter(item => item.number > header.number)) {
      const get = (name: string) => row.cells.get(headers.get(name) || "") || "";
      const key = get("referencia").trim();
      if (!/^\d{4}-\d{2}-\d{2}\s*[‐‑‒–—−-]\s*\d{2}:\d{2}\s*[‐‑‒–—−-]\s*.+/.test(key)) continue;
      const column = get("conteudo") ? "conteudo" : "text";
      const content = fullContents(get(column), row.number, column);
      if (!content.trim()) continue;
      if (/evolu[cç][aã]o cl[ií]nica/i.test(get("origem")) || (savedMedicalNotes[key] && savedMedicalNotes[key] !== content)) {
        (medicalEvolutions[key] ||= []).push({ text: content, timestamp: get("timestamp") || key.slice(0, 16), professionalName: get("professionalname"), council: get("council"), registration: get("registration"), specialty: get("specialty") });
      } else {
        savedMedicalNotes[key] = content;
      }
    }
    return { savedMedicalNotes, medicalEvolutions };
  } finally {
    await zip.close();
  }
}
