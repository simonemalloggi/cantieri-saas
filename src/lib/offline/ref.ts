"use client";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { addDaysISO, todayISO } from "@/lib/format";
import { kvGet, kvSet } from "./db";
import type { CampoSession, RefData } from "./types";

export type Supa = SupabaseClient<Database>;

const refKey = (userId: string) => `ref:${userId}`;
const sessionKey = (userId: string) => `session:${userId}`;

export async function loadRef(userId: string): Promise<RefData | null> {
  const r = await kvGet<RefData>(refKey(userId));
  if (!r) return null;
  // "inviato oggi" vale solo per il giorno in cui è stato calcolato
  if (r.today !== todayISO()) return { ...r, today: todayISO(), sentToday: [] };
  return r;
}

export async function saveRef(ref: RefData): Promise<void> {
  await kvSet(refKey(ref.userId), ref);
}

export async function saveSession(s: CampoSession): Promise<void> {
  await kvSet(sessionKey(s.userId), s);
}

/** Segna localmente che il turno di oggi per quel cantiere è stato registrato (ottimistico). */
export async function markSentToday(userId: string, siteId: string): Promise<RefData | null> {
  const r = await loadRef(userId);
  if (!r) return null;
  if (!r.sentToday.includes(siteId)) r.sentToday = [...r.sentToday, siteId];
  await saveRef(r);
  return r;
}

/**
 * Scarica i dati di riferimento da Supabase e li salva in cache.
 * Non legge MAI tabelle economiche (cost_rates, site_financials, site_budget_lines)
 * né prezzi dei materiali.
 */
export async function refreshRef(supabase: Supa, s: CampoSession): Promise<RefData> {
  const today = todayISO();
  const tomorrow = addDaysISO(today, 1);

  const [sitesR, vehiclesR, materialsR, employeesR, assignR] = await Promise.all([
    supabase.from("sites").select("id, code, name, address, status, lat, lng").neq("status", "closed").order("name"),
    supabase.from("vehicles").select("id, name, plate, kind").eq("active", true).order("name"),
    supabase.from("materials").select("id, name, unit, favorite").order("favorite", { ascending: false }).order("name"),
    supabase.from("employees").select("id, full_name, job_title").eq("active", true).order("full_name"),
    supabase
      .from("assignments")
      .select("id, site_id, work_date, employee_id, vehicle_id, notes")
      .in("work_date", [today, tomorrow]),
  ]);
  const firstErr = sitesR.error ?? vehiclesR.error ?? materialsR.error ?? employeesR.error ?? assignR.error;
  if (firstErr) throw new Error(firstErr.message);

  const sites = sitesR.data ?? [];
  const siteIds = sites.map((x) => x.id);

  // Fasi dei cantieri aperti + ultimi turni dell'utente
  const lastQ = supabase.from("timesheets").select("start_time, end_time, break_minutes").order("created_at", { ascending: false }).limit(1);
  const todayQ = supabase.from("timesheets").select("site_id").eq("work_date", today);
  const [phasesR, lastR, todayR] = await Promise.all([
    siteIds.length
      ? supabase.from("site_phases").select("id, site_id, name, sort, progress_pct").in("site_id", siteIds).order("sort")
      : Promise.resolve({ data: [], error: null }),
    s.employeeId ? lastQ.eq("employee_id", s.employeeId) : lastQ.eq("created_by", s.userId),
    s.employeeId ? todayQ.eq("employee_id", s.employeeId) : todayQ.eq("created_by", s.userId),
  ]);
  if (phasesR.error) throw new Error(phasesR.error.message);

  const last = lastR.data?.[0];
  const ref: RefData = {
    savedAt: new Date().toISOString(),
    userId: s.userId,
    today,
    sites,
    phases: (phasesR.data ?? []).map((p) => ({ ...p, progress_pct: Number(p.progress_pct) })),
    vehicles: vehiclesR.data ?? [],
    materials: materialsR.data ?? [],
    employees: employeesR.data ?? [],
    assignments: assignR.data ?? [],
    lastShift: last
      ? { startTime: last.start_time.slice(0, 5), endTime: last.end_time.slice(0, 5), breakMinutes: last.break_minutes }
      : null,
    sentToday: Array.from(new Set((todayR.data ?? []).map((t) => t.site_id))),
  };

  // Mantiene i "già inviato" ottimistici non ancora visibili sul server
  const prev = await loadRef(s.userId);
  if (prev && prev.today === today) {
    ref.sentToday = Array.from(new Set([...ref.sentToday, ...prev.sentToday]));
  }
  await saveRef(ref);
  return ref;
}
