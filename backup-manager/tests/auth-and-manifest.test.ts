import { describe, expect, it } from "vitest";
import { createSessionToken, verifyPassword, verifySessionToken } from "../lib/auth";
import { BackupManifest, objectKeysFor, summarizeManifests, validateManifest } from "../lib/manifest";

describe("dashboard authentication helpers", () => {
  it("verifies passwords in constant-time fashion", () => {
    expect(verifyPassword("correct horse", "correct horse")).toBe(true);
    expect(verifyPassword("wrong", "correct horse")).toBe(false);
    expect(verifyPassword("correct horse", "")).toBe(false);
  });

  it("creates and verifies unexpired session tokens", () => {
    const token = createSessionToken("session-secret", 3600, 1000);
    expect(verifySessionToken(token, "session-secret", 2000)).toBe(true);
    expect(verifySessionToken(token, "session-secret", 5000)).toBe(false);
    expect(verifySessionToken(token, "wrong-secret", 2000)).toBe(false);
    expect(verifySessionToken(token.slice(0, -2) + "xx", "session-secret", 2000)).toBe(false);
  });
});

function manifest(partial: Partial<BackupManifest>): BackupManifest {
  return {
    version: 1,
    runId: "run-1",
    startedAt: "2026-12-26T18:30:00.000Z",
    finishedAt: "2026-12-26T18:31:00.000Z",
    status: "success",
    source: "test",
    artifacts: [
      {
        type: "database",
        objectKey: "thinkflow-backups/database/2026/12/26/db.dump.enc",
        plaintextSha256: "a".repeat(64),
        plaintextSize: 100,
        encryptedSha256: "b".repeat(64),
        encryptedSize: 120,
        encryption: { algorithm: "aes-256-gcm", nonce: "n", tag: "t" },
      },
    ],
    errors: [],
    ...partial,
  };
}

describe("manifests", () => {
  it("builds dated R2 object keys", () => {
    const keys = objectKeysFor(new Date("2026-12-26T18:30:00.000Z"), "RUN1");
    expect(keys.database).toBe("thinkflow-backups/database/2026/12/26/thinkflow-db-RUN1.dump.enc");
    expect(keys.audio).toBe("thinkflow-backups/audio/2026/12/26/thinkflow-audio-RUN1.zip.enc");
    expect(keys.manifest).toBe("thinkflow-backups/manifests/2026/12/26/RUN1.json");
  });

  it("validates manifest shape", () => {
    expect(validateManifest(manifest({})).runId).toBe("run-1");
    expect(() => validateManifest({ nope: true })).toThrow("Invalid backup manifest");
  });

  it("summarizes latest successes and alerts on latest failure", () => {
    const ok = manifest({ runId: "ok", finishedAt: "2026-12-26T18:31:00.000Z" });
    const failed = manifest({
      runId: "bad",
      finishedAt: "2026-12-26T19:31:00.000Z",
      status: "failed",
      artifacts: [],
      errors: [{ type: "audio", message: "boom" }],
    });
    const summary = summarizeManifests([ok, failed], new Date("2026-12-26T20:00:00.000Z"));
    expect(summary.successfulRuns).toBe(1);
    expect(summary.failedRuns).toBe(1);
    expect(summary.lastSuccessfulAt).toBe(ok.finishedAt);
    expect(summary.alerts.join(" ")).toContain("Latest backup run failed");
  });
});
