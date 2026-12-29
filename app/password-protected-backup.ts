import { Uint8ArrayReader, Uint8ArrayWriter, ZipWriter } from "@zip.js/zip.js";
import officeCrypto from "officecrypto-tool";

const BACKUP_PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*";

export function generateBackupPassword(length = 24) {
  const random = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(random, value => BACKUP_PASSWORD_ALPHABET[value % BACKUP_PASSWORD_ALPHABET.length])
    .join("")
    .replace(/(.{6})(?=.)/g, "$1-");
}

export async function buildWorkbookProtectedBackupZip(
  workbook: Uint8Array,
  workbookFilename: string,
  password: string,
) {
  const protectedWorkbookBuffer = officeCrypto.encrypt(Buffer.from(workbook), { password });
  const protectedWorkbook = new Uint8Array(
    protectedWorkbookBuffer.buffer,
    protectedWorkbookBuffer.byteOffset,
    protectedWorkbookBuffer.byteLength,
  );
  const writer = new Uint8ArrayWriter();
  const zipWriter = new ZipWriter(writer);
  await zipWriter.add(workbookFilename, new Uint8ArrayReader(protectedWorkbook), {
    password,
    encryptionStrength: 3,
    zipCrypto: false,
    bufferedWrite: true,
    dataDescriptor: false,
    extendedTimestamp: false,
    msDosCompatible: true,
    useUnicodeFileNames: false,
    versionMadeBy: 20,
  });
  return zipWriter.close();
}
