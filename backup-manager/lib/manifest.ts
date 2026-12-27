export type ArtifactType = "database" | "audio";
export type BackupStatus = "success" | "failed";

export interface ArtifactManifest {
  type: ArtifactType;
  objectKey: string;
  plaintextSha256: string;
  plaintextSize: number;
  encryptedSha256: string;
  encryptedSize: number;
  encryption: {
    algorithm: "aes-256-gcm";
    nonce: string;
    tag: string;
  };
  fileCount?: number;
}

export interface BackupError {
  type: ArtifactType | "manifest" | "worker";
  message: string;
}

export interface BackupManifest {
  version: 1;
  runId: string;
  startedAt: string;
  finishedAt: string;
  status: BackupStatus;
  source: string;
  artifacts: ArtifactManifest[];
  errors: BackupError[];
}

export interface BackupOverview {
  configured: boolean;
  totalRuns: number;
  successfulRuns: number;
  failedRuns: number;
  lastSuccessfulAt: string | null;
  latestDatabaseSuccess: BackupManifest | null;
  latestAudioSuccess: BackupManifest | null;
  totalEncryptedBytes: number;
  alerts: string[];
  recent: BackupManifest[];
}

export function makeRunId(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

export function objectKeysFor(date: Date, runId: string) {
  const y = String(date.getUTCFullYear());
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  const prefix = `thinkflow-backups`;
  return {
    database: `${prefix}/database/${y}/${m}/${d}/thinkflow-db-${runId}.dump.enc`,
    audio: `${prefix}/audio/${y}/${m}/${d}/thinkflow-audio-${runId}.zip.enc`,
    manifest: `${prefix}/manifests/${y}/${m}/${d}/${runId}.json`,
  };
}

export function validateManifest(value: unknown): BackupManifest {
  if (!value || typeof value !== "object") throw new Error("Invalid backup manifest");
  const m = value as BackupManifest;
  if (m.version !== 1 || typeof m.runId !== "string" || !Array.isArray(m.artifacts) || !Array.isArray(m.errors)) {
    throw new Error("Invalid backup manifest");
  }
  if (m.status !== "success" && m.status !== "failed") throw new Error("Invalid backup manifest status");
  return m;
}

export function summarizeManifests(manifests: BackupManifest[], now = new Date()): BackupOverview {
  const sorted = [...manifests].sort((a, b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt));
  const successful = sorted.filter((m) => m.status === "success");
  const latestDatabaseSuccess =
    sorted.find((m) => m.status === "success" && m.artifacts.some((a) => a.type === "database")) ?? null;
  const latestAudioSuccess =
    sorted.find((m) => m.status === "success" && m.artifacts.some((a) => a.type === "audio")) ?? null;
  const totalEncryptedBytes = successful.reduce(
    (sum, m) => sum + m.artifacts.reduce((s, a) => s + a.encryptedSize, 0),
    0,
  );
  const alerts: string[] = [];
  if (sorted.length === 0) alerts.push("No backup manifests found in cloud storage");
  if (sorted[0]?.status === "failed") alerts.push("Latest backup run failed");
  const lastSuccess = successful[0] ?? null;
  if (lastSuccess && now.getTime() - Date.parse(lastSuccess.finishedAt) > 36 * 60 * 60 * 1000) {
    alerts.push("No successful backup in the last 36 hours");
  }
  if (!lastSuccess && sorted.length > 0) alerts.push("No successful backup recorded");
  return {
    configured: true,
    totalRuns: sorted.length,
    successfulRuns: successful.length,
    failedRuns: sorted.filter((m) => m.status === "failed").length,
    lastSuccessfulAt: lastSuccess?.finishedAt ?? null,
    latestDatabaseSuccess,
    latestAudioSuccess,
    totalEncryptedBytes,
    alerts,
    recent: sorted.slice(0, 10),
  };
}
