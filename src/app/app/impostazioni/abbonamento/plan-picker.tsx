"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Alert, Badge, Button, Card, cx } from "@/components/ui";
import { fmtEur } from "@/lib/format";

type Plan = { id: string; name: string; monthly: number; yearly: number; users: string; sites: string; features: string[]; highlight?: boolean };

async function go(endpoint: string, body?: unknown): Promise<string | null> {
  const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (res.ok && data.url) {
    window.location.href = data.url;
    return null;
  }
  return data.error ?? "Operazione non riuscita";
}

export function PlanPicker({ plans, currentPlan, canBuy, changeViaPortal }: { plans: Plan[]; currentPlan: string; canBuy: boolean; changeViaPortal?: boolean }) {
  const [interval, setBillingInterval] = useState<"month" | "year">("month");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function activate(plan: string) {
    setBusy(plan);
    setError(null);
    const err = await go("/api/stripe/checkout", { plan, interval });
    if (err) { setError(err); setBusy(null); }
  }

  return (
    <div className="space-y-4">
      <div className="inline-flex rounded-lg bg-ink-100 p-1 text-sm font-semibold">
        {(["month", "year"] as const).map((i) => (
          <button key={i} type="button" onClick={() => setBillingInterval(i)}
            className={cx("rounded-md px-4 py-1.5", interval === i ? "bg-white text-ink-900 shadow-sm" : "text-ink-500")}>
            {i === "month" ? "Mensile" : "Annuale"}
          </button>
        ))}
      </div>
      {error && <Alert tone="red">{error}</Alert>}
      {changeViaPortal && <Alert tone="neutral">Per cambiare piano usa &quot;Gestisci pagamento e fatture&quot;.</Alert>}
      <div className="grid gap-4 lg:grid-cols-3">
        {plans.map((p) => {
          const current = currentPlan === p.id;
          return (
            <Card key={p.id} className={cx("flex flex-col p-6", p.highlight && "ring-2 ring-brand-500")}>
              <div className="flex items-center justify-between">
                <p className="text-lg font-bold text-ink-900">{p.name}</p>
                {current ? <Badge tone="green">Piano attuale</Badge> : p.highlight ? <Badge tone="brand">Consigliato</Badge> : null}
              </div>
              <p className="mt-3">
                <span className="tabular text-3xl font-bold text-ink-900">{fmtEur(interval === "month" ? p.monthly : p.yearly)}</span>
                <span className="text-sm text-ink-500"> /{interval === "month" ? "mese" : "anno"} + IVA</span>
              </p>
              <p className="mt-1 text-sm text-ink-500">{p.users} · {p.sites}</p>
              <ul className="mt-4 flex-1 space-y-2 text-sm text-ink-700">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden />{f}</li>
                ))}
              </ul>
              {canBuy && (
                <Button className="mt-6" variant={p.highlight ? "primary" : "secondary"} disabled={busy !== null || current} onClick={() => activate(p.id)}>
                  {current ? "Attivo" : busy === p.id ? "Apertura pagamento…" : "Attiva"}
                </Button>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function ManageButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-end gap-2">
      <Button variant="dark" disabled={busy} onClick={async () => { setBusy(true); setError(null); const e = await go("/api/stripe/portal"); if (e) { setError(e); setBusy(false); } }}>
        {busy ? "Apertura…" : "Gestisci pagamento e fatture"}
      </Button>
      {error && <span className="text-xs text-red-700">{error}</span>}
    </div>
  );
}
