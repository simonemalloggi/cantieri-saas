import { Suspense } from "react";
import Link from "next/link";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayISO, addDaysISO } from "@/lib/format";
import { Alert, Card, cx, EmptyState } from "@/components/ui";
import { PageSkeleton } from "@/components/cantiere/bits";
import { TIMELINE_GROUPS, TimelineItem, type TimelineRow } from "@/components/cantiere/timeline-item";

type P = Promise<{ id: string }>;
type SP = Promise<{ tipo?: string }>;

export default function TimelinePage({ params, searchParams }: { params: P; searchParams: SP }) {
  return (
    <Suspense fallback={<PageSkeleton rows={2} />}>
      <Timeline params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function dayLabel(iso: string, today: string) {
  if (iso === today) return "Oggi";
  if (iso === addDaysISO(today, -1)) return "Ieri";
  const s = new Date(iso + "T12:00:00").toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

async function Timeline({ params, searchParams }: { params: P; searchParams: SP }) {
  await requireOffice();
  const { id } = await params;
  const { tipo } = await searchParams;
  const group = TIMELINE_GROUPS.find((g) => g.id === tipo);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("site_timeline", { p_site: id, p_limit: 400 });
  const today = todayISO();
  const all = (data ?? []) as TimelineRow[];
  const rows = group ? all.filter((r) => group.match(r.kind)) : all;

  const byDay = new Map<string, TimelineRow[]>();
  for (const r of rows) {
    const d = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(new Date(r.at));
    byDay.set(d, [...(byDay.get(d) ?? []), r]);
  }
  const base = `/app/cantieri/${id}/timeline`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        <Chip href={base} active={!group} label="Tutto" count={all.length} />
        {TIMELINE_GROUPS.map((g) => (
          <Chip key={g.id} href={`${base}?tipo=${g.id}`} active={group?.id === g.id} label={g.label} count={all.filter((r) => g.match(r.kind)).length} />
        ))}
      </div>
      {error && <Alert tone="red">Impossibile caricare la timeline. Riprova.</Alert>}
      {!error && rows.length === 0 ? (
        <EmptyState title={group ? `Nessun elemento di tipo “${group.label}”` : "Timeline vuota"} text="Ore, mezzi, documenti, foto e note inserite dalla squadra compariranno qui in ordine cronologico." />
      ) : (
        <div className="space-y-4">
          {[...byDay.entries()].map(([day, items]) => (
            <Card key={day}>
              <div className="sticky top-0 z-10 flex items-center justify-between rounded-t-xl border-b border-ink-100 bg-white/95 px-5 py-2.5 backdrop-blur">
                <h3 className="text-sm font-semibold text-ink-900">{dayLabel(day, today)}</h3>
                <span className="text-xs text-ink-500">{items.length} {items.length === 1 ? "elemento" : "elementi"}</span>
              </div>
              <ul className="divide-y divide-ink-100 px-5">
                {items.map((r) => <TimelineItem key={`${r.kind}-${r.ref_id}`} row={r} />)}
              </ul>
            </Card>
          ))}
          {all.length >= 400 && <p className="text-center text-xs text-ink-500">Mostrati gli ultimi 400 elementi.</p>}
        </div>
      )}
    </div>
  );
}

function Chip({ href, active, label, count }: { href: string; active: boolean; label: string; count: number }) {
  return (
    <Link href={href} className={cx("rounded-full px-3 py-1 text-xs font-medium ring-1",
      active ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-700 ring-ink-200 hover:bg-ink-50")}>
      {label} <span className={cx("tabular ml-0.5", active ? "text-ink-300" : "text-ink-400")}>{count}</span>
    </Link>
  );
}
