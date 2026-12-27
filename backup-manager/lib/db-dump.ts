import { spawn } from "node:child_process";
import { stat } from "node:fs/promises";

export interface PgConnectionEnv {
  host: string;
  port: string;
  user: string;
  password: string;
  database: string;
}

export interface CommandResult {
  code: number;
}

export type CommandRunner = (file: string, args: string[], env: Record<string, string>) => Promise<CommandResult>;

export function pgEnvFromEnv(env: NodeJS.ProcessEnv = process.env): PgConnectionEnv {
  const host = env.PGHOST;
  const port = env.PGPORT ?? "5432";
  const user = env.PGUSER;
  const password = env.PGPASSWORD;
  const database = env.PGDATABASE;
  const missing = [
    !host && "PGHOST",
    !user && "PGUSER",
    !password && "PGPASSWORD",
    !database && "PGDATABASE",
  ].filter(Boolean);
  if (missing.length) throw new Error(`Missing database environment variables: ${missing.join(", ")}`);
  return { host: host!, port, user: user!, password: password!, database: database! };
}

export function buildPgDumpArgs(conn: PgConnectionEnv, outputPath: string): string[] {
  return [
    "-h", conn.host,
    "-p", conn.port,
    "-U", conn.user,
    "-d", conn.database,
    "-Fc",
    "--no-owner",
    "--no-acl",
    "-f", outputPath,
  ];
}

export function buildPgRestoreListArgs(outputPath: string): string[] {
  return ["--list", outputPath];
}

const defaultRun: CommandRunner = (file, args, env) =>
  new Promise((resolve, reject) => {
    const child = spawn(file, args, { env: env as NodeJS.ProcessEnv, stdio: ["ignore", "pipe", "pipe"] });
    child.stdout.resume();
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      if (stderr.length < 8192) stderr += String(chunk);
    });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code: code ?? 1 }));
  });

export async function createDatabaseBackup(args: {
  env?: NodeJS.ProcessEnv;
  outputPath: string;
  runCommand?: CommandRunner;
}): Promise<{ path: string; size: number }> {
  const run = args.runCommand ?? defaultRun;
  const conn = pgEnvFromEnv(args.env ?? process.env);
  const childEnv: Record<string, string> = { ...(args.env ?? process.env) as Record<string, string>, PGPASSWORD: conn.password };
  const dump = await run("pg_dump", buildPgDumpArgs(conn, args.outputPath), childEnv);
  if (dump.code !== 0) throw new Error(`pg_dump failed with exit code ${dump.code}`);
  const verify = await run("pg_restore", buildPgRestoreListArgs(args.outputPath), childEnv);
  if (verify.code !== 0) throw new Error(`pg_restore --list verification failed with exit code ${verify.code}`);
  const info = await stat(args.outputPath);
  if (info.size === 0) throw new Error("pg_dump produced an empty archive");
  return { path: args.outputPath, size: info.size };
}
