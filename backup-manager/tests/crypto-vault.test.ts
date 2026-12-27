import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { decryptFile, encryptFile, parseEncryptionKey } from "../lib/crypto-vault";
import { sha256Buffer, sha256File, verifyFileSha256 } from "../lib/hash";

let dir: string | null = null;
afterEach(async () => {
  if (dir) await rm(dir, { recursive: true, force: true });
  dir = null;
});

describe("AES-256-GCM streaming vault", () => {
  it("round-trips a file and verifies SHA-256", async () => {
    dir = await mkdtemp(join(tmpdir(), "tfb-crypto-"));
    const plain = join(dir, "plain.bin");
    const enc = join(dir, "plain.enc");
    const dec = join(dir, "plain.dec");
    const content = Buffer.from("thinkflow fixture bytes\nsecond line\n");
    await writeFile(plain, content);
    const key = parseEncryptionKey("00".repeat(31) + "01");
    const result = await encryptFile(plain, enc, key);
    expect(result.nonce).toBeTruthy();
    expect(result.tag).toBeTruthy();
    await decryptFile(enc, dec, key);
    expect(await readFile(dec)).toEqual(content);
    expect(await sha256File(plain)).toBe(sha256Buffer(content));
    expect(await verifyFileSha256(plain, sha256Buffer(content))).toBe(true);
  });

  it("rejects the wrong key and tampered ciphertext", async () => {
    dir = await mkdtemp(join(tmpdir(), "tfb-crypto-"));
    const plain = join(dir, "plain.bin");
    const enc = join(dir, "plain.enc");
    const dec = join(dir, "plain.dec");
    await writeFile(plain, "secret fixture");
    const key = parseEncryptionKey("11".repeat(32));
    const wrong = parseEncryptionKey("22".repeat(32));
    await encryptFile(plain, enc, key);
    await expect(decryptFile(enc, dec, wrong)).rejects.toThrow("wrong key or corrupted");

    const bytes = await readFile(enc);
    bytes[bytes.length - 1] = bytes[bytes.length - 1] ^ 0xff;
    await writeFile(enc, bytes);
    await expect(decryptFile(enc, dec, key)).rejects.toThrow("wrong key or corrupted");
  });

  it("parses hex and base64 32-byte keys only", () => {
    expect(parseEncryptionKey("ab".repeat(32))).toHaveLength(32);
    expect(parseEncryptionKey(Buffer.alloc(32, 7).toString("base64"))).toHaveLength(32);
    expect(() => parseEncryptionKey("too-short")).toThrow("32 bytes");
  });
});
