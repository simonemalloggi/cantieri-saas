import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Accedi" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; u?: string }> }) {
  const sp = await searchParams;
  return (
    <>
      <h1 className="text-xl font-bold text-ink-900">Accedi</h1>
      <p className="mt-1 text-sm text-ink-500">Ufficio, capocantiere o operaio: si entra tutti da qui.</p>
      <div className="mt-6">
        <LoginForm next={sp.next} initialError={sp.error} user={sp.u} />
      </div>
      <p className="mt-6 text-center text-sm text-ink-500">
        Nuova impresa? <Link href="/registrati" className="font-semibold text-brand-600 hover:underline">Prova gratis 30 giorni</Link>
      </p>
    </>
  );
}
