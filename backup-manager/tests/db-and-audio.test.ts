import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { fetchAudioArchive } from "../lib/audio-fetch";
import { buildPgDumpArgs, createDatabaseBackup, PgConnectionEnv } from "../lib/db-dump";

let dir: string | null = null;
afterEach(async () => {
  if (dir) await rm(dir, { recursive: true, force: true });
  dir = null;
});

const conn: PgConnectionEnv = {
  host: "postgres.railway.internal",
  port: "5432",
  user: "postgres",
  password: "sentinel-password",
  database: "railway",
};

describe("database backup commands", () => {
  it("builds a custom-format pg_dump without credentials in arguments", () => {
    const args = buildPgDumpArgs(conn, "/tmp/out.dump");
    expect(args).toContain("-Fc");
    expect(args).toContain("--no-owner");
    expect(args).toContain("--no-acl");
    expect(args.join(" ")).not.toContain(conn.password);
  });

  it("runs pg_dump then pg_restore --list verification with mocked commands", async () => {
    dir = await mkdtemp(join(tmpdir(), "tfb-db-"));
    const outputPath = join(dir, "out.dump");
    const calls: string[] = [];
    const result = await createDatabaseBackup({
      env: { NODE_ENV: "test", PGHOST: conn.host, PGPORT: conn.port, PGUSER: conn.user, PGPASSWORD: conn.password, PGDATABASE: conn.database },
      outputPath,
      runCommand: async (file, args, env) => {
        calls.push(file);
        expect(env.PGPASSWORD).toBe(conn.password);
        if (file === "pg_dump") {
          const outIndex = args.indexOf("-f");
          await writeFile(args[outIndex + 1], "fixture dump");
        }
        return { code: 0 };
      },
    });
    expect(calls).toEqual(["pg_dump", "pg_restore"]);
    expect(result.size).toBeGreaterThan(0);
  });

  it("fails when archive verification fails", async () => {
    dir = await mkdtemp(join(tmpdir(), "tfb-db-"));
    const outputPath = join(dir, "out.dump");
    await expect(
      createDatabaseBackup({
        env: { NODE_ENV: "test", PGHOST: conn.host, PGPORT: conn.port, PGUSER: conn.user, PGPASSWORD: conn.password, PGDATABASE: conn.database },
        outputPath,
        runCommand: async (file, args) => {
          if (file === "pg_dump") await writeFile(args[args.indexOf("-f") + 1], "x");
          return { code: file === "pg_dump" ? 0 : 1 };
        },
      }),
    ).rejects.toThrow("pg_restore --list verification failed");
  });
});

describe("audio archive fetch", () => {
  it("streams the backend archive and reads count headers", async () => {
    dir = await mkdtemp(join(tmpdir(), "tfb-audio-"));
    const outputPath = join(dir, "audio.zip");
    let seenSecret = "";
    const fetchImpl = (async (_url: unknown, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      seenSecret = headers["X-Backup-Secret"] ?? "";
      return new Response(Buffer.from("zip-fixture"), {
        status: 200,
        headers: {
          "x-backup-file-count": "2",
          "x-backup-total-bytes": "123",
          "x-backup-manifest-sha256": "abc123",
        },
      });
    }) as typeof fetch;
    const result = await fetchAudioArchive({
      backendUrl: "http://backend.railway.internal:8080",
      secret: "sentinel-backup-secret",
      outputPath,
      fetchImpl,
    });
    expect(seenSecret).toBe("sentinel-backup-secret");
    expect(result.fileCount).toBe(2);
    expect(await readFile(outputPath, "utf8")).toBe("zip-fixture");
  });

  it("rejects non-OK backend export responses", async () => {
    dir = await mkdtemp(join(tmpdir(), "tfb-audio-"));
    const fetchImpl = (async () => new Response("no", { status: 404 })) as typeof fetch;
    await expect(
      fetchAudioArchive({
        backendUrl: "http://backend.railway.internal:8080",
        secret: "sentinel",
        outputPath: join(dir, "audio.zip"),
        fetchImpl,
      }),
    ).rejects.toThrow("status 404");
  });
});
