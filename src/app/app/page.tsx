import { Suspense } from "react";
import Link from "next/link";
import {
  AlertOctagon, ArrowRight, BellRing, ClipboardCheck, FilePlus2, HardHat, PackageX, Plus, Rocket, ShieldCheck,
} from "lucide-react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { SiteKpis } from "@/lib/kpi";
import { addDaysISO, fmtDateShort, fmtEur, fmtNum, todayISO } from "@/lib/format";
import { ButtonLink, Card, CardHeader, cx, EmptyState, PageHeader, Table, Td, Th, TrafficDot, Alert, Badge } from "@/components/ui";
import { getDashboard } from "@/components/cantiere/data";
import { explainSite } from "@/components/cantiere/insights";
import { KpiTile, PageSkeleton, ProgressVsTime, ReasonList, relDay, Skeleton } from "@/components/cantiere/bits";
import { ClickableRow } from "@/components/cantiere/clickable-row";
import { MarginChart } from "@/components/charts/margin-chart";

export const metadata = { title: "Cruscotto" };

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Cruscotto"
        subtitle="Come stanno andando i cantieri, perché, e dove intervenire."
        actions={<ButtonLink href="/app/cantieri/nuovo"><Plus size={16} /> Nuovo cantiere</ButtonLink>}
      />
      <Suspense fallback={<PageSkeleton rows={3} />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

async function Dashboard() {
  await requireOffice();
  const supabase = await createClient();
  const today = todayISO();
  const [{ rows, error }, total, p1, p2, p3, p4] = await Promise.all([
    getDashboard(false),
    supabase.from("sites").select("id", { count: "exact", head: true }),
    supabase.from("timesheets").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("expenses").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("equipment_usage").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("material_usage").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);
  const pending = (p1.count ?? 0) + (p2.count ?? 0) + (p3.count ?? 0) + (p4.count ?? 0);

  if (!error && (total.count ?? 0) === 0) return <FirstSteps />;

  const open = rows.filter((r) => r.status !== "closed");
  const active = open.filter((r) => r.status === "active");
  const planned = open.filter((r) => r.status === "planned").length;
  const suspended = open.filter((r) => r.status === "suspended").length;
  const revenue = open.reduce((s, r) => s + Number(r.revenue), 0);
  const actual = open.reduce((s, r) => s + Number(r.actual_cost), 0);
  const margin = open.reduce((s, r) => s + Number(r.forecast_margin), 0);
  const budgetMargin = open.reduce((s, r) => s + Number(r.budget_margin), 0);
  const marginPct = revenue > 0 ? (margin / revenue) * 100 : null;
  const budgetMarginPct = revenue > 0 ? (budgetMargin / revenue) * 100 : null;

  const attention = open
    .filter((r) => r.cost_status !== "green" || r.schedule_status !== "green")
    .map((r) => ({ k: r, i: explainSite(r, today) }))
    .sort((a, b) => b.i.score - a.i.score);

  const sorted = [...open].sort((a, b) => {
    const o = { red: 2, amber: 1, green: 0 } as const;
    const sa = Math.max(o[a.cost_status], o[a.schedule_status]);
    const sb = Math.max(o[b.cost_status], o[b.schedule_status]);
    return sb - sa || a.name.localeCompare(b.name, "it");
  });

  return (
    <div className="space-y-6">
      {error && <Alert tone="red">{error}</Alert>}

      {/* KPI aziendali */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiTile
          label="Cantieri attivi"
          value={active.length}
          sub={[planned && `${planned} da iniziare`, suspended && `${suspended} sospesi`].filter(Boolean).join(" · ") || "Nessuno in attesa"}
          href="/app/cantieri"
        />
        <KpiTile label="Valore contratti in corso" value={fmtEur(revenue)} sub="Contratti + varianti approvate" />
        <KpiTile label="Costo sostenuto" value={fmtEur(actual)} sub={revenue > 0 ? `${fmtNum((actual / revenue) * 100)}% del valore in corso` : undefined} />
        <KpiTile
          label="Margine previsto"
          value={fmtEur(margin)}
          tone={margin < 0 ? "red" : budgetMargin > 0 && margin < budgetMargin * 0.85 ? "amber" : "green"}
          sub={<>{fmtNum(marginPct)}% · a budget {fmtNum(budgetMarginPct)}% ({fmtEur(budgetMargin)})</>}
        />
        <KpiTile
          label="Da validare"
          value={pending}
          tone={pending > 0 ? "brand" : undefined}
          sub={pending > 0 ? "Registrazioni dal campo: apri la coda →" : "Tutto validato"}
          href="/app/validazioni"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Richiedono attenzione */}
        <Card className="xl:col-span-2">
          <CardHeader
            title="Richiedono attenzione"
            subtitle="Cantieri con semaforo giallo o rosso, dal più grave"
            action={attention.length > 0 ? <Badge tone="red">{attention.length}</Badge> : undefined}
          />
          {attention.length === 0 ? (
            <div className="flex items-center gap-3 px-5 py-8 text-sm text-ink-600">
              <ShieldCheck className="text-ok" size={28} />
              <div>
                <p className="font-semibold text-ink-900">Tutti i cantieri sono in linea</p>
                <p>Costi e tempi rientrano nelle soglie impostate.</p>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-ink-100">
              {attention.map(({ k, i }) => (
                <li key={k.site_id}>
                  <Link href={`/app/cantieri/${k.site_id}`} className="group flex gap-4 px-5 py-4 hover:bg-ink-50/70">
                    <span className={cx("mt-1 h-3 w-3 shrink-0 rounded-full", i.status === "red" ? "bg-bad" : "bg-warn")} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <p className="font-semibold text-ink-900 group-hover:text-brand-700">
                          {k.name} {k.code && <span className="font-normal text-ink-400">· {k.code}</span>}
                        </p>
                        <span className="tabular text-xs text-ink-500">
                          Margine previsto <b className={k.forecast_margin < 0 ? "text-bad" : "text-ink-800"}>{fmtNum(k.forecast_margin_pct)}%</b>
                        </span>
                      </div>
                      <ReasonList reasons={i.reasons.slice(0, 4)} className="mt-2" />
                    </div>
                    <ArrowRight size={16} className="mt-1 shrink-0 text-ink-300 group-hover:text-brand-600" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Suspense fallback={<Skeleton className="h-96" />}>
          <SidePanel today={today} />
        </Suspense>
      </div>

      {/* Tabella cantieri */}
      <Card>
        <CardHeader
          title="Cantieri aperti"
          subtitle="Clicca una riga per aprire la scheda. La tacca nera sulla barra indica il tempo trascorso."
          action={<Link href="/app/cantieri" className="text-xs font-semibold text-brand-700 hover:underline">Tutti i cantieri →</Link>}
        />
        {sorted.length === 0 ? (
          <div className="p-5">
            <EmptyState title="Nessun cantiere aperto" text="I cantieri chiusi restano consultabili dall'elenco cantieri." action={<ButtonLink href="/app/cantieri/nuovo" size="sm">Nuovo cantiere</ButtonLink>} />
          </div>
        ) : (
          <SitesTable rows={sorted} today={today} />
        )}
      </Card>

      {/* Grafico margini */}
      {sorted.some((r) => r.revenue > 0) && (
        <Card>
          <CardHeader title="Margine previsto e margine a budget" subtitle="Se la barra arancione è più corta di quella scura, il cantiere sta perdendo margine rispetto al preventivo" />
          <div className="p-4">
            <MarginChart
              data={sorted.filter((r) => r.revenue > 0).map((r) => ({
                name: r.name, code: r.code,
                forecast: Number(r.forecast_margin), budget: Number(r.budget_margin),
                forecastPct: r.forecast_margin_pct,
                budgetPct: r.revenue > 0 ? Math.round((r.budget_margin / r.revenue) * 1000) / 10 : null,
              }))}
            />
          </div>
        </Card>
      )}
    </div>
  );
}

function SitesTable({ rows, today }: { rows: SiteKpis[]; today: string }) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>Cantiere</Th>
          <Th className="text-center">Costi</Th>
          <Th className="text-center">Tempi</Th>
          <Th className="min-w-40">Avanzamento</Th>
          <Th className="text-right">Ricavo</Th>
          <Th className="text-right">Costo sostenuto</Th>
          <Th className="text-right">Previsto a finire</Th>
          <Th className="text-right">Margine prev.</Th>
          <Th className="text-right">Da validare</Th>
          <Th>Ultima attività</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <ClickableRow key={r.site_id} href={`/app/cantieri/${r.site_id}`}>
            <Td>
              <Link href={`/app/cantieri/${r.site_id}`} className="font-semibold text-ink-900 hover:text-brand-700">{r.name}</Link>
              <p className="text-xs text-ink-500">{r.code ?? "—"}{r.status !== "active" && <> · {r.status === "planned" ? "da iniziare" : "sospeso"}</>}</p>
            </Td>
            <Td className="text-center"><TrafficDot status={r.cost_status} /></Td>
            <Td className="text-center"><TrafficDot status={r.schedule_status} /></Td>
            <Td><ProgressVsTime progress={Number(r.progress_pct)} time={r.time_pct} status={r.schedule_status} /></Td>
            <Td className="text-right">
              {fmtEur(r.revenue)}
              {r.variations_approved > 0 && <p className="text-[11px] text-ink-500">di cui varianti {fmtEur(r.variations_approved)}</p>}
            </Td>
            <Td className="text-right">{fmtEur(r.actual_cost)}</Td>
            <Td className="text-right">
              {fmtEur(r.eac)}
              {r.cost_variance_pct != null && (
                <p className={cx("text-[11px]", r.cost_variance_pct > 0 ? "text-bad" : "text-ok")}>
                  {r.cost_variance_pct > 0 ? "+" : ""}{fmtNum(r.cost_variance_pct)}% sul budget
                </p>
              )}
            </Td>
            <Td className={cx("text-right font-semibold", r.forecast_margin < 0 ? "text-bad" : "text-ink-900")}>
              {r.forecast_margin_pct == null ? "–" : `${fmtNum(r.forecast_margin_pct)}%`}
              <p className="text-[11px] font-normal text-ink-500">{fmtEur(r.forecast_margin)}</p>
            </Td>
            <Td className="text-right">
              {r.pending_count > 0 ? (
                <Link href={`/app/validazioni?cantiere=${r.site_id}`} className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100">
                  {r.pending_count}
                </Link>
              ) : <span className="text-ink-300">0</span>}
            </Td>
            <Td className="whitespace-nowrap text-ink-600">{relDay(r.last_activity, today)}</Td>
          </ClickableRow>
        ))}
      </tbody>
    </Table>
  );
}

async function SidePanel({ today }: { today: string }) {
  const supabase = await createClient();
  const soon = addDaysISO(today, 15);
  const [dl, issues, deliveries, vars] = await Promise.all([
    supabase.from("deadlines")
      .select("id, title, due_date, scope, site:sites(id, name), employee:employees(full_name), vehicle:vehicles(name)")
      .eq("done", false).lte("due_date", soon).order("due_date").limit(10),
    supabase.from("site_events")
      .select("id, title, event_date, created_at, site:sites(id, name)")
      .eq("kind", "issue").eq("resolved", false).order("created_at", { ascending: false }).limit(8),
    supabase.from("deliveries")
      .select("id, description, expected_date, status, site:sites(id, name), supplier:suppliers(name)")
      .in("status", ["ordered", "late"]).or(`status.eq.late,expected_date.lt.${today}`)
      .order("expected_date").limit(8),
    supabase.from("variations")
      .select("id, title, amount, created_at, site:sites(id, name)")
      .eq("status", "proposed").order("created_at", { ascending: false }).limit(8),
  ]);

  return (
    <div className="space-y-4">
      <PanelCard icon={<BellRing size={16} />} title="Scadenze prossimi 15 giorni" href="/app/scadenze" count={dl.data?.length ?? 0} error={!!dl.error}>
        {(dl.data ?? []).map((d) => {
          const late = d.due_date < today;
          const ref = d.site?.name ?? d.employee?.full_name ?? d.vehicle?.name;
          return (
            <PanelRow key={d.id} href="/app/scadenze" title={d.title} sub={ref ?? "Azienda"}
              right={<span className={cx("tabular text-xs font-semibold", late ? "text-bad" : d.due_date === today ? "text-warn" : "text-ink-600")}>{late ? `Scaduta ${fmtDateShort(d.due_date)}` : d.due_date === today ? "Oggi" : fmtDateShort(d.due_date)}</span>}
              danger={late}
            />
          );
        })}
      </PanelCard>

      <PanelCard icon={<AlertOctagon size={16} />} title="Segnalazioni aperte" count={issues.data?.length ?? 0} error={!!issues.error}>
        {(issues.data ?? []).map((e) => (
          <PanelRow key={e.id} href={e.site ? `/app/cantieri/${e.site.id}/giornale` : "/app/cantieri"} title={e.title} sub={e.site?.name}
            right={<span className="tabular text-xs text-ink-500">{fmtDateShort(e.event_date)}</span>} danger />
        ))}
      </PanelCard>

      <PanelCard icon={<PackageX size={16} />} title="Consegne in ritardo" count={deliveries.data?.length ?? 0} error={!!deliveries.error}>
        {(deliveries.data ?? []).map((d) => (
          <PanelRow key={d.id} href={d.site ? `/app/cantieri/${d.site.id}/consegne` : "/app/cantieri"} title={d.description}
            sub={[d.supplier?.name, d.site?.name].filter(Boolean).join(" · ")}
            right={<span className="tabular text-xs font-semibold text-bad">{d.expected_date ? `attesa ${fmtDateShort(d.expected_date)}` : "in ritardo"}</span>} />
        ))}
      </PanelCard>

      <PanelCard icon={<FilePlus2 size={16} />} title="Varianti da valorizzare" count={vars.data?.length ?? 0} error={!!vars.error}>
        {(vars.data ?? []).map((v) => (
          <PanelRow key={v.id} href={v.site ? `/app/cantieri/${v.site.id}/varianti` : "/app/cantieri"} title={v.title} sub={v.site?.name}
            right={<span className="tabular text-xs font-semibold text-ink-700">{Number(v.amount) > 0 ? fmtEur(v.amount) : "da stimare"}</span>} />
        ))}
      </PanelCard>
    </div>
  );
}

function PanelCard({ icon, title, count, href, error, children }: { icon: React.ReactNode; title: string; count: number; href?: string; error?: boolean; children: React.ReactNode }) {
  return (
    <Card>
      <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-900"><span className="text-ink-400">{icon}</span>{title}</h3>
        <div className="flex items-center gap-2">
          {count > 0 && <Badge tone="neutral">{count}</Badge>}
          {href && <Link href={href} className="text-xs font-semibold text-brand-700 hover:underline">Tutte</Link>}
        </div>
      </div>
      {error ? (
        <p className="px-4 py-3 text-xs text-bad">Impossibile caricare questi dati.</p>
      ) : count === 0 ? (
        <p className="px-4 py-3 text-xs text-ink-500">Niente da segnalare.</p>
      ) : (
        <ul className="divide-y divide-ink-100">{children}</ul>
      )}
    </Card>
  );
}

function PanelRow({ href, title, sub, right, danger }: { href: string; title: string; sub?: string | null; right?: React.ReactNode; danger?: boolean }) {
  return (
    <li>
      <Link href={href} className="flex items-start justify-between gap-3 px-4 py-2.5 hover:bg-ink-50/70">
        <div className="min-w-0">
          <p className={cx("truncate text-sm font-medium", danger ? "text-ink-900" : "text-ink-800")}>{title}</p>
          {sub && <p className="truncate text-xs text-ink-500">{sub}</p>}
        </div>
        <div className="shrink-0 pt-0.5">{right}</div>
      </Link>
    </li>
  );
}

function FirstSteps() {
  return (
    <Card className="overflow-hidden">
      <div className="grid gap-0 md:grid-cols-5">
        <div className="bg-ink-900 p-8 text-white md:col-span-2">
          <Rocket className="text-brand-400" size={32} />
          <h2 className="mt-4 text-xl font-bold">Primi passi</h2>
          <p className="mt-2 text-sm text-ink-200">
            Il cruscotto si accende appena inserisci il primo cantiere con il suo budget. Da lì in poi ogni ora, mezzo e DDT registrati dalla squadra aggiornano margini e semafori in tempo reale.
          </p>
        </div>
        <div className="space-y-4 p-8 md:col-span-3">
          <Step n={1} title="Crea il primo cantiere" text="Dati, importo del contratto e fasi con il budget. Puoi incollare le righe direttamente dal tuo preventivo in Excel.">
            <ButtonLink href="/app/cantieri/nuovo" size="sm"><HardHat size={16} /> Nuovo cantiere</ButtonLink>
          </Step>
          <Step n={2} title="Completa la configurazione" text="Dipendenti, mezzi con i costi orari, account per la squadra e soglie dei semafori.">
            <ButtonLink href="/app/benvenuto" variant="secondary" size="sm">Apri la guida</ButtonLink>
          </Step>
          <Step n={3} title="Fai partire la squadra" text="Gli operai registrano ore, mezzi e documenti dal telefono: tu validi dalla coda.">
            <ButtonLink href="/app/validazioni" variant="ghost" size="sm"><ClipboardCheck size={16} /> Coda di validazione</ButtonLink>
          </Step>
        </div>
      </div>
    </Card>
  );
}

function Step({ n, title, text, children }: { n: number; title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-800">{n}</span>
      <div>
        <p className="font-semibold text-ink-900">{title}</p>
        <p className="mt-0.5 text-sm text-ink-600">{text}</p>
        <div className="mt-2">{children}</div>
      </div>
    </div>
  );
}

