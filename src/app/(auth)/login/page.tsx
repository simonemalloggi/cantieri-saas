import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Accedi" };

type SP = Promise<{ next?: string; error?: string; u?: string }>;

async function FormWithParams({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  return <Suspense fallback={<LoginForm />}>
          <FormWithParams searchParams={searchParams} />
        </Suspense>;
}

export default function LoginPage({ searchParams }: { searchParams: SP }) {
  return (
    <>
      <h1 className="text-xl font-bold text-ink-900">Accedi</h1>
      <p className="mt-1 text-sm text-ink-500">Ufficio, capocantiere o operaio: si entra tutti da qui.</p>
      <div className="mt-6">
        <Suspense fallback={<LoginForm />}>
          <FormWithParams searchParams={searchParams} />
        </Suspense>
      </div>
      <p className="mt-6 text-center text-sm text-ink-500">
        Nuova impresa? <Link href="/registrati" className="font-semibold text-brand-600 hover:underline">Prova gratis 30 giorni</Link>
      </p>
    </>
  );
}
