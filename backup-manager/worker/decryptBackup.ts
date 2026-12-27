import { stat } from "node:fs/promises";
import { decryptFile, parseEncryptionKey } from "../lib/crypto-vault";
import { sha256File } from "../lib/hash";

async function main(): Promise<void> {
  const [inputPath, outputPath] = process.argv.slice(2);
  if (!inputPath || !outputPath) {
    console.error("Usage: tsx worker/decryptBackup.ts <encrypted-backup> <decrypted-output>");
    process.exitCode = 2;
    return;
  }
  const key = parseEncryptionKey(process.env.BACKUP_ENCRYPTION_KEY);
  await decryptFile(inputPath, outputPath, key);
  const info = await stat(outputPath);
  console.log(JSON.stringify({ output: outputPath, size: info.size, sha256: await sha256File(outputPath) }));
}

void main();
