import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDaysISO, todayISO } from "@/lib/format";
import { APP_NAME } from "@/lib/labels";
import { Card, ProgressBar, cx } from "@/components/ui";
import { PageSkeleton } from "@/components/ufficio/skeleton";

export const metadata: Metadata = { title: "Benvenuto" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton title={`Benvenuto in ${APP_NAME}`} />}>
      <Content />
    </Suspense>
  );
}

type Step = { title: string; text: string; href: string; cta: string; done: boolean; detail?: string };

async function Content() {
  const s = await requireOffice();
  const supabase = await createClient();
  const today = todayISO();
  const monday = addDaysISO(today, -((new Date(today + "T12:00:00").getDay() + 6) % 7));
  const head = { count: "exact" as const, head: true };
  const [emps, empRates, vehs, vehRates, favs, budget, sites, field, plan] = await Promise.all([
    supabase.from("employees").select("id", head).eq("active", true),
    supabase.from("cost_rates").select("employee_id").not("employee_id", "is", null),
    supabase.from("vehicles").select("id", head).eq("active", true),
    supabase.from("cost_rates").select("vehicle_id").not("vehicle_id", "is", null),
    supabase.from("materials").select("id", head).eq("favorite", true),
    supabase.from("site_budget_lines").select("site_id").limit(1),
    supabase.from("sites").select("id", head),
    supabase.from("profiles").select("id", head).in("role", ["foreman", "worker"]).eq("active", true),
    supabase.from("assignments").select("id", head).gte("work_date", monday),
  ]);
  const c = s.company;
  const nEmp = emps.count ?? 0;
  const nEmpCost = new Set((empRates.data ?? []).map((r) => r.employee_id)).size;
  const nVeh = vehs.count ?? 0;
  const nVehCost = new Set((vehRates.data ?? []).map((r) => r.vehicle_id)).size;

  const steps: Step[] = [
    {
      title: "Completa i dati dell'azienda",
      text: "Ragione sociale, partita IVA e sede compaiono su SAL, report e badge.",
      href: "/app/impostazioni", cta: "Apri impostazioni",
      done: !!(c.vat_number && c.address),
    },
    {
      title: "Inserisci i dipendenti e i costi orari",
      text: "Con il costo orario aziendale le ore diventano subito costo di manodopera sul cantiere.",
      href: "/app/personale", cta: "Vai a Personale",
      done: nEmp >= 2 && nEmpCost >= 1,
      detail: `${nEmp} dipendenti attivi, ${nEmpCost} con costo orario`,
    },
    {
      title: "Inserisci i mezzi e i costi orari",
      text: "Escavatori, camion e attrezzature: le ore macchina pesano sui costi del cantiere.",
      href: "/app/mezzi", cta: "Vai a Mezzi",
      done: nVeh >= 1 && nVehCost >= 1,
      detail: `${nVeh} mezzi attivi, ${nVehCost} con costo orario`,
    },
    {
      title: "Scegli i materiali preferiti",
      text: "Diventano pulsanti rapidi nell'app degli operai: registrare un consumo richiede due tocchi.",
      href: "/app/anagrafiche?tab=materiali", cta: "Vai al listino",
      done: (favs.count ?? 0) >= 1,
      detail: `${favs.count ?? 0} preferiti`,
    },
    {
      title: "Crea il primo cantiere con il budget",
      text: "Importo del contratto, fasi e costi previsti: il semaforo confronta tutto con il budget.",
      href: (sites.count ?? 0) > 0 ? "/app/cantieri" : "/app/cantieri/nuovo", cta: (sites.count ?? 0) > 0 ? "Vai ai cantieri" : "Nuovo cantiere",
      done: (budget.data ?? []).length > 0,
      detail: (sites.count ?? 0) > 0 && !(budget.data ?? []).length ? "Cantiere creato: manca il budget" : undefined,
    },
    {
      title: "Crea gli accessi e stampa i badge",
      text: "Capocantiere e operai entrano con nome utente e PIN; il badge con QR apre l'app già compilata.",
      href: "/app/personale", cta: "Crea accessi",
      done: (field.count ?? 0) >= 1,
      detail: `${field.count ?? 0} accessi di cantiere attivi`,
    },
    {
      title: "Pianifica la prima settimana",
      text: "Chi va dove e con quali mezzi: stampalo e appendilo in bacheca.",
      href: "/app/planning", cta: "Apri il planning",
      done: (plan.count ?? 0) >= 1,
    },
  ];
  const done = steps.filter((x) => x.done).length;
  const pct = Math.round((done / steps.length) * 100);
  const nextIdx = steps.findIndex((x) => !x.done);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink-900">Benvenuto in {APP_NAME}</h1>
        <p className="mt-1 text-sm text-ink-500">Sette passi per avere i costi di ogni cantiere aggiornati ogni giorno. Bastano circa 30 minuti.</p>
      </div>
      <Card className="mb-6 p-5">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-semibold text-ink-900">{done === steps.length ? "Configurazione completata" : `${done} di ${steps.length} passi completati`}</span>
          <span className="tabular font-semibold text-ink-700">{pct}%</span>
        </div>
        <ProgressBar value={pct} tone={done === steps.length ? "green" : "brand"} />
        {done === steps.length && (
          <p className="mt-3 text-sm text-ink-600">Ottimo lavoro. Da ora controlla ogni giorno <Link href="/app/validazioni" className="font-medium text-brand-700 hover:underline">Da validare</Link> e il <Link href="/app" className="font-medium text-brand-700 hover:underline">cruscotto</Link>.</p>
        )}
      </Card>
      <ol className="space-y-3">
        {steps.map((st, i) => (
          <li key={i}>
            <Card className={cx("flex items-start gap-4 p-4", i === nextIdx && "ring-2 ring-brand-400")}>
              {st.done ? <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-ok" /> : <Circle className="mt-0.5 h-6 w-6 shrink-0 text-ink-300" />}
              <div className="min-w-0 flex-1">
                <p className={cx("font-semibold", st.done ? "text-ink-500" : "text-ink-900")}>
                  <span className="mr-1 text-ink-400">{i + 1}.</span> {st.title}
                </p>
                <p className="mt-0.5 text-sm text-ink-600">{st.text}</p>
                {st.detail && <p className="mt-1 text-xs text-ink-500">{st.detail}</p>}
              </div>
              <Link
                href={st.href}
                className={cx(
                  "inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-semibold",
                  i === nextIdx ? "bg-brand-500 text-white hover:bg-brand-600" : "text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50",
                )}
              >
                {st.done ? "Rivedi" : st.cta} <ArrowRight className="h-4 w-4" />
              </Link>
            </Card>
          </li>
        ))}
      </ol>
    </div>
  );
}
