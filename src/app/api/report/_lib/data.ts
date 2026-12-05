import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { addDaysISO, todayISO } from "@/lib/format";

type SB = Awaited<ReturnType<typeof createClient>>;

export type ReportFilters = { from: string; to: string; siteId: string | null; includePending: boolean };

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Filtri dalla query string; default: mese corrente. */
export function parseFilters(sp: Record<string, string | string[] | undefined> | URLSearchParams): ReportFilters {
  const get = (k: string) => {
    const v = sp instanceof URLSearchParams ? sp.get(k) : sp[k];
    return (Array.isArray(v) ? v[0] : v) ?? "";
  };
  const today = todayISO();
  const monthStart = today.slice(0, 8) + "01";
  const nextMonth = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 1, 12);
  const monthEnd = addDaysISO(nextMonth.toISOString().slice(0, 10), -1);
  let from = ISO.test(get("from")) ? get("from") : monthStart;
  let to = ISO.test(get("to")) ? get("to") : monthEnd;
  if (from > to) [from, to] = [to, from];
  const site = get("site");
  return { from, to, siteId: UUID.test(site) ? site : null, includePending: get("pending") === "1" };
}

export function filtersQuery(f: ReportFilters) {
  const q = new URLSearchParams({ from: f.from, to: f.to });
  if (f.siteId) q.set("site", f.siteId);
  if (f.includePending) q.set("pending", "1");
  return q.toString();
}

/** Legge tutte le pagine (PostgREST restituisce al massimo 1000 righe per richiesta). */
async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const size = 1000;
  const out: T[] = [];
  for (let i = 0; i < 100; i++) {
    const { data, error } = await page(i * size, i * size + size - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < size) break;
  }
  return out;
}

const statuses = (f: ReportFilters) => (f.includePending ? ["approved", "pending"] : ["approved"]);

// ---------------- Ore ----------------

export type HourRow = {
  employee: string; date: string; site: string; start: string; end: string; breakMin: number; hours: number; status: string;
};

export async function hoursDaily(sb: SB, f: ReportFilters): Promise<HourRow[]> {
  const rows = await fetchAll((a, b) => {
    let q = sb
      .from("timesheets")
      .select("work_date, start_time, end_time, break_minutes, hours, status, employee:employees(full_name), site:sites(name)")
      .gte("work_date", f.from)
      .lte("work_date", f.to)
      .in("status", statuses(f))
      .order("work_date")
      .order("start_time")
      .order("id")
      .range(a, b);
    if (f.siteId) q = q.eq("site_id", f.siteId);
    return q;
  });
  return rows
    .map((r) => ({
      employee: r.employee?.full_name ?? "–",
      date: r.work_date,
      site: r.site?.name ?? "–",
      start: r.start_time.slice(0, 5),
      end: r.end_time.slice(0, 5),
      breakMin: r.break_minutes,
      hours: Number(r.hours ?? 0),
      status: r.status,
    }))
    .sort((x, y) => x.employee.localeCompare(y.employee, "it") || x.date.localeCompare(y.date) || x.start.localeCompare(y.start));
}

export type MonthlyRow = {
  employee: string; month: string; days: number; hours: number; ordinary: number; overtime: number; weekend: number; pending: number;
};

/** Riepilogo per dipendente e mese: ordinarie fino a 8 h al giorno, oltre = straordinario. */
export function hoursMonthly(daily: HourRow[], dailyLimit = 8): MonthlyRow[] {
  const byDay = new Map<string, { employee: string; date: string; hours: number; pending: number }>();
  for (const r of daily) {
    const k = `${r.employee}|${r.date}`;
    const d = byDay.get(k) ?? { employee: r.employee, date: r.date, hours: 0, pending: 0 };
    d.hours += r.hours;
    if (r.status === "pending") d.pending += r.hours;
    byDay.set(k, d);
  }
  const out = new Map<string, MonthlyRow>();
  for (const d of byDay.values()) {
    const month = d.date.slice(0, 7);
    const k = `${d.employee}|${month}`;
    const m = out.get(k) ?? { employee: d.employee, month, days: 0, hours: 0, ordinary: 0, overtime: 0, weekend: 0, pending: 0 };
    const dow = new Date(d.date + "T12:00:00").getDay();
    m.days += 1;
    m.hours += d.hours;
    m.pending += d.pending;
    if (dow === 0 || dow === 6) m.weekend += d.hours;
    m.ordinary += Math.min(d.hours, dailyLimit);
    m.overtime += Math.max(0, d.hours - dailyLimit);
    out.set(k, m);
  }
  return [...out.values()].sort((a, b) => a.employee.localeCompare(b.employee, "it") || a.month.localeCompare(b.month));
}

// ---------------- Costi ----------------

export type CostRow = { siteId: string; site: string; category: string; amount: number };

