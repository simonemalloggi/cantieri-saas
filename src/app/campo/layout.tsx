import type { Metadata } from "next";
import { requireSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Cantiere" };

/** App di campo (operai e capicantiere): mobile, pulsanti grandi, funziona offline. */
export default async function FieldLayout({ children }: { children: React.ReactNode }) {
  await requireSession();
  return <div className="min-h-dvh bg-ink-50">{children}</div>;
}
