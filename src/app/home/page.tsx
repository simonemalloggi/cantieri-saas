import { Suspense } from "react";
import { redirect } from "next/navigation";
import { homeFor, requireSession } from "@/lib/auth";

async function Redirector() {
  const s = await requireSession();
  redirect(homeFor(s.role));
  return null;
}

/** Smista l'utente all'area giusta in base al ruolo. */
export default function HomeRedirect() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-ink-500">Caricamento…</div>}>
      <Redirector />
    </Suspense>
  );
}