/** Costi del periodo = costi a fine periodo − costi al giorno prima dell'inizio (rpc site_actual_costs). */
export async function costsBySite(sb: SB, f: ReportFilters): Promise<CostRow[]> {
  let q = sb.from("sites").select("id, name, status").order("name");
  if (f.siteId) q = q.eq("id", f.siteId);
  const { data: sites, error } = await q;
  if (error) throw error;
  const before = addDaysISO(f.from, -1);
  const out: CostRow[] = [];
  await Promise.all(
    (sites ?? []).map(async (s) => {
      const [end, start] = await Promise.all([
        sb.rpc("site_actual_costs", { p_site: s.id, p_to: f.to }),
        sb.rpc("site_actual_costs", { p_site: s.id, p_to: before }),
      ]);
      if (end.error) throw end.error;
      const sum = new Map<string, number>();
      for (const r of end.data ?? []) sum.set(r.category, (sum.get(r.category) ?? 0) + Number(r.amount));
      for (const r of start.data ?? []) sum.set(r.category, (sum.get(r.category) ?? 0) - Number(r.amount));
      for (const [category, amount] of sum) {
        if (Math.abs(amount) >= 0.005) out.push({ siteId: s.id, site: s.name, category, amount: Math.round(amount * 100) / 100 });
      }
    }),
  );
  return out.sort((a, b) => a.site.localeCompare(b.site, "it") || a.category.localeCompare(b.category));
}

// ---------------- Mezzi e carburante ----------------

export type VehicleRow = { vehicle: string; plate: string; hours: number; liters: number; fuelCost: number; litersPerHour: number | null };

export async function vehiclesReport(sb: SB, f: ReportFilters): Promise<VehicleRow[]> {
  const [usage, fuel, { data: vehicles }] = await Promise.all([
    fetchAll((a, b) => {
      let q = sb.from("equipment_usage").select("vehicle_id, hours").gte("work_date", f.from).lte("work_date", f.to).in("status", statuses(f)).order("id").range(a, b);
      if (f.siteId) q = q.eq("site_id", f.siteId);
      return q;
    }),
    fetchAll((a, b) => {
      let q = sb.from("expenses").select("vehicle_id, liters, amount").eq("kind", "fuel").not("vehicle_id", "is", null)
        .gte("doc_date", f.from).lte("doc_date", f.to).in("status", statuses(f)).order("id").range(a, b);
      if (f.siteId) q = q.eq("site_id", f.siteId);
      return q;
    }),
    sb.from("vehicles").select("id, name, plate"),
  ]);
  const m = new Map<string, { hours: number; liters: number; cost: number }>();
  const get = (id: string) => m.get(id) ?? (m.set(id, { hours: 0, liters: 0, cost: 0 }), m.get(id)!);
  for (const u of usage) get(u.vehicle_id).hours += Number(u.hours);
  for (const x of fuel) if (x.vehicle_id) { const g = get(x.vehicle_id); g.liters += Number(x.liters ?? 0); g.cost += Number(x.amount ?? 0); }
  const names = new Map((vehicles ?? []).map((v) => [v.id, v]));
  return [...m.entries()]
    .map(([id, v]) => ({
      vehicle: names.get(id)?.name ?? "–",
      plate: names.get(id)?.plate ?? "",
      hours: Math.round(v.hours * 100) / 100,
      liters: Math.round(v.liters * 100) / 100,
      fuelCost: Math.round(v.cost * 100) / 100,
      litersPerHour: v.hours > 0 && v.liters > 0 ? Math.round((v.liters / v.hours) * 10) / 10 : null,
    }))
    .sort((a, b) => a.vehicle.localeCompare(b.vehicle, "it"));
}

// ---------------- Conferimenti ----------------

export type WasteRow = {
  date: string; site: string; cer: string; description: string; tons: number | null; trips: number | null; destination: string; fir: string; cost: number | null;
};

export async function wasteReport(sb: SB, f: ReportFilters): Promise<WasteRow[]> {
  const rows = await fetchAll((a, b) => {
    let q = sb
      .from("waste_transfers")
      .select("transfer_date, cer_code, description, quantity_t, trips, destination, fir_number, cost, site:sites(name)")
      .gte("transfer_date", f.from)
      .lte("transfer_date", f.to)
      .order("transfer_date")
      .order("id")
      .range(a, b);
    if (f.siteId) q = q.eq("site_id", f.siteId);
    return q;
  });
  return rows.map((r) => ({
    date: r.transfer_date,
    site: r.site?.name ?? "–",
    cer: r.cer_code ?? "",
    description: r.description ?? "",
    tons: r.quantity_t == null ? null : Number(r.quantity_t),
    trips: r.trips,
    destination: r.destination ?? "",
    fir: r.fir_number ?? "",
    cost: r.cost == null ? null : Number(r.cost),
  }));
}
