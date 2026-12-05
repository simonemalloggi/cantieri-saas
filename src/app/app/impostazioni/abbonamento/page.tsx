import type { Metadata } from "next";
import { Suspense } from "react";
import { requireOffice } from "@/lib/auth";
import { Alert, Badge, Card, PageHeader, Stat } from "@/components/ui";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";
import { billingEnabled, CONTACT_EMAIL } from "@/lib/billing/stripe";
import { fmtDate } from "@/lib/format";
import { ManageButton, PlanPicker } from "./plan-picker";

export const metadata: Metadata = { title: "Abbonamento" };

const PLAN_LABEL: Record<string, string> = {
  trial: "Prova gratuita", starter: "Starter", pro: "Pro", business: "Business", cancelled: "Disattivato",
};

type SP = Promise<{ esito?: string }>;

function daysUntil(iso: string | null) {
  if (!iso) return null;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));
}

export default function AbbonamentoPage({ searchParams }: { searchParams: SP }) {
  return (
    <>
      <PageHeader title="Abbonamento" subtitle="Piano, pagamento e fatture" back={{ href: "/app/impostazioni", label: "Impostazioni" }} />
      <Suspense fallback={<p className="text-sm text-ink-500">Caricamento…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: { searchParams: SP }) {
  const s = await requireOffice();
  const { esito } = await searchParams;
  const c = s.company;
  const enabled = billingEnabled();
  const hasSub = Boolean(c.stripe_subscription_id && c.plan !== "cancelled" && c.plan !== "trial");
  const trialLeft = c.plan === "trial" ? daysUntil(c.trial_ends_at) : null;

  return (
    <div className="space-y-6">
      {esito === "ok" && <Alert tone="green">Pagamento completato, grazie! Il piano si aggiorna entro pochi secondi: ricarica la pagina se non lo vedi.</Alert>}
      {esito === "annullato" && <Alert tone="amber">Pagamento annullato: nessun addebito effettuato.</Alert>}

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Piano attuale" value={PLAN_LABEL[c.plan] ?? c.plan} sub={c.stripe_subscription_id ? "Abbonamento attivo con pagamento online" : undefined} />
        {trialLeft != null && (
          <Stat
            label="Prova gratuita"
            value={`${trialLeft} giorni`}
            sub={`${TRIAL_DAYS} giorni in totale · scade il ${fmtDate(c.trial_ends_at)}`}
            tone={trialLeft <= 3 ? "red" : trialLeft <= 7 ? "amber" : "green"}
          />
        )}
        {c.plan === "cancelled" && <Stat label="Stato" value="Non attivo" sub="Scegli un piano per riattivare l'accesso completo" tone="red" />}
      </div>

      {!s.isAdmin && <Alert tone="neutral">Solo il titolare può attivare o modificare l&apos;abbonamento.</Alert>}

      {!enabled ? (
        <Alert tone="amber">
          Pagamento online non ancora attivo: contattaci per attivare il tuo piano scrivendo a{" "}
          <a className="font-semibold underline" href={`mailto:${CONTACT_EMAIL}?subject=Attivazione abbonamento ${encodeURIComponent(c.name)}`}>{CONTACT_EMAIL}</a>.
        </Alert>
      ) : (
        s.isAdmin && c.stripe_customer_id && (
          <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="font-semibold text-ink-900">Pagamento e fatture</p>
              <p className="text-sm text-ink-500">Cambia carta, scarica le fatture, modifica o disdici il piano.</p>
            </div>
            <ManageButton />
          </Card>
        )
      )}

      <PlanPicker
        plans={PLANS.map(({ id, name, monthly, yearly, users, sites, features, highlight }) => ({ id, name, monthly, yearly, users, sites, features, highlight }))}
        currentPlan={c.plan}
        canBuy={s.isAdmin && enabled && !hasSub}
        changeViaPortal={s.isAdmin && enabled && hasSub}
      />
      <p className="text-xs text-ink-500">
        Prezzi IVA esclusa. Fattura elettronica emessa a ogni rinnovo. <Badge tone="neutral">Annuale: 2 mesi gratis</Badge>
      </p>
    </div>
  );
}
