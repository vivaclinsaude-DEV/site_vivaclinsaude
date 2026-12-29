import { createDatabaseBackup } from "../../../auth-server";
import { buildDatabaseBackupWorkbook } from "../../../database-backup-xlsx";
import {
  buildWorkbookProtectedBackupZip,
  generateBackupPassword,
} from "../../../password-protected-backup";

function workbookFilename(generatedAt: string) {
  return `vivaclin-backup-${generatedAt.replaceAll(":", "-").replace(/\.\d{3}Z$/, "Z")}.xlsx`;
}

function backupFilename(generatedAt: string) {
  return workbookFilename(generatedAt).replace(/\.xlsx$/, ".zip");
}

export async function POST(request: Request) {
  try {
    const backup = await createDatabaseBackup(request);
    if (!backup) {
      return Response.json(
        { error: "Apenas o administrador pode gerar o backup do banco de dados." },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }

    const backupPassword = generateBackupPassword();
    const workbook = buildDatabaseBackupWorkbook(backup);
    const archive = await buildWorkbookProtectedBackupZip(
      workbook,
      workbookFilename(backup.generatedAt),
      backupPassword,
    );
    return new Response(archive as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Length": String(archive.byteLength),
        "Content-Disposition": `attachment; filename="${backupFilename(backup.generatedAt)}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "Pragma": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "X-Vivaclin-Backup-Password": backupPassword,
      },
    });
  } catch (error) {
    console.error("Não foi possível gerar o backup do banco de dados.", error);
    return Response.json(
      { error: "Não foi possível gerar o backup. Verifique a conexão com o banco e tente novamente." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
