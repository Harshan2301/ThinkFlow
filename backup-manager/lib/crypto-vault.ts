import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { open, rm, stat } from "node:fs/promises";
import { pipeline } from "node:stream/promises";

const MAGIC = Buffer.from("TFB1", "utf8");
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
export const ENCRYPTED_HEADER_BYTES = MAGIC.length + NONCE_BYTES + TAG_BYTES;

export function generateEncryptionKeyBase64(): string {
  return randomBytes(32).toString("base64");
}

export function parseEncryptionKey(value: string | undefined): Buffer {
  if (!value) throw new Error("BACKUP_ENCRYPTION_KEY is not configured");
  const trimmed = value.trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, "hex");
  }
  const normalized = trimmed.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const decoded = Buffer.from(padded, "base64");
  if (decoded.length !== 32) {
    throw new Error("BACKUP_ENCRYPTION_KEY must decode to exactly 32 bytes");
  }
  return decoded;
}

export interface EncryptionResult {
  nonce: string;
  tag: string;
}

export async function encryptFile(inputPath: string, outputPath: string, key: Buffer): Promise<EncryptionResult> {
  if (key.length !== 32) throw new Error("AES-256-GCM key must be 32 bytes");
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  const header = Buffer.concat([MAGIC, nonce, Buffer.alloc(TAG_BYTES)]);
  const out = createWriteStream(outputPath, { flags: "w" });
  await new Promise<void>((resolve, reject) => {
    out.write(header, (error) => (error ? reject(error) : resolve()));
  });
  await pipeline(createReadStream(inputPath), cipher, out);
  const tag = cipher.getAuthTag();
  const handle = await open(outputPath, "r+");
  try {
    await handle.write(tag, 0, tag.length, MAGIC.length + NONCE_BYTES);
  } finally {
    await handle.close();
  }
  return { nonce: nonce.toString("base64"), tag: tag.toString("base64") };
}

export async function decryptFile(inputPath: string, outputPath: string, key: Buffer): Promise<void> {
  if (key.length !== 32) throw new Error("AES-256-GCM key must be 32 bytes");
  const info = await stat(inputPath);
  if (info.size < ENCRYPTED_HEADER_BYTES) throw new Error("Encrypted backup is too short");
  const handle = await open(inputPath, "r");
  let header: Buffer;
  try {
    header = Buffer.alloc(ENCRYPTED_HEADER_BYTES);
    await handle.read(header, 0, header.length, 0);
  } finally {
    await handle.close();
  }
  if (!header.subarray(0, MAGIC.length).equals(MAGIC)) {
    throw new Error("Encrypted backup header is invalid");
  }
  const nonce = header.subarray(MAGIC.length, MAGIC.length + NONCE_BYTES);
  const tag = header.subarray(MAGIC.length + NONCE_BYTES, ENCRYPTED_HEADER_BYTES);
  const decipher = createDecipheriv("aes-256-gcm", key, nonce);
  decipher.setAuthTag(tag);
  try {
    await pipeline(createReadStream(inputPath, { start: ENCRYPTED_HEADER_BYTES }), decipher, createWriteStream(outputPath, { flags: "w" }));
  } catch {
    await rm(outputPath, { force: true });
    throw new Error("Decryption failed: wrong key or corrupted backup");
  }
}
