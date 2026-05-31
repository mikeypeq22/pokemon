"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2 } from "lucide-react";

type LoginFormProps = {
  isConfigured: boolean;
  returnTo: string;
};

export function LoginForm({ isConfigured, returnTo }: LoginFormProps) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        body: JSON.stringify({ password, returnTo }),
        headers: {
          "Content-Type": "application/json"
        },
        method: "POST"
      });
      const data = (await response.json()) as { message?: string; returnTo?: string };

      if (!response.ok) {
        setMessage(data.message ?? "Sign in failed. Try again.");
        return;
      }

      router.replace(data.returnTo ?? returnTo);
      router.refresh();
    } catch {
      setMessage("Sign in failed. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
      <div className="space-y-2">
        <label className="text-sm font-black text-binder-ink" htmlFor="app-password">
          App password
        </label>
        <input
          autoComplete="current-password"
          className="min-h-12 w-full rounded-md border border-slate-300 bg-white px-4 text-base font-semibold text-binder-ink shadow-sm transition placeholder:text-slate-400 focus:border-binder-teal"
          disabled={!isConfigured || isSubmitting}
          id="app-password"
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Enter your private binder password"
          type="password"
          value={password}
        />
      </div>

      {message ? (
        <p className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">
          {message}
        </p>
      ) : null}

      <button
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-binder-red px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-400"
        disabled={!isConfigured || isSubmitting || !password.trim()}
        type="submit"
      >
        {isSubmitting ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <KeyRound aria-hidden="true" className="h-4 w-4" />}
        Sign in
      </button>
    </form>
  );
}
