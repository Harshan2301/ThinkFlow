import { redirect } from "next/navigation";
import LogoutButton from "@/components/LogoutButton";
import { getBackupOverview } from "@/lib/backup-store";
import { isAuthenticated } from "@/lib/session-server";

export const dynamic = "force-dynamic";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = units[0];
  for (const next of units) {
    unit = next;
    if (value < 1024) break;
    value /= 1024;
  }
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${unit}`;
}

function formatTime(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString();
}

function shortHash(value: string | undefined): string {
  return value ? `${value.slice(0, 12)}…` : "—";
}

export default async function DashboardPage() {
  if (!(await isAuthenticated())) redirect("/login");
  const overview = await getBackupOverview();
  const db = overview.latestDatabaseSuccess?.artifacts.find((a) => a.type === "database");
  const audio = overview.latestAudioSuccess?.artifacts.find((a) => a.type === "audio");

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">ThinkFlow Backup Manager</p>
          <h1 className="mt-2 text-4xl font-bold">Backup overview</h1>
          <p className="mt-2 max-w-2xl text-slate-300">
            Read-only status for encrypted PostgreSQL and audio backups stored in Cloudflare R2.
            Backups are executed by the separate Railway Cron worker.
          </p>
        </div>
        <LogoutButton />
      </header>

      {!overview.configured ? (
        <section className="mt-8 rounded-2xl border border-warn/40 bg-warn/10 p-5 text-amber-100">
          Cloud storage is not configured for this dashboard deployment. Set the R2 and database
          variables listed in `.env.example` on the server only.
        </section>
      ) : null}

      {overview.alerts.length ? (
        <section className="mt-6 space-y-2">
          {overview.alerts.map((alert) => (
            <div key={alert} className="rounded-xl border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-red-100">
              {alert}
            </div>
          ))}
        </section>
      ) : null}

      <section className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-line bg-panel p-5">
          <p className="text-sm text-slate-400">Last successful backup</p>
          <p className="mt-2 text-xl font-semibold">{formatTime(overview.lastSuccessfulAt)}</p>
          <p className="mt-1 text-sm text-slate-400">Finish time of the latest successful run</p>
        </div>
        <div className="rounded-2xl border border-line bg-panel p-5">
          <p className="text-sm text-slate-400">Latest database backup</p>
          <p className="mt-2 text-xl font-semibold">{formatTime(overview.latestDatabaseSuccess?.finishedAt ?? null)}</p>
          <p className="mt-1 text-sm text-slate-400">
            {db ? `${formatBytes(db.encryptedSize)} encrypted · SHA-256 ${shortHash(db.encryptedSha256)}` : "No successful database backup"}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-panel p-5">
          <p className="text-sm text-slate-400">Latest audio backup</p>
          <p className="mt-2 text-xl font-semibold">{formatTime(overview.latestAudioSuccess?.finishedAt ?? null)}</p>
          <p className="mt-1 text-sm text-slate-400">
            {audio ? `${formatBytes(audio.encryptedSize)} encrypted · SHA-256 ${shortHash(audio.encryptedSha256)}` : "No successful audio backup"}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-panel p-5">
          <p className="text-sm text-slate-400">Runs / verified data</p>
          <p className="mt-2 text-xl font-semibold">
            {overview.successfulRuns} success · {overview.failedRuns} failed
          </p>
          <p className="mt-1 text-sm text-slate-400">{formatBytes(overview.totalEncryptedBytes)} in successful encrypted artifacts</p>
        </div>
      </section>

      <section className="mt-8 overflow-hidden rounded-2xl border border-line bg-panel">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold">Backup history</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-white/5 text-slate-300">
              <tr>
                <th className="px-5 py-3 font-medium">Finished</th>
                <th className="px-5 py-3 font-medium">Run</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Artifacts</th>
                <th className="px-5 py-3 font-medium">Errors</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {overview.recent.map((run) => (
                <tr key={run.runId}>
                  <td className="px-5 py-4">{formatTime(run.finishedAt)}</td>
                  <td className="px-5 py-4 font-mono text-xs">{run.runId}</td>
                  <td className="px-5 py-4">
                    <span
                      className={
                        run.status === "success"
                          ? "rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-200"
                          : "rounded-full bg-red-500/15 px-2.5 py-1 text-xs font-semibold text-red-200"
                      }
                    >
                      {run.status}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    {run.artifacts.map((a) => (
                      <div key={a.type} className="mb-1 last:mb-0">
                        <span className="font-medium capitalize">{a.type}</span>: {formatBytes(a.encryptedSize)} · SHA-256{" "}
                        {shortHash(a.encryptedSha256)}
                        {a.fileCount !== undefined ? ` · ${a.fileCount} files` : ""}
                      </div>
                    ))}
                  </td>
                  <td className="px-5 py-4">{run.errors.length ? `${run.errors.length} (${run.errors.map((e) => e.type).join(", ")})` : "—"}</td>
                </tr>
              ))}
              {overview.recent.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-400">
                    No backup manifests found yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-8 rounded-2xl border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold">Restore availability</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
          Restoration is manual and must target a separate empty test database first. Never restore
          directly over the live production database. Decrypt a backup with the offline
          `BACKUP_ENCRYPTION_KEY`, verify its SHA-256 against the manifest, then run
          `pg_restore --list` before any restore. See the project README for the full procedure.
        </p>
      </section>
    </main>
  );
}
