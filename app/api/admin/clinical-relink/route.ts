import { clinicalRelink } from "../../../auth-server";
import { BACKUP_IMPORT_LIMIT, readClinicalWorkbook, readDatabaseBackupState } from "../../../read-database-backup";

export const runtime = "nodejs";
const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > BACKUP_IMPORT_LIMIT + 50_000) return json({ error: "O arquivo deve ter até 4 MB." }, 413);
  const form = await request.formData().catch(() => null);
  const value = (key: string) => { const field = form?.get(key); return typeof field === "string" ? field : ""; };
  const patientId = value("patientId");
  const legacyPatientKey = value("legacyPatientKey");
  const referenceQuery = value("action") === "find-references" ? value("query").trim() : "";
  if (referenceQuery && (referenceQuery.length < 3 || referenceQuery.length > 180)) return json({ error: "Digite entre 3 e 180 caracteres para buscar a referência." }, 400);
  if ((!patientId && !legacyPatientKey && !referenceQuery) || patientId.length > 180 || legacyPatientKey.length > 1000) return json({ error: "Selecione um paciente." }, 400);
  const file = form?.get("backup");
  if (file instanceof File && file.size > BACKUP_IMPORT_LIMIT) return json({ error: "O arquivo deve ter até 4 MB." }, 413);
  try {
    const result = await clinicalRelink(request, { patientId, legacyPatientKey, sourceKey: value("sourceKey"), targetKey: value("targetKey"), version: value("version"), viewFullText: value("action") === "view-full-text", referenceQuery },
      file instanceof File ? async () => {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const password = value("password");
        if (value("source") === "spreadsheet") {
          try { return await readClinicalWorkbook(bytes, password); }
          catch (failure) {
            if (failure instanceof Error && ["CLINICAL_SHEET_MISSING", "CLINICAL_SHEET_SPLIT"].includes(failure.message)) throw failure;
            throw new Error("CLINICAL_SHEET_INVALID");
          }
        }
        try { return await readDatabaseBackupState(bytes, password); }
        catch { throw new Error("BACKUP_INVALID"); }
      } : undefined);
    return result ? json(result) : json({ error: "Apenas o perfil Master pode vincular evoluções." }, 403);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "CLINICAL_SHEET_MISSING") return json({ error: "A planilha precisa conter a aba Prontuários e as colunas referência e conteúdo." }, 400);
    if (code === "CLINICAL_SHEET_INVALID") return json({ error: "Confira o arquivo Excel (.xlsx) e a senha, se a planilha for protegida." }, 400);
    if (code === "CLINICAL_SHEET_SPLIT") return json({ error: "A planilha tem textos divididos em partes. Use o ZIP original para preservar o conteúdo integral." }, 400);
    if (code === "BACKUP_INVALID") return json({ error: "Confira o ZIP original do Vivaclin e a senha." }, 400);
    if (code === "PATIENT_STATE_WRITE_CONFLICT") return json({ error: "Os dados mudaram. Liste as evoluções novamente." }, 409);
    if (code === "CLINICAL_RELINK_INVALID") return json({ error: "Confira a evolução e selecione uma consulta do mesmo paciente." }, 409);
    if (code === "CLINICAL_RELINK_NOTE_CONFLICT") return json({ error: "Essa consulta já tem uma evolução inicial diferente. Escolha a consulta correta ou confira o prontuário." }, 409);
    if (code === "STATE_TOO_LARGE") return json({ error: "O armazenamento atingiu o limite." }, 413);
    return json({ error: "O sistema não conseguiu concluir a operação." }, 500);
  }
}
