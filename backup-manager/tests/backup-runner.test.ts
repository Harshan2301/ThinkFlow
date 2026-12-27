import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runBackup, BackupUploader } from "../lib/backup-runner";
import { decryptFile, parseEncryptionKey } from "../lib/crypto-vault";

let dir: string | null = null;
afterEach(async () => {
  if (dir) await rm(dir, { recursive: true, force: true });
  dir = null;
});

function makeUploader(failAudio = false) {
  const objects = new Map<string, Buffer>();
  const uploader: BackupUploader = {
    async uploadEncrypted(args) {
      if (failAudio && args.key.includes("/audio/")) throw new Error("simulated R2 upload failure");
      const bytes = await readFile(args.localPath);
      objects.set(args.key, bytes);
      return { size: bytes.length, sha256: args.sha256 };
    },
    async uploadManifest(args) {
      const bytes = Buffer.from(args.body, "utf8");
      objects.set(args.key, bytes);
      return { size: bytes.length };
    },
  };
  return { objects, uploader };
}

describe("backup runner", () => {
  it("encrypts, uploads both artifacts, verifies hashes, and writes a success manifest", async () => {
    dir = await mkdtemp(join(tmpdir(), "tfb-runner-"));
    const key = parseEncryptionKey("33".repeat(32));
    const { objects, uploader } = makeUploader();
    const result = await runBackup({
      encryptionKey: key,
      bucket: "thinkflow-backups",
      now: () => new Date("2026-12-26T18:30:00.000Z"),
      dumpDatabase: async (tmpDir) => {
        const path = join(tmpDir, "db.dump");
        await writeFile(path, "fixture-db-archive");
        return { path };
      },
      fetchAudio: async (tmpDir) => {
        const path = join(tmpDir, "audio.zip");
        await writeFile(path, "fixture-audio-zip");
        return { path, fileCount: 2 };
      },
      uploader,
    });

    expect(result.success).toBe(true);
    expect(result.manifest.status).toBe("success");
    expect(result.manifest.artifacts.map((a) => a.type).sort()).toEqual(["audio", "database"]);
    expect([...objects.keys()].some((k) => k.includes("/database/"))).toBe(true);
    expect([...objects.keys()].some((k) => k.includes("/audio/"))).toBe(true);
    expect([...objects.keys()].some((k) => k.includes("/manifests/"))).toBe(true);

    const dbKey = result.manifest.artifacts.find((a) => a.type === "database")!.objectKey;
    const encPath = join(dir, "db.enc");
    const decPath = join(dir, "db.dec");
    await writeFile(encPath, objects.get(dbKey)!);
    await decryptFile(encPath, decPath, key);
    expect(await readFile(decPath, "utf8")).toBe("fixture-db-archive");
  });

  it("marks the run failed on partial artifact failure", async () => {
    const key = parseEncryptionKey("44".repeat(32));
    const { uploader } = makeUploader(true);
    const result = await runBackup({
      encryptionKey: key,
      bucket: "thinkflow-backups",
      now: () => new Date("2026-12-26T18:30:00.000Z"),
      dumpDatabase: async (tmpDir) => {
        const path = join(tmpDir, "db.dump");
        await writeFile(path, "fixture-db-archive");
        return { path };
      },
      fetchAudio: async (tmpDir) => {
        const path = join(tmpDir, "audio.zip");
        await writeFile(path, "fixture-audio-zip");
        return { path, fileCount: 1 };
      },
      uploader,
    });

    expect(result.success).toBe(false);
    expect(result.manifest.status).toBe("failed");
    expect(result.manifest.errors.map((e) => e.type)).toContain("audio");
    expect(result.manifest.artifacts.map((a) => a.type)).toEqual(["database"]);
  });
});
