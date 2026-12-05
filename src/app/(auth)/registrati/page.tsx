import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Prova gratuita" };

export default function SignupPage() {
  return (
    <>
      <h1 className="text-xl font-bold text-ink-900">Prova gratis per 30 giorni</h1>
      <p className="mt-1 text-sm text-ink-500">Nessuna carta di credito. Configuri la tua impresa in 5 minuti.</p>
      <div className="mt-6"><SignupForm /></div>
      <p className="mt-6 text-center text-sm text-ink-500">
        Hai già un account? <Link href="/login" className="font-semibold text-brand-600 hover:underline">Accedi</Link>
      </p>
    </>
  );
}
