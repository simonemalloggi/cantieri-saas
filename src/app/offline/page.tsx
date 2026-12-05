import type { Metadata } from "next";
import Link from "next/link";
import { CloudOff } from "lucide-react";
import { Logo } from "@/components/brand";
import { RetryButton } from "@/components/campo/retry-button";

export const metadata: Metadata = { title: "Senza rete" };

/**
 * Pagina mostrata dal service worker quando manca la rete e la pagina richiesta non è in cache.
 * Statica: viene messa in cache all'installazione del service worker.
 */
export default function OfflinePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-ink-900 px-6 pt-[calc(env(safe-area-inset-top)+24px)] pb-[calc(env(safe-area-inset-bottom)+24px)] text-white">
      <div className="flex items-center gap-3">
        <Logo className="size-10" />
        <span className="text-xl font-bold">Cantiere Chiaro</span>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <CloudOff className="size-24 text-brand-400" />
        <h1 className="mt-6 text-3xl font-extrabold">Sei senza rete</h1>
        <p className="mt-3 max-w-sm text-lg text-ink-200">
          Questa pagina non è salvata sul telefono. Torna alla schermata principale: turni, foto e segnalazioni funzionano anche senza campo e partono da soli quando torna la rete.
        </p>
      </div>
      <div className="mx-auto flex w-full max-w-sm flex-col gap-3">
        <a href="/campo" className="flex min-h-16 items-center justify-center rounded-2xl bg-white text-xl font-bold text-ink-950 active:bg-ink-100">
          Vai all&apos;app di cantiere
        </a>
        <RetryButton />
        <Link href="/login" className="mt-2 text-center text-base text-ink-300 underline">
          Accedi
        </Link>
      </div>
    </div>
  );
}
