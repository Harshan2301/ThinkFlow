import { join } from "node:path";
import { tmpdir } from "node:os";
import { fetchAudioArchive } from "../lib/audio-fetch";
import { runBackup } from "../lib/backup-runner";
import { parseEncryptionKey } from "../lib/crypto-vault";
import { createDatabaseBackup, pgEnvFromEnv } from "../lib/db-dump";
import { acquireFileLock } from "../lib/lock";
import { createR2Client, r2ConfigFromEnv, uploadEncryptedFile, uploadManifestText } from "../lib/r2";

function log(event: string, fields: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ event, time: new Date().toISOString(), ...fields }));
}

async function main(): Promise<void> {
  const lockPath = process.env.BACKUP_LOCK_FILE ?? join(tmpdir(), "thinkflow-backup.lock");
  let release: (() => Promise<void>) | null = null;
  let client: ReturnType<typeof createR2Client> | null = null;
  try {
    release = await acquireFileLock(lockPath);
    const encryptionKey = parseEncryptionKey(process.env.BACKUP_ENCRYPTION_KEY);
    const r2 = r2ConfigFromEnv();
    client = createR2Client(r2);
    const backendUrl = process.env.BACKEND_PRIVATE_URL;
    if (!backendUrl) throw new Error("BACKEND_PRIVATE_URL is not configured");

    log("backup_started");
    const result = await runBackup({
      encryptionKey,
      bucket: r2.bucket,
      dumpDatabase: async (tmpDir) => {
        // Validate required PG variables early; values are only passed to pg_dump env.
        pgEnvFromEnv();
        return createDatabaseBackup({ outputPath: join(tmpDir, "thinkflow.dump") });
      },
      fetchAudio: async (tmpDir) => {
        const fetched = await fetchAudioArchive({
          backendUrl,
          secret: process.env.BACKUP_API_SECRET,
          outputPath: join(tmpDir, "audio.zip"),
        });
        return { path: fetched.path, fileCount: fetched.fileCount };
      },
      uploader: {
        uploadEncrypted: (args) =>
          uploadEncryptedFile({ client: client!, bucket: r2.bucket, key: args.key, localPath: args.localPath, contentType: args.contentType, sha256: args.sha256 }),
        uploadManifest: (args) => uploadManifestText({ client: client!, bucket: r2.bucket, key: args.key, body: args.body }),
      },
    });

    log("backup_finished", {
      runId: result.manifest.runId,
      status: result.manifest.status,
      manifestUploaded: result.manifestUploaded,
      artifacts: result.manifest.artifacts.map((a) => a.type),
      errors: result.manifest.errors.map((e) => e.type),
    });
    process.exitCode = result.success ? 0 : 1;
  } catch (error) {
    log("backup_worker_error", { message: error instanceof Error ? error.message.slice(0, 300) : "Unknown error" });
    process.exitCode = 1;
  } finally {
    client?.destroy();
    if (release) await release();
  }
}

void main();
