import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession, homeFor } from "@/lib/auth";
import { CompanyForm } from "./company-form";

/** Completa l'attivazione dopo la conferma email: crea l'azienda se l'utente non ne ha una. */
export default function CompanySetupPage() {
  return (
    <Suspense fallback={<p className="text-sm text-ink-500">Caricamento…</p>}>
      <CompanySetup />
    </Suspense>
  );
}

async function CompanySetup() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  const s = await getSession();
  if (s) redirect(homeFor(s.role));
  // Profilo esistente ma disattivato dal titolare: niente nuova azienda
  const { data: existing } = await supabase.from("profiles").select("id").eq("id", data.user.id).maybeSingle();
  if (existing) {
    return (
      <>
        <h1 className="text-xl font-bold text-ink-900">Accesso disattivato</h1>
        <p className="mt-2 text-sm text-ink-600">Il tuo account è stato disattivato. Rivolgiti al titolare dell&apos;impresa per riattivarlo.</p>
        <form action="/auth/logout" method="post" className="mt-6">
          <button type="submit" className="text-sm font-semibold text-brand-600 hover:underline">Esci</button>
        </form>
      </>
    );
  }
  const meta = data.user.user_metadata as { full_name?: string; company_name?: string };
  return (
    <>
      <h1 className="text-xl font-bold text-ink-900">Ultimo passo</h1>
      <p className="mt-1 text-sm text-ink-500">Conferma i dati della tua impresa.</p>
      <div className="mt-6"><CompanyForm defaultCompany={meta.company_name ?? ""} defaultName={meta.full_name ?? ""} /></div>
    </>
  );
}
