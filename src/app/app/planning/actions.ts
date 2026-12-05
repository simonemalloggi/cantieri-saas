"use server";
import { revalidatePath } from "next/cache";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDaysISO } from "@/lib/format";
import { errMsg, fail, ok, type ActionResult } from "@/components/ufficio/result";

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Imposta le persone e i mezzi di un cantiere in un giorno (aggiunge i nuovi, toglie i deselezionati). */
export async function setCellAssignments(siteId: string, date: string, employeeIds: string[], vehicleIds: string[]): Promise<ActionResult> {
  const s = await requireOffice();
  if (!siteId || !isDate(date)) return fail("Cantiere o giorno non validi.");
  const supabase = await createClient();
  const { data: cur, error } = await supabase.from("assignments").select("id, employee_id, vehicle_id").eq("site_id", siteId).eq("work_date", date);
  if (error) return fail(errMsg(error));
  const curEmp = new Set((cur ?? []).map((a) => a.employee_id).filter(Boolean));
  const curVeh = new Set((cur ?? []).map((a) => a.vehicle_id).filter(Boolean));
  const toDelete = (cur ?? [])
    .filter((a) => (a.employee_id && !employeeIds.includes(a.employee_id)) || (a.vehicle_id && !vehicleIds.includes(a.vehicle_id)))
    .map((a) => a.id);
  const toInsert = [
    ...employeeIds.filter((id) => !curEmp.has(id)).map((id) => ({ company_id: s.company.id, site_id: siteId, work_date: date, employee_id: id })),
    ...vehicleIds.filter((id) => !curVeh.has(id)).map((id) => ({ company_id: s.company.id, site_id: siteId, work_date: date, vehicle_id: id })),
  ];
  if (toDelete.length) {
    const { error: e } = await supabase.from("assignments").delete().in("id", toDelete);
    if (e) return fail(errMsg(e));
  }
  if (toInsert.length) {
    const { error: e } = await supabase.from("assignments").insert(toInsert);
    if (e) return fail(errMsg(e));
  }
  revalidatePath("/app/planning");
  return ok("Planning aggiornato.");
}

export async function removeAssignment(id: string): Promise<ActionResult> {
  await requireOffice();
  const supabase = await createClient();
  const { error } = await supabase.from("assignments").delete().eq("id", id);
  if (error) return fail(errMsg(error));
  revalidatePath("/app/planning");
  return ok();
}

/** Copia le assegnazioni di un insieme di giorni (from[i] -> to[i]) senza creare doppioni. */
async function copyDays(pairs: [string, string][]): Promise<ActionResult> {
  const s = await requireOffice();
  const supabase = await createClient();
  const from = pairs.map((p) => p[0]);
  const to = pairs.map((p) => p[1]);
  const [{ data: src, error: e1 }, { data: dst, error: e2 }] = await Promise.all([
    supabase.from("assignments").select("site_id, work_date, employee_id, vehicle_id, notes").in("work_date", from),
    supabase.from("assignments").select("site_id, work_date, employee_id, vehicle_id").in("work_date", to),
  ]);
  if (e1 || e2) return fail(errMsg(e1 ?? e2));
  if (!src?.length) return fail("Non ci sono assegnazioni da copiare nel periodo di origine.");
  const map = new Map(pairs);
  const key = (a: { site_id: string; work_date: string; employee_id: string | null; vehicle_id: string | null }) =>
    `${a.site_id}|${a.work_date}|${a.employee_id ?? ""}|${a.vehicle_id ?? ""}`;
  const existing = new Set((dst ?? []).map(key));
  const rows = src
    .map((a) => ({ company_id: s.company.id, site_id: a.site_id, work_date: map.get(a.work_date)!, employee_id: a.employee_id, vehicle_id: a.vehicle_id, notes: a.notes }))
    .filter((a) => !existing.has(key(a)));
  if (!rows.length) return ok("Era già tutto copiato.");
  // Cantieri chiusi nel frattempo: non si copiano
  const { data: open } = await supabase.from("sites").select("id").in("id", [...new Set(rows.map((r) => r.site_id))]).neq("status", "closed");
  const openIds = new Set((open ?? []).map((x) => x.id));
  const final = rows.filter((r) => openIds.has(r.site_id));
  if (!final.length) return ok("Nessuna assegnazione da copiare (cantieri chiusi).");
  const { error } = await supabase.from("assignments").insert(final);
  if (error) return fail(errMsg(error));
  revalidatePath("/app/planning");
  return ok(`${final.length} assegnazioni copiate.`);
}

export async function copyPreviousDay(date: string): Promise<ActionResult> {
  if (!isDate(date)) return fail("Giorno non valido.");
  const dow = new Date(date + "T12:00:00").getDay(); // 1 = lunedì
  const prev = addDaysISO(date, dow === 1 ? -2 : -1); // il lunedì copia il sabato
  return copyDays([[prev, date]]);
}

export async function copyPreviousWeek(monday: string): Promise<ActionResult> {
  if (!isDate(monday)) return fail("Settimana non valida.");
  const pairs: [string, string][] = [0, 1, 2, 3, 4, 5].map((i) => [addDaysISO(monday, i - 7), addDaysISO(monday, i)]);
  return copyDays(pairs);
}
