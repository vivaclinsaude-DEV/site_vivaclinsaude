import { createHash } from "node:crypto";
import { restoreClinicalBackup } from "../../../auth-server";
import { BACKUP_IMPORT_LIMIT, readDatabaseBackupState } from "../../../read-database-backup";

export const runtime = "nodejs";

const json = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > BACKUP_IMPORT_LIMIT + 50_000) {
    return json({ error: "O backup excede o limite de 4 MB." }, 413);
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("backup");
  const password = form?.get("password");
  const from = form?.get("from");
  const through = form?.get("through");
  const confirmation = form?.get("confirmation");
  if (!(file instanceof File) || typeof password !== "string" || typeof from !== "string" || typeof through !== "string") {
    return json({ error: "Selecione o ZIP, informe a senha e o período." }, 400);
  }
  if (file.size > BACKUP_IMPORT_LIMIT) return json({ error: "O backup excede o limite de 4 MB." }, 413);
  try {
    const result = await restoreClinicalBackup(request, async () => {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        return { payload: await readDatabaseBackupState(bytes, password), fingerprint: createHash("sha256").update(bytes).digest("hex") };
      } catch {
        throw new Error("BACKUP_INVALID");
      }
    }, { from, through }, typeof confirmation === "string" ? confirmation : undefined);
    if (!result) return json({ error: "Somente o perfil Master pode importar dados clínicos." }, 403);
    return json(result);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "BACKUP_INVALID") return json({ error: "Não foi possível ler o ZIP original do Vivaclin. Confira a senha e a integridade do arquivo." }, 400);
    if (code === "BACKUP_PERIOD_INVALID") return json({ error: "Informe um período válido." }, 400);
    if (["BACKUP_PREVIEW_EXPIRED", "PATIENT_STATE_WRITE_CONFLICT"].includes(code)) {
      return json({ error: "O sistema mudou depois da análise. Analise o backup novamente." }, 409);
    }
    if (code === "STATE_TOO_LARGE") return json({ error: "A recuperação ultrapassa o limite de armazenamento do sistema. Selecione um período menor." }, 413);
    console.error("Falha na recuperação seletiva do backup.", { code: /^[A-Z_]+$/.test(code) ? code : "UNEXPECTED_ERROR" });
    return json({ error: "A recuperação não foi concluída." }, 500);
  }
}
