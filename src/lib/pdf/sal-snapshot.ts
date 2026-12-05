import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { SiteKpis } from "@/lib/kpi";
import type { Tables } from "@/lib/supabase/database.types";
import type { SalSnapshot } from "./types";

type SB = Awaited<ReturnType<typeof createClient>>;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Costruisce la fotografia dei dati per un nuovo SAL o relazione finale. */
export async function buildSalSnapshot(
  sb: SB,
  company: Tables<"companies">,
  siteId: string,
  kind: "sal" | "final",
  photoIds: string[],
): Promise<SalSnapshot> {
  const [{ data: site, error: siteErr }, kpiRes, { data: variations }, { data: prevSals }, { data: photos }] = await Promise.all([
    sb.from("sites").select("*").eq("id", siteId).single(),
    sb.rpc("site_kpis", { p_site: siteId }),
    sb.from("variations").select("title, amount, status, created_at").eq("site_id", siteId).in("status", ["approved", "invoiced"]).order("created_at"),
    sb.from("sal_reports").select("number, kind, period_to, created_at, amount").eq("site_id", siteId).eq("kind", "sal").order("number"),
    photoIds.length
      ? sb.from("photos").select("id, path, caption, taken_at").eq("site_id", siteId).in("id", photoIds)
      : Promise.resolve({ data: [] as { id: string; path: string; caption: string | null; taken_at: string }[] }),
  ]);
  if (siteErr || !site) throw new Error("Cantiere non trovato");
  if (kpiRes.error || !kpiRes.data) throw new Error("Indicatori non disponibili");
  const k = kpiRes.data as unknown as SiteKpis;

  const { data: client } = site.client_id
    ? await sb.from("clients").select("name, vat_number, address").eq("id", site.client_id).maybeSingle()
    : { data: null };

  const progress = Number(k.progress_pct) || 0;
  const revenue = Number(k.revenue) || 0;
  const executed = r2((revenue * progress) / 100);
  const previous = (prevSals ?? []).map((p) => ({ number: p.number, kind: p.kind, period_to: p.period_to, created_at: p.created_at, amount: Number(p.amount ?? 0) }));
  const previousTotal = r2(previous.reduce((a, p) => a + p.amount, 0));
  const order = new Map(photoIds.map((id, i) => [id, i]));

  return {
    version: 1,
    generated_at: new Date().toISOString(),
    company: { name: company.name, vat_number: company.vat_number, address: company.address },
    client: client ?? null,
    site: {
      name: site.name, code: site.code, address: site.address, start_date: site.start_date,
      planned_end_date: site.planned_end_date, actual_end_date: site.actual_end_date,
    },
    kpi: { contract_value: Number(k.contract_value) || 0, variations_approved: Number(k.variations_approved) || 0, revenue, progress_pct: progress },
    phases: k.phases.map((p) => ({ name: p.name, progress: Number(p.progress) || 0, revenue: Number(p.revenue) || 0, earned: r2(((Number(p.revenue) || 0) * (Number(p.progress) || 0)) / 100) })),
    variations: (variations ?? []).map((v) => ({ title: v.title, amount: Number(v.amount), status: v.status })),
    previous,
    executed_total: executed,
    previous_total: previousTotal,
    amount: r2(executed - previousTotal),
    photos: (photos ?? []).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)),
  };
}
