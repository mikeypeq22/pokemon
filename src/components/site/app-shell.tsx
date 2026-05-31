import type { ReactNode } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { MainNav } from "@/components/site/main-nav";

type AppShellProps = {
  children: ReactNode;
};

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-screen">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-binder-ink focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
        href="#main-content"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-20 border-b border-slate-300/80 bg-binder-panel/95 backdrop-blur">
        <div className="h-1 bg-gradient-to-r from-binder-red via-binder-gold to-binder-teal" />
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <Link className="group flex min-w-0 items-center gap-3 rounded-md" href="/collection">
            <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md bg-binder-red text-base font-black text-white shadow-sm transition group-hover:scale-[1.03]">
              <span className="absolute inset-x-0 top-1/2 h-px bg-white/60" />
              <Sparkles aria-hidden="true" className="relative h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-base font-black text-binder-ink sm:text-lg">
                Pokemon Card Tracker
              </span>
              <span className="block text-sm font-semibold text-slate-600">Spreadsheet-first visual binder</span>
            </span>
          </Link>
          <MainNav />
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8" id="main-content">
        <div className="relative">
          <div aria-hidden="true" className="pointer-events-none absolute -left-4 top-0 hidden h-full w-2 rounded-full binder-rail lg:block" />
          {children}
        </div>
      </main>
    </div>
  );
}
