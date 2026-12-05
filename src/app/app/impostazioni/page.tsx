import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CreditCard, ShieldCheck } from "lucide-react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fmtDateTime } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/labels";
import { PLAN_LABEL } from "@/components/ufficio/plan-label";
import { Alert, Badge, ButtonLink, Card, CardHeader, PageHeader, Table, Td, Th } from "@/components/ui";
import { PageSkeleton } from "@/components/ufficio/skeleton";
import { companyUsers } from "@/components/ufficio/queries";
import { CompanySettingsForms } from "@/components/ufficio/company-settings";
import { displayLoginServer } from "@/components/ufficio/login-name";

export const metadata: Metadata = { title: "Impostazioni" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton title="Impostazioni" />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const s = await requireOffice();
  const supabase = await createClient();
  const [profiles, users, emps] = await Promise.all([
    supabase.from("profiles").select("id, full_name, role, active").order("active", { ascending: false }).order("full_name"),
    companyUsers(supabase),
    supabase.from("employees").select("id, profile_id"),
  ]);
  const login = new Map(users.map((u) => [u.id, u]));
  const empOf = new Map((emps.data ?? []).filter((e) => e.profile_id).map((e) => [e.profile_id!, e.id]));
  const c = s.company;

  return (
    <>
      <PageHeader
        title="Impostazioni"
        subtitle="Dati dell'azienda, orari, soglie del semaforo, utenti e abbonamento."
        actions={<ButtonLink href="/app/impostazioni/abbonamento" variant="dark"><CreditCard className="h-4 w-4" /> Abbonamento · {PLAN_LABEL[c.plan] ?? c.plan}</ButtonLink>}
      />
      {!s.isAdmin && <div className="mb-4"><Alert tone="neutral">Puoi consultare le impostazioni; solo il titolare può modificarle.</Alert></div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <CompanySettingsForms
          isAdmin={s.isAdmin}
          company={{
            name: c.name, vat_number: c.vat_number, address: c.address,
            default_start_time: c.default_start_time.slice(0, 5), default_end_time: c.default_end_time.slice(0, 5), default_break_minutes: c.default_break_minutes,
            threshold_warning: Number(c.threshold_warning), threshold_critical: Number(c.threshold_critical),
          }}
        />

        <Card className="lg:col-span-2">
          <CardHeader title="Utenti e ruoli" subtitle="Chi può entrare e con quali permessi. Accessi, PIN e badge si gestiscono dalla scheda del dipendente." action={<Link href="/app/personale" className="text-sm font-medium text-brand-700 hover:underline">Vai a Personale</Link>} />
          <Table>
            <thead><tr><Th>Nome</Th><Th>Ruolo</Th><Th>Accesso</Th><Th>Ultimo accesso</Th><Th /></tr></thead>
            <tbody>
              {(profiles.data ?? []).map((p) => {
                const u = login.get(p.id);
                const emp = empOf.get(p.id);
                return (
                  <tr key={p.id}>
                    <Td className="font-medium text-ink-900">{p.full_name}{p.id === s.userId && <span className="ml-1 text-xs text-ink-500">(tu)</span>}</Td>
                    <Td><Badge tone={p.role === "admin" ? "brand" : "neutral"}>{ROLE_LABEL[p.role] ?? p.role}</Badge>{!p.active && <Badge tone="red" className="ml-1">disattivato</Badge>}</Td>
                    <Td className="font-mono text-xs">{displayLoginServer(u?.login ?? null) ?? "–"}</Td>
                    <Td className="text-xs text-ink-500">{u?.last_sign_in_at ? fmtDateTime(u.last_sign_in_at) : "mai"}</Td>
                    <Td className="text-right">{emp && <Link href={`/app/personale?id=${emp}`} className="text-sm text-brand-700 hover:underline">Scheda</Link>}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          <div className="grid gap-2 border-t border-ink-100 px-5 py-4 text-xs text-ink-600 sm:grid-cols-2">
            <p><strong>Titolare</strong>: tutto, compresi costi, impostazioni e accessi.</p>
            <p><strong>Ufficio</strong>: valida, pianifica, gestisce anagrafiche e vede i costi.</p>
            <p><strong>Capocantiere</strong>: app di cantiere per sé e la squadra, senza costi né margini.</p>
            <p><strong>Operaio</strong>: app di cantiere per le proprie ore, foto e documenti.</p>
          </div>
        </Card>

        <Card>
          <CardHeader title="Privacy e lavoratori" />
          <div className="space-y-3 px-5 py-4 text-sm text-ink-700">
            <p className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ok" /><span><strong>L&apos;app non traccia la posizione dei lavoratori.</strong> Non usa il GPS del telefono né registra spostamenti: le ore sono quelle dichiarate da operaio o capocantiere e validate dall&apos;ufficio.</span></p>
            <p>I dati raccolti (ore, foto di cantiere, documenti) servono alla gestione dei lavori e alla contabilità di cantiere. Ogni lavoratore vede solo le proprie registrazioni; costi orari e margini sono visibili solo a titolare e ufficio.</p>
            <p>Consigliamo di consegnare ai dipendenti l&apos;informativa privacy insieme al badge di accesso.</p>
            <Link href="/privacy" target="_blank" className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">Leggi l&apos;informativa privacy <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </Card>

        <Card>
          <CardHeader title="Abbonamento" />
          <div className="space-y-3 px-5 py-4 text-sm text-ink-700">
            <p className="flex items-center gap-2"><CreditCard className="h-4 w-4 text-ink-500" /> Piano attuale: <Badge tone="brand">{PLAN_LABEL[c.plan] ?? c.plan}</Badge></p>
            <Link href="/app/impostazioni/abbonamento" className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">Gestisci abbonamento e fatturazione <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </Card>
      </div>
    </>
  );
}
