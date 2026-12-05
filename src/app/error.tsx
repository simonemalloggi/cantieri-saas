"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function GlobalSegmentError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-ink-50 px-6 py-16 text-center">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-bad">Qualcosa non ha funzionato</p>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-900">Non siamo riusciti a caricare la pagina.</h1>
      <p className="mt-3 max-w-md text-ink-600">
        Può essere un problema di connessione momentaneo. Riprova: i dati già inviati non vanno persi.
      </p>
      {error.digest && <p className="mt-2 font-mono text-xs text-ink-400">Codice: {error.digest}</p>}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex h-12 items-center justify-center rounded-lg bg-brand-500 px-5 font-semibold text-white hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
        >
          Riprova
        </button>
        <Link href="/" className="inline-flex h-12 items-center justify-center rounded-lg bg-white px-5 font-semibold text-ink-900 ring-1 ring-inset ring-ink-200 hover:bg-ink-50">
          Torna alla home
        </Link>
      </div>
    </main>
  );
}
