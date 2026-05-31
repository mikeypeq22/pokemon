import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";
import {
  authCookieName,
  getReturnToPath,
  isAuthConfigured,
  verifySessionToken
} from "@/lib/auth/session";

type LoginPageProps = {
  searchParams: Promise<{
    returnTo?: string;
    setup?: string;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const returnTo = getReturnToPath(params.returnTo);
  const isConfigured = isAuthConfigured();

  if (isConfigured) {
    const cookieStore = await cookies();
    const existingSession = cookieStore.get(authCookieName)?.value;

    if (await verifySessionToken(existingSession)) {
      redirect(returnTo);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8 sm:px-6">
      <section className="w-full max-w-md rounded-md binder-surface p-6 sm:p-8" aria-labelledby="login-title">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-binder-red text-white shadow-sm">
            <ShieldCheck aria-hidden="true" className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-black uppercase text-binder-teal">Private Binder</p>
            <h1 className="text-2xl font-black text-binder-ink" id="login-title">
              Sign in
            </h1>
          </div>
        </div>

        <p className="mt-5 text-base leading-7 text-slate-700">
          This protects your collection, Google Sheets write access, and card notes behind a
          private app password.
        </p>

        {!isConfigured ? (
          <div className="mt-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900" role="alert">
            <strong className="font-black">Setup needed:</strong> add{" "}
            <code className="rounded bg-white px-1 py-0.5 font-mono text-xs">APP_AUTH_PASSWORD</code>{" "}
            to <code className="rounded bg-white px-1 py-0.5 font-mono text-xs">.env.local</code>,
            then restart the dev server.
          </div>
        ) : null}

        <LoginForm isConfigured={isConfigured} returnTo={returnTo} />
      </section>
    </main>
  );
}
