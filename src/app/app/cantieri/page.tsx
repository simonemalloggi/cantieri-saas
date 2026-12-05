import { Suspense } from "react";
import Link from "next/link";
import { HardHat, LayoutGrid, List, Plus, Search } from "lucide-react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, fmtEur, fmtNum, todayISO } from "@/lib/format";
import { worst, type SiteKpis } from "@/lib/kpi";
import { Alert, ButtonLink, Card, cx, EmptyState, PageHeader, StatusBadge, Table, Td, Th, TrafficDot } from "@/components/ui";
import { getDashboard } from "@/components/cantiere/data";
import { PageSkeleton, ProgressVsTime, relDay } from "@/components/cantiere/bits";
import { ClickableRow } from "@/components/cantiere/clickable-row";

export const metadata = { title: "Cantieri" };

type SP = Promise<{ stato?: string; q?: string; vista?: string }>;
const FILTERS = [
  { id: "active", label: "In corso" },
  { id: "planned", label: "Da iniziare" },
  { id: "suspended", label: "Sospesi" },
  { id: "closed", label: "Chiusi" },
  { id: "all", label: "Tutti" },
];

export default function SitesPage({ searchParams }: { searchParams: SP }) {
  return (
    <>
      <PageHeader
        title="Cantieri"
        subtitle="Tutti i cantieri dell'azienda con semafori di costi e tempi."
        actions={<ButtonLink href="/app/cantieri/nuovo"><Plus size={16} /> Nuovo cantiere</ButtonLink>}
      />
      <Suspense fallback={<PageSkeleton rows={2} />}>
        <SitesList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function SitesList({ searchParams }: { searchParams: SP }) {
  await requireOffice();
  const sp = await searchParams;
  const stato = FILTERS.some((f) => f.id === sp.stato) ? sp.stato! : "active";
  const q = (sp.q ?? "").trim();
  const vista = sp.vista === "tabella" ? "tabella" : "card";
  const today = todayISO();

  const supabase = await createClient();
  const [{ rows, error }, sitesRes] = await Promise.all([
    getDashboard(true),
    supabase.from("sites").select("id, address, client:clients(name), foreman:profiles(full_name)"),
  ]);
  const extra = new Map((sitesRes.data ?? []).map((s) => [s.id, s]));
  const counts = Object.fromEntries(FILTERS.map((f) => [f.id, f.id === "all" ? rows.length : rows.filter((r) => r.status === f.id).length]));

  const needle = q.toLowerCase();
  const list = rows
    .filter((r) => stato === "all" || r.status === stato)
    .filter((r) => {
      if (!needle) return true;
      const e = extra.get(r.site_id);
      return [r.name, r.code, e?.client?.name, e?.address].some((v) => v?.toLowerCase().includes(needle));
    })
    .sort((a, b) => (b.code ?? "").localeCompare(a.code ?? "") || a.name.localeCompare(b.name, "it"));

  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { stato, q: q || undefined, vista: vista === "tabella" ? "tabella" : undefined, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return `/app/cantieri${s ? `?${s}` : ""}`;
  };

  return (
    <div className="space-y-4">
      {error && <Alert tone="red">{error}</Alert>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-1 rounded-lg bg-ink-100 p-1" aria-label="Filtra per stato">
          {FILTERS.map((f) => (
            <Link key={f.id} href={href({ stato: f.id })}
              className={cx("rounded-md px-3 py-1.5 text-sm font-medium", stato === f.id ? "bg-white text-ink-900 shadow-sm" : "text-ink-600 hover:text-ink-900")}>
              {f.label} <span className="tabular ml-0.5 text-xs text-ink-400">{counts[f.id]}</span>
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <form action="/app/cantieri" className="relative">
            <input type="hidden" name="stato" value={stato} />
            {vista === "tabella" && <input type="hidden" name="vista" value="tabella" />}
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-400" />
            <input name="q" defaultValue={q} placeholder="Cerca nome, codice, cliente…" aria-label="Cerca cantieri"
              className="h-10 w-64 rounded-lg border-0 bg-white pr-3 pl-9 text-sm ring-1 ring-inset ring-ink-200 focus:ring-2 focus:ring-brand-500" />
          </form>
          <div className="flex rounded-lg bg-white ring-1 ring-ink-200">
            <Link href={href({ vista: undefined })} aria-label="Vista a schede" className={cx("rounded-l-lg p-2.5", vista === "card" ? "bg-ink-900 text-white" : "text-ink-500 hover:text-ink-900")}><LayoutGrid size={16} /></Link>
            <Link href={href({ vista: "tabella" })} aria-label="Vista a tabella" className={cx("rounded-r-lg p-2.5", vista === "tabella" ? "bg-ink-900 text-white" : "text-ink-500 hover:text-ink-900")}><List size={16} /></Link>
          </div>
        </div>
      </div>

      {list.length === 0 ? (
        rows.length === 0 ? (
          <EmptyState icon={<HardHat size={36} />} title="Ancora nessun cantiere"
            text="Crea il primo cantiere con il suo budget: in pochi minuti avrai semafori e margini aggiornati in tempo reale."
            action={<ButtonLink href="/app/cantieri/nuovo"><Plus size={16} /> Nuovo cantiere</ButtonLink>} />
        ) : (
          <EmptyState title="Nessun cantiere trovato"
            text={q ? `Nessun risultato per “${q}” tra i cantieri ${FILTERS.find((f) => f.id === stato)!.label.toLowerCase()}.` : `Nessun cantiere ${FILTERS.find((f) => f.id === stato)!.label.toLowerCase()}.`}
            action={<ButtonLink href={href({ stato: "all", q: undefined })} variant="secondary" size="sm">Mostra tutti</ButtonLink>} />
        )
      ) : vista === "tabella" ? (
        <Card>
          <Table>
            <thead>
              <tr>
                <Th>Cantiere</Th><Th>Cliente</Th><Th>Stato</Th><Th className="text-center">Costi</Th><Th className="text-center">Tempi</Th>
                <Th className="min-w-40">Avanzamento</Th><Th className="text-right">Ricavo</Th><Th className="text-right">Costo sostenuto</Th>
                <Th className="text-right">Margine prev.</Th><Th>Fine prevista</Th><Th>Ultima attività</Th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <ClickableRow key={r.site_id} href={`/app/cantieri/${r.site_id}`}>
                  <Td>
                    <Link href={`/app/cantieri/${r.site_id}`} className="font-semibold text-ink-900 hover:text-brand-700">{r.name}</Link>
                    <p className="text-xs text-ink-500">{r.code ?? "—"}</p>
                  </Td>
                  <Td className="text-ink-600">{extra.get(r.site_id)?.client?.name ?? "—"}</Td>
                  <Td><StatusBadge status={r.status} /></Td>
                  <Td className="text-center"><TrafficDot status={r.cost_status} /></Td>
                  <Td className="text-center"><TrafficDot status={r.schedule_status} /></Td>
                  <Td><ProgressVsTime progress={Number(r.progress_pct)} time={r.time_pct} status={r.schedule_status} /></Td>
                  <Td className="text-right">{fmtEur(r.revenue)}</Td>
                  <Td className="text-right">{fmtEur(r.actual_cost)}</Td>
                  <Td className={cx("text-right font-semibold", r.forecast_margin < 0 && "text-bad")}>{r.forecast_margin_pct == null ? "–" : `${fmtNum(r.forecast_margin_pct)}%`}</Td>
                  <Td className="whitespace-nowrap">{fmtDate(r.planned_end_date)}</Td>
                  <Td className="whitespace-nowrap text-ink-600">{relDay(r.last_activity, today)}</Td>
                </ClickableRow>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((r) => <SiteCard key={r.site_id} k={r} client={extra.get(r.site_id)?.client?.name} foreman={extra.get(r.site_id)?.foreman?.full_name} today={today} />)}
        </div>
      )}
    </div>
  );
}

function SiteCard({ k, client, foreman, today }: { k: SiteKpis; client?: string | null; foreman?: string | null; today: string }) {
  const st = worst(k.cost_status, k.schedule_status);
  const closed = k.status === "closed";
  return (
    <Link href={`/app/cantieri/${k.site_id}`} className="group block">
      <Card className={cx("relative h-full overflow-hidden p-5 transition-shadow group-hover:shadow-md", closed && "opacity-80")}>
        <span className={cx("absolute inset-x-0 top-0 h-1", closed ? "bg-ink-200" : st === "red" ? "bg-bad" : st === "amber" ? "bg-warn" : "bg-ok")} />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-ink-500">{k.code ?? "Senza codice"}</p>
            <h3 className="truncate font-semibold text-ink-900 group-hover:text-brand-700">{k.name}</h3>
            <p className="truncate text-xs text-ink-500">{client ?? "Cliente non indicato"}{foreman ? ` · ${foreman}` : ""}</p>
          </div>
          <StatusBadge status={k.status} />
        </div>
        {!closed && (
          <div className="mt-3 flex gap-4 text-xs text-ink-600">
            <span className="inline-flex items-center gap-1.5"><TrafficDot status={k.cost_status} /> Costi</span>
            <span className="inline-flex items-center gap-1.5"><TrafficDot status={k.schedule_status} /> Tempi</span>
          </div>
        )}
        <div className="mt-4"><ProgressVsTime progress={Number(k.progress_pct)} time={closed ? null : k.time_pct} status={closed ? "green" : k.schedule_status} /></div>
        <dl className="tabular mt-4 grid grid-cols-3 gap-2 border-t border-ink-100 pt-3 text-xs">
          <div><dt className="text-ink-500">Ricavo</dt><dd className="font-semibold text-ink-900">{fmtEur(k.revenue)}</dd></div>
          <div><dt className="text-ink-500">Costo</dt><dd className="font-semibold text-ink-900">{fmtEur(k.actual_cost)}</dd></div>
          <div><dt className="text-ink-500">Margine prev.</dt><dd className={cx("font-semibold", k.forecast_margin < 0 ? "text-bad" : "text-ink-900")}>{k.forecast_margin_pct == null ? "–" : `${fmtNum(k.forecast_margin_pct)}%`}</dd></div>
        </dl>
        <p className="mt-3 text-[11px] text-ink-400">
          {closed ? "Cantiere chiuso" : <>Fine prevista {fmtDate(k.planned_end_date)} · ultima attività {relDay(k.last_activity, today)}</>}
          {k.pending_count > 0 && !closed && <span className="ml-1 font-semibold text-amber-700">· {k.pending_count} da validare</span>}
        </p>
      </Card>
    </Link>
  );
}
