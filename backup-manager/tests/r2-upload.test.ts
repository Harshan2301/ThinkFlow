import { describe, expect, it } from "vitest";
import { verifyUploadedObject } from "../lib/r2";

function mockClient(head: { ContentLength: number; Metadata?: Record<string, string> }) {
  return {
    send: async () => head,
  } as never;
}

describe("R2 uploaded object verification", () => {
  it("passes when size and SHA-256 metadata match", async () => {
    const sha = "a".repeat(64);
    const result = await verifyUploadedObject({
      client: mockClient({ ContentLength: 123, Metadata: { sha256: sha.toUpperCase() } }),
      bucket: "thinkflow-backups",
      key: "k",
      expectedSize: 123,
      expectedSha256: sha,
    });
    expect(result).toEqual({ size: 123, sha256: sha });
  });

  it("fails when SHA-256 metadata is missing", async () => {
    await expect(
      verifyUploadedObject({
        client: mockClient({ ContentLength: 123 }),
        bucket: "thinkflow-backups",
        key: "k",
        expectedSize: 123,
        expectedSha256: "b".repeat(64),
      }),
    ).rejects.toThrow("metadata is missing");
  });

  it("fails when SHA-256 metadata mismatches", async () => {
    await expect(
      verifyUploadedObject({
        client: mockClient({ ContentLength: 123, Metadata: { sha256: "c".repeat(64) } }),
        bucket: "thinkflow-backups",
        key: "k",
        expectedSize: 123,
        expectedSha256: "b".repeat(64),
      }),
    ).rejects.toThrow("SHA-256 verification failed");
  });

  it("fails when size mismatches", async () => {
    await expect(
      verifyUploadedObject({
        client: mockClient({ ContentLength: 124, Metadata: { sha256: "b".repeat(64) } }),
        bucket: "thinkflow-backups",
        key: "k",
        expectedSize: 123,
        expectedSha256: "b".repeat(64),
      }),
    ).rejects.toThrow("size verification failed");
  });
});
