import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { SiteKpis } from "@/lib/kpi";
import { addDaysISO, todayISO } from "@/lib/format";
import { daysBetween, makeRateLookup, type Rate } from "./util";

/** Dati anagrafici del cantiere con cliente e capocantiere (memoizzato per richiesta). */
export const getSite = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("sites")
    .select("*, client:clients(id, name), foreman:profiles(id, full_name)")
    .eq("id", id)
    .maybeSingle();
  return data;
});

/** Indicatori del cantiere da rpc site_kpis (memoizzato per richiesta). */
export const getSiteKpis = cache(async (id: string): Promise<SiteKpis | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("site_kpis", { p_site: id });
  if (error || !data) return null;
  return data as unknown as SiteKpis;
});

/** Cruscotto aziendale da rpc company_dashboard. */
export const getDashboard = cache(async (includeClosed = false): Promise<{ rows: SiteKpis[]; error: string | null }> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("company_dashboard", { p_include_closed: includeClosed });
  if (error) return { rows: [], error: "Impossibile calcolare gli indicatori dei cantieri. Riprova tra poco." };
  return { rows: (data as unknown as SiteKpis[]) ?? [], error: null };
});

export type CurvePoint = { day: string; actual: number | null; planned: number };

/**
 * Curva dei costi: costo effettivo cumulato (fino a oggi) e costo previsto maturato secondo il programma
 * (budget di ogni fase distribuito linearmente sulle sue date previste, o su quelle del cantiere).
 * Stessa logica di site_actual_costs: esclusi i rifiutati, DDT collegati a fattura non contati.
 */
/** Legge tutte le pagine di una query (blocchi da 1000 righe). */
async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<{ data: T[] }> {
  const size = 1000;
  const out: T[] = [];
  for (let i = 0; i < 200; i++) {
    const { data, error } = await page(i * size, i * size + size - 1);
    if (error || !data) break;
    out.push(...data);
    if (data.length < size) break;
  }
  return { data: out };
}

export async function getCostCurve(site: {
  id: string; start_date: string | null; planned_end_date: string | null; actual_end_date: string | null;
}): Promise<CurvePoint[]> {
  const supabase = await createClient();
  const id = site.id;
  // PostgREST restituisce al massimo 1000 righe per richiesta: si legge a pagine
  const [ts, eq, mu, ex, wt, rates, phases, lines] = await Promise.all([
    allRows((a, b) => supabase.from("timesheets").select("work_date, hours, employee_id").eq("site_id", id).neq("status", "rejected").order("id").range(a, b)),
    allRows((a, b) => supabase.from("equipment_usage").select("work_date, hours, vehicle_id").eq("site_id", id).neq("status", "rejected").order("id").range(a, b)),
    allRows((a, b) => supabase.from("material_usage").select("work_date, quantity, unit_price, material:materials(default_price)").eq("site_id", id).neq("status", "rejected").order("id").range(a, b)),
    allRows((a, b) => supabase.from("expenses").select("doc_date, created_at, amount").eq("site_id", id).neq("status", "rejected").is("linked_invoice_id", null).order("id").range(a, b)),
    allRows((a, b) => supabase.from("waste_transfers").select("transfer_date, cost").eq("site_id", id).order("id").range(a, b)),
    supabase.from("cost_rates").select("employee_id, vehicle_id, hourly_cost, valid_from"),
    supabase.from("site_phases").select("id, planned_start, planned_end").eq("site_id", id),
    supabase.from("site_budget_lines").select("phase_id, category, amount").eq("site_id", id).neq("category", "revenue"),
  ]);
  const rate = makeRateLookup((rates.data ?? []) as Rate[]);
  const daily = new Map<string, number>();
  const add = (d: string | null | undefined, v: number) => {
    if (!d || !Number.isFinite(v) || v === 0) return;
    daily.set(d, (daily.get(d) ?? 0) + v);
  };
  for (const r of ts.data ?? []) add(r.work_date, Number(r.hours) * rate("e", r.employee_id, r.work_date));
  for (const r of eq.data ?? []) add(r.work_date, Number(r.hours) * rate("v", r.vehicle_id, r.work_date));
  for (const r of mu.data ?? []) {
    const mat = r.material as { default_price: number | null } | null;
    add(r.work_date, Number(r.quantity) * Number(r.unit_price ?? mat?.default_price ?? 0));
  }
  for (const r of ex.data ?? []) add(r.doc_date ?? r.created_at.slice(0, 10), Number(r.amount ?? 0));
  for (const r of wt.data ?? []) add(r.transfer_date, Number(r.cost ?? 0));

  const today = todayISO();
  const costDays = [...daily.keys()].sort();
  const from = site.start_date ?? costDays[0] ?? addDaysISO(today, -30);
  const lastActual = site.actual_end_date && site.actual_end_date < today ? site.actual_end_date : today;
  let to = [lastActual, site.planned_end_date ?? lastActual].sort().at(-1)!;
  if (daysBetween(from, to) > 1500) to = addDaysISO(from, 1500);
  if (to < from) return [];

  // previsto per fase
  const phaseCost = new Map<string | null, number>();
  for (const l of lines.data ?? []) phaseCost.set(l.phase_id, (phaseCost.get(l.phase_id) ?? 0) + Number(l.amount));
  const siteStart = site.start_date ?? from;
  const siteEnd = site.planned_end_date ?? to;
  const plan: { ps: string; pe: string; cost: number }[] = [];
  for (const p of phases.data ?? []) {
    const cost = phaseCost.get(p.id) ?? 0;
    if (!cost) continue;
    const ps = p.planned_start ?? siteStart;
    const pe = [p.planned_end ?? siteEnd, ps].sort().at(-1)!;
    plan.push({ ps, pe, cost });
  }
  const loose = phaseCost.get(null) ?? 0;
  if (loose) plan.push({ ps: siteStart, pe: [siteEnd, siteStart].sort().at(-1)!, cost: loose });

  const out: CurvePoint[] = [];
  let cum = 0;
  // costi registrati prima dell'inizio: inclusi nel primo punto
  for (const d of costDays) if (d < from) cum += daily.get(d)!;
  for (let d = from; d <= to; d = addDaysISO(d, 1)) {
    cum += daily.get(d) ?? 0;
    let planned = 0;
    for (const p of plan) {
      if (d >= p.pe) planned += p.cost;
      else if (d >= p.ps) planned += (p.cost * (daysBetween(p.ps, d) + 1)) / (daysBetween(p.ps, p.pe) + 1);
    }
    out.push({ day: d, actual: d <= lastActual ? Math.round(cum) : null, planned: Math.round(planned) });
  }
  return out;
}

/** URL firmati (1 ora) per una lista di percorsi nel bucket files. */
export async function signedUrls(paths: (string | null | undefined)[]): Promise<Map<string, string>> {
  const list = [...new Set(paths.filter((p): p is string => !!p))];
  const map = new Map<string, string>();
  if (!list.length) return map;
  const supabase = await createClient();
  const { data } = await supabase.storage.from("files").createSignedUrls(list, 3600);
  for (const d of data ?? []) if (d.path && d.signedUrl) map.set(d.path, d.signedUrl);
  return map;
}

/** Suggerisce il prossimo codice cantiere C-AAAA-NNN. */
export async function suggestSiteCode(): Promise<string> {
  const supabase = await createClient();
  const year = todayISO().slice(0, 4);
  const { data } = await supabase.from("sites").select("code").like("code", `C-${year}-%`);
  let max = 0;
  for (const r of data ?? []) {
    const m = r.code?.match(/^C-\d{4}-(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `C-${year}-${String(max + 1).padStart(3, "0")}`;
}
