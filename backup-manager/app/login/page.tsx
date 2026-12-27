import LoginForm from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <section className="w-full max-w-md rounded-3xl border border-line bg-panel p-8 shadow-soft">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">ThinkFlow Backup Manager</p>
        <h1 className="mt-3 text-3xl font-bold">Secure sign-in</h1>
        <p className="mt-2 text-sm leading-6 text-slate-300">
          This dashboard is read-only. Backups are executed by the separate Railway Cron worker.
        </p>
        <div className="mt-6">
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
