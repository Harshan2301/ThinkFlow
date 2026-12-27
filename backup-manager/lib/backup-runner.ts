import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { encryptFile } from "./crypto-vault";
import { sha256File } from "./hash";
import {
  BackupError,
  BackupManifest,
  ArtifactManifest,
  ArtifactType,
  makeRunId,
  objectKeysFor,
} from "./manifest";

export interface UploadEncryptedArgs {
  localPath: string;
  key: string;
  contentType: string;
  sha256: string;
}

export interface BackupUploader {
  uploadEncrypted: (args: UploadEncryptedArgs) => Promise<{ size: number; sha256: string }>;
  uploadManifest: (args: { key: string; body: string }) => Promise<{ size: number }>;
}

export interface ProducedArtifact {
  path: string;
  fileCount?: number;
}

export interface BackupRunnerDeps {
  encryptionKey: Buffer;
  bucket: string;
  now?: () => Date;
  dumpDatabase: (tmpDir: string) => Promise<ProducedArtifact>;
  fetchAudio: (tmpDir: string) => Promise<ProducedArtifact>;
  uploader: BackupUploader;
}

export interface BackupRunResult {
  manifest: BackupManifest;
  manifestUploaded: boolean;
  success: boolean;
}

function errorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : "Unknown backup error";
  return raw.slice(0, 300);
}

export async function runBackup(deps: BackupRunnerDeps): Promise<BackupRunResult> {
  const now = deps.now ?? (() => new Date());
  const startedAt = now();
  const runId = makeRunId(startedAt);
  const keys = objectKeysFor(startedAt, runId);
  const artifacts: ArtifactManifest[] = [];
  const errors: BackupError[] = [];
  const tmpDir = await mkdtemp(join(tmpdir(), "thinkflow-backup-"));

  async function handle(
    type: ArtifactType,
    producer: (tmpDir: string) => Promise<ProducedArtifact>,
    objectKey: string,
    contentType: string,
  ): Promise<void> {
    try {
      const produced = await producer(tmpDir);
      const plaintextInfo = await stat(produced.path);
      const plaintextSha256 = await sha256File(produced.path);
      const encryptedPath = join(tmpDir, `${type}.enc`);
      const enc = await encryptFile(produced.path, encryptedPath, deps.encryptionKey);
      const encryptedSha256 = await sha256File(encryptedPath);
      const uploaded = await deps.uploader.uploadEncrypted({
        localPath: encryptedPath,
        key: objectKey,
        contentType,
        sha256: encryptedSha256,
      });
      if (uploaded.sha256.toLowerCase() !== encryptedSha256.toLowerCase()) {
        throw new Error("Uploaded encrypted object SHA-256 verification failed");
      }
      artifacts.push({
        type,
        objectKey,
        plaintextSha256,
        plaintextSize: plaintextInfo.size,
        encryptedSha256,
        encryptedSize: uploaded.size,
        encryption: { algorithm: "aes-256-gcm", nonce: enc.nonce, tag: enc.tag },
        ...(produced.fileCount !== undefined ? { fileCount: produced.fileCount } : {}),
      });
    } catch (error) {
      errors.push({ type, message: errorMessage(error) });
    }
  }

  try {
    await handle("database", deps.dumpDatabase, keys.database, "application/octet-stream");
    await handle("audio", deps.fetchAudio, keys.audio, "application/zip");

    let status: BackupManifest["status"] = errors.length === 0 && artifacts.length === 2 ? "success" : "failed";
    let manifest: BackupManifest = {
      version: 1,
      runId,
      startedAt: startedAt.toISOString(),
      finishedAt: now().toISOString(),
      status,
      source: "railway-postgres+backend-volume",
      artifacts,
      errors,
    };

    let manifestUploaded = false;
    try {
      await deps.uploader.uploadManifest({ key: keys.manifest, body: JSON.stringify(manifest, null, 2) });
      manifestUploaded = true;
    } catch (error) {
      manifest = {
        ...manifest,
        status: "failed",
        finishedAt: now().toISOString(),
        errors: [...manifest.errors, { type: "manifest", message: errorMessage(error) }],
      };
    }
    return { manifest, manifestUploaded, success: manifest.status === "success" && manifestUploaded };
  } finally {
    await rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
