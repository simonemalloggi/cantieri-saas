import "server-only";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;
export type CompanyUser = { id: string; login: string | null; last_sign_in_at: string | null };

/** Login (email o nome utente interno) degli account dell'azienda. RPC in 0030_ufficio.sql. */
export async function companyUsers(supabase: Client): Promise<CompanyUser[]> {
  const rpc = supabase.rpc as unknown as (fn: string) => Promise<{ data: CompanyUser[] | null; error: unknown }>;
  const { data, error } = await rpc.call(supabase, "company_users");
  if (error || !data) return [];
  return data;
}

/** Costo orario valido oggi per ogni dipendente/mezzo (ultimo valid_from <= oggi). */
export function currentRates<T extends { employee_id: string | null; vehicle_id: string | null; hourly_cost: number; valid_from: string }>(
  rates: T[], today: string,
) {
  const byEmp = new Map<string, T>();
  const byVeh = new Map<string, T>();
  for (const r of rates) {
    if (r.valid_from > today) continue;
    const m = r.employee_id ? byEmp : byVeh;
    const k = (r.employee_id ?? r.vehicle_id)!;
    const cur = m.get(k);
    if (!cur || cur.valid_from < r.valid_from) m.set(k, r);
  }
  return { byEmp, byVeh };
}

/** Primo e ultimo giorno del mese di una data ISO. */
export function monthRange(iso: string) {
  const [y, m] = iso.split("-").map(Number);
  const from = `${y}-${String(m).padStart(2, "0")}-01`;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const to = `${y}-${String(m).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
  return { from, to };
}

export const MONTHS_IT = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
export function monthLabel(iso: string) {
  const [y, m] = iso.split("-").map(Number);
  return `${MONTHS_IT[m - 1]} ${y}`;
}
