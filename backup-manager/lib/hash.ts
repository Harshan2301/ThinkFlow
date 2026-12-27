import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";

export function sha256Buffer(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex");
}

export async function sha256File(path: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) {
    hash.update(chunk as Buffer);
  }
  return hash.digest("hex");
}

export async function verifyFileSha256(path: string, expectedSha256: string): Promise<boolean> {
  const actual = await sha256File(path);
  return actual.toLowerCase() === expectedSha256.toLowerCase();
}
