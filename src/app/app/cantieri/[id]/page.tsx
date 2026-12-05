import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Camera, Sparkles } from "lucide-react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { COST_CATEGORY_LABEL } from "@/lib/labels";
import { fmtDate, fmtEur, fmtNum, todayISO } from "@/lib/format";
import { Alert, ButtonLink, Card, CardHeader, cx, EmptyState, Table, Td, Th } from "@/components/ui";
import { KpiTile, PageSkeleton, ProgressVsTime, ReasonList, Skeleton, varianceClass } from "@/components/cantiere/bits";
import { getCostCurve, getSite, getSiteKpis, signedUrls } from "@/components/cantiere/data";
import { narrateSite } from "@/components/cantiere/insights";
import { TimelineItem, type TimelineRow } from "@/components/cantiere/timeline-item";
import { CostCurveChart } from "@/components/charts/cost-curve-chart";

type P = Promise<{ id: string }>;

export default function SiteOverviewPage({ params }: { params: P }) {
  return (
    <Suspense fallback={<PageSkeleton rows={3} />}>
      <Overview params={params} />
    </Suspense>
  );
}

async function Overview({ params }: { params: P }) {
  await requireOffice();
  const { id } = await params;
  const site = await getSite(id);
  if (!site) notFound();
  const k = await getSiteKpis(id);
  const today = todayISO();
  if (!k) return <Alert tone="red">Impossibile calcolare gli indicatori del cantiere. Riprova tra poco.</Alert>;

  const budgetMarginPct = k.revenue > 0 ? (k.budget_margin / k.revenue) * 100 : null;
  const marginDelta = k.forecast_margin - k.budget_margin;
  const noBudget = k.budget_cost === 0 && k.phases.length === 0;

  return (
    <div className="space-y-6">
      {noBudget && (
        <Alert tone="amber">
          Questo cantiere non ha ancora fasi né budget. <Link href={`/app/cantieri/${id}/fasi`} className="font-semibold underline">Inseriscili ora</Link> per attivare semafori e previsioni.
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiTile label="Avanzamento lavori" value={`${fmtNum(k.progress_pct)}%`} tone={k.schedule_status}
          sub={k.time_pct != null ? `Tempo trascorso ${fmtNum(k.time_pct)}%` : "Date non impostate"}>
          <div className="mt-2"><ProgressVsTime progress={Number(k.progress_pct)} time={k.time_pct} status={k.schedule_status} compact /></div>
        </KpiTile>
        <KpiTile label="Ricavo" value={fmtEur(k.revenue)}
          sub={k.variations_approved > 0 ? `Contratto ${fmtEur(k.contract_value)} + varianti ${fmtEur(k.variations_approved)}` : `Contratto ${fmtEur(k.contract_value)}`} />
        <KpiTile label="Costo sostenuto" value={fmtEur(k.actual_cost)}
          sub={k.pending_count > 0 ? `Include ${k.pending_count} registrazioni da validare` : "Tutto validato"} />
        <KpiTile label="Costo previsto a finire" value={fmtEur(k.eac)} tone={k.cost_status}
          sub={k.cost_variance_pct != null
            ? <span className={varianceClass(k.cost_variance_pct)}>{k.cost_variance_pct > 0 ? "+" : ""}{fmtNum(k.cost_variance_pct)}% sul budget di {fmtEur(k.budget_cost)}</span>
            : "Budget non inserito"} />
        <KpiTile label="Margine previsto" value={fmtEur(k.forecast_margin)}
          tone={k.forecast_margin < 0 ? "red" : marginDelta < 0 ? "amber" : "green"}
          sub={<>{fmtNum(k.forecast_margin_pct)}% · a budget {fmtNum(budgetMarginPct)}% <span className={marginDelta < 0 ? "text-bad" : "text-ok"}>({marginDelta > 0 ? "+" : ""}{fmtEur(marginDelta)})</span></>} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title={<span className="inline-flex items-center gap-2"><Sparkles size={16} className="text-brand-500" /> Cosa sta succedendo</span>} subtitle="Lettura automatica dei numeri del cantiere" />
          <div className="p-5"><ReasonList reasons={narrateSite(k, today)} /></div>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Costi nel tempo" subtitle="Costo effettivo cumulato contro costo previsto dal programma (budget distribuito sulle date delle fasi)" />
          <div className="p-4">
            <Suspense fallback={<Skeleton className="h-72" />}>
              <CostCurve site={site} today={today} />
            </Suspense>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Costi per categoria" subtitle={`Maturato = previsto × avanzamento (${fmtNum(k.progress_pct)}%). Scostamento positivo = si spende più del previsto.`}
            action={<Link href={`/app/cantieri/${id}/costi`} className="text-xs font-semibold text-brand-700 hover:underline">Dettaglio →</Link>} />
          {k.categories.length === 0 ? (
            <p className="px-5 py-6 text-sm text-ink-500">Nessun costo previsto o registrato.</p>
          ) : (
            <Table>
              <thead><tr><Th>Categoria</Th><Th className="text-right">Previsto</Th><Th className="text-right">Maturato</Th><Th className="text-right">Effettivo</Th><Th className="text-right">Scostamento</Th></tr></thead>
              <tbody>
                {k.categories.map((c) => {
                  const pct = c.earned > 0 ? (c.variance / c.earned) * 100 : null;
                  const bad = c.variance > Math.max(200, c.earned * 0.05);
                  const good = c.variance < -Math.max(200, c.earned * 0.05);
                  return (
                    <tr key={c.category}>
                      <Td className="font-medium">{COST_CATEGORY_LABEL[c.category] ?? c.category}</Td>
                      <Td className="text-right">{fmtEur(c.budget)}</Td>
                      <Td className="text-right text-ink-600">{fmtEur(c.earned)}</Td>
                      <Td className="text-right font-medium">{fmtEur(c.actual)}</Td>
                      <Td className="text-right">
                        <span className={cx("inline-flex rounded-md px-1.5 py-0.5 font-semibold", bad ? "bg-red-50 text-bad" : good ? "bg-emerald-50 text-ok" : "text-ink-600")}>
                          {c.variance > 0 ? "+" : ""}{fmtEur(c.variance)}
                        </span>
                        <p className="text-[11px] text-ink-400">{c.budget === 0 ? "non previsto" : pct != null ? `${pct > 0 ? "+" : ""}${fmtNum(pct)}%` : ""}</p>
                      </Td>
                    </tr>
                  );
                })}
                <tr className="bg-ink-50/60 font-semibold">
                  <Td>Totale</Td>
                  <Td className="text-right">{fmtEur(k.budget_cost)}</Td>
                  <Td className="text-right">{fmtEur(k.categories.reduce((s, c) => s + Number(c.earned), 0))}</Td>
                  <Td className="text-right">{fmtEur(k.actual_cost)}</Td>
                  <Td className={cx("text-right", varianceClass(k.categories.reduce((s, c) => s + Number(c.variance), 0), 100))}>
                    {fmtEur(k.categories.reduce((s, c) => s + Number(c.variance), 0))}
                  </Td>
                </tr>
              </tbody>
            </Table>
          )}
        </Card>

        <Card>
          <CardHeader title="Fasi" subtitle="Avanzamento dichiarato e costi per fase"
            action={<Link href={`/app/cantieri/${id}/fasi`} className="text-xs font-semibold text-brand-700 hover:underline">Aggiorna avanzamento →</Link>} />
          {k.phases.length === 0 ? (
            <div className="p-5"><EmptyState title="Nessuna fase" text="Suddividi il cantiere in fasi con ricavo e costi previsti." action={<ButtonLink href={`/app/cantieri/${id}/fasi`} size="sm">Inserisci fasi</ButtonLink>} /></div>
          ) : (
            <Table>
              <thead><tr><Th>Fase</Th><Th className="min-w-32">Avanzamento</Th><Th className="text-right">Ricavo</Th><Th className="text-right">Costo prev.</Th><Th className="text-right">Costo eff.</Th></tr></thead>
              <tbody>
                {k.phases.map((p) => {
                  const earned = (p.budget_cost * p.progress) / 100;
                  const over = p.budget_cost > 0 && p.actual_cost > earned * 1.05 + 100;
                  return (
                    <tr key={p.id}>
                      <Td>
                        <p className="font-medium text-ink-900">{p.name}</p>
                        {(p.planned_start || p.planned_end) && <p className="text-[11px] text-ink-500">{fmtDate(p.planned_start)} → {fmtDate(p.planned_end)}</p>}
                      </Td>
                      <Td>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 rounded-full bg-ink-100"><div className="h-full rounded-full bg-ink-700" style={{ width: `${Math.min(100, p.progress)}%` }} /></div>
                          <span className="w-10 text-right text-xs font-semibold">{fmtNum(p.progress)}%</span>
                        </div>
                      </Td>
                      <Td className="text-right">{fmtEur(p.revenue)}</Td>
                      <Td className="text-right">{fmtEur(p.budget_cost)}</Td>
                      <Td className={cx("text-right font-medium", over && "text-bad")} title={over ? `Speso più di quanto atteso a questo avanzamento (${fmtEur(earned)})` : undefined}>
                        {fmtEur(p.actual_cost)}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Ultimi eventi" action={<Link href={`/app/cantieri/${id}/timeline`} className="text-xs font-semibold text-brand-700 hover:underline">Timeline completa →</Link>} />
          <Suspense fallback={<div className="p-5"><Skeleton className="h-48" /></div>}>
            <RecentTimeline id={id} />
          </Suspense>
        </Card>
        <Card>
          <CardHeader title="Ultime foto" action={<Link href={`/app/cantieri/${id}/foto`} className="text-xs font-semibold text-brand-700 hover:underline">Galleria →</Link>} />
          <Suspense fallback={<div className="p-5"><Skeleton className="h-48" /></div>}>
            <RecentPhotos id={id} />
          </Suspense>
        </Card>
      </div>
    </div>
  );
}

async function CostCurve({ site, today }: { site: { id: string; start_date: string | null; planned_end_date: string | null; actual_end_date: string | null }; today: string }) {
  const data = await getCostCurve(site);
  if (data.length < 2) return <p className="py-10 text-center text-sm text-ink-500">Imposta la data di inizio del cantiere per vedere l&apos;andamento dei costi.</p>;
  if (data.every((d) => !d.actual && !d.planned)) return <p className="py-10 text-center text-sm text-ink-500">Nessun costo previsto o registrato finora.</p>;
  return <CostCurveChart data={data} today={today} />;
}

async function RecentTimeline({ id }: { id: string }) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("site_timeline", { p_site: id, p_limit: 10 });
  if (error) return <p className="px-5 py-4 text-sm text-bad">Impossibile caricare la timeline.</p>;
  if (!data?.length) return <p className="px-5 py-6 text-sm text-ink-500">Ancora nessuna registrazione dal cantiere.</p>;
  return <ul className="divide-y divide-ink-100 px-5">{(data as TimelineRow[]).map((r) => <TimelineItem key={`${r.kind}-${r.ref_id}`} row={r} compact />)}</ul>;
}

async function RecentPhotos({ id }: { id: string }) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("photos").select("id, path, caption, taken_at").eq("site_id", id).order("taken_at", { ascending: false }).limit(6);
  if (error) return <p className="px-5 py-4 text-sm text-bad">Impossibile caricare le foto.</p>;
  if (!data?.length) return (
    <div className="flex flex-col items-center gap-2 px-5 py-8 text-center text-sm text-ink-500">
      <Camera size={28} className="text-ink-300" />
      Nessuna foto: la squadra le scatta dall&apos;app di campo.
    </div>
  );
  const urls = await signedUrls(data.map((p) => p.path));
  return (
    <div className="grid grid-cols-3 gap-1.5 p-3">
      {data.map((p) => (
        <Link key={p.id} href={`/app/cantieri/${id}/foto`} className="group relative aspect-square overflow-hidden rounded-md bg-ink-100">
          {urls.get(p.path) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={urls.get(p.path)} alt={p.caption ?? "Foto del cantiere"} className="h-full w-full object-cover transition-transform group-hover:scale-105" loading="lazy" />
          ) : <span className="flex h-full items-center justify-center text-ink-300"><Camera size={18} /></span>}
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-1.5 pt-4 pb-1 text-[10px] text-white">{fmtDate(p.taken_at)}</span>
        </Link>
      ))}
    </div>
  );
}
