import type { ReactNode } from "react";
import { AppShell } from "@/components/site/app-shell";

export default function AuthenticatedAppLayout({
  children
}: Readonly<{
  children: ReactNode;
}>) {
  return <AppShell>{children}</AppShell>;
}
