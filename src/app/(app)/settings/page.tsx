import { envKeys } from "@/lib/env";

export default function SettingsPage() {
  return (
    <section className="space-y-8">
      <div className="max-w-3xl">
        <p className="text-sm font-semibold uppercase text-binder-teal">Settings</p>
        <h1 className="mt-2 text-4xl font-bold text-binder-ink sm:text-5xl">Configuration</h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-slate-700">
          Environment variable checklist for private app access, Google Sheets, and the
          Pokemon API. Values stay server-side and should live in .env.local.
        </p>
      </div>

      <div className="grid gap-3">
        {envKeys.map((key) => (
          <div
            className="flex flex-col gap-2 rounded-md p-4 binder-card sm:flex-row sm:items-center sm:justify-between"
            key={key}
          >
            <span className="font-mono text-sm font-semibold text-binder-ink">{key}</span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
              Phase 2+
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
