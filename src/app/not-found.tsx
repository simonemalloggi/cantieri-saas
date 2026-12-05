import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand";
import { APP_NAME } from "@/lib/labels";

export const metadata: Metadata = { title: "Pagina non trovata" };

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-ink-50 px-6 py-16 text-center">
      <Link href="/" aria-label={`${APP_NAME}, torna alla home`}>
        <Logo className="h-12 w-12" />
      </Link>
      <p className="tabular mt-8 text-sm font-bold uppercase tracking-[0.18em] text-brand-600">Errore 404</p>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">Questa pagina non esiste.</h1>
      <p className="mt-3 max-w-md text-ink-600">Il link potrebbe essere sbagliato o la pagina è stata spostata.</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/" className="inline-flex h-12 items-center justify-center rounded-lg bg-brand-500 px-5 font-semibold text-white hover:bg-brand-600">
          Torna alla home
        </Link>
        <Link href="/login" className="inline-flex h-12 items-center justify-center rounded-lg bg-white px-5 font-semibold text-ink-900 ring-1 ring-inset ring-ink-200 hover:bg-ink-50">
          Accedi al gestionale
        </Link>
      </div>
    </main>
  );
}
