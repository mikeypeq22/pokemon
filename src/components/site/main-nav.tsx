"use client";

import Link from "next/link";
import { Album, Grid3X3, LogOut, PlusCircle, Settings, Tags } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { navItems } from "@/lib/navigation";

const icons = {
  collection: Grid3X3,
  sets: Album,
  add: PlusCircle,
  settings: Settings,
  card: Tags
};

export function MainNav() {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", {
      method: "POST"
    });

    router.replace("/login");
    router.refresh();
  }

  return (
    <nav aria-label="Main navigation" className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
      {navItems.map((item) => {
        const isActive =
          item.href === "/collection" ? pathname === "/" || pathname.startsWith(item.href) : pathname.startsWith(item.href);
        const Icon = icons[item.icon];

        return (
          <Link
            aria-current={isActive ? "page" : undefined}
            className={[
              "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-bold transition sm:min-h-10 sm:justify-start",
              isActive
                ? "border-binder-red bg-binder-red text-white shadow-sm"
                : "border-slate-300 bg-white/90 text-slate-700 hover:border-binder-teal hover:bg-binder-mint hover:text-binder-ink"
            ].join(" ")}
            href={item.href}
            key={item.href}
          >
            <Icon aria-hidden="true" className="h-4 w-4" />
            <span>{item.label}</span>
          </Link>
        );
      })}
      <button
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white/90 px-3 py-2 text-sm font-bold text-slate-700 transition hover:border-binder-red hover:bg-red-50 hover:text-binder-red sm:min-h-10 sm:justify-start"
        onClick={handleLogout}
        type="button"
      >
        <LogOut aria-hidden="true" className="h-4 w-4" />
        <span>Sign Out</span>
      </button>
    </nav>
  );
}
