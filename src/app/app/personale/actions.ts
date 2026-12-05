"use server";
import { revalidatePath } from "next/cache";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errMsg, fail, fBool, fNum, fStr, ok, type ActionResult } from "@/components/ufficio/result";

function refresh() {
  revalidatePath("/app/personale");
  revalidatePath("/app/benvenuto");
}

export async function saveEmployee(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireOffice();
  const id = fStr(fd, "id");
  const full_name = fStr(fd, "full_name");
  if (!full_name) return fail("Il nome è obbligatorio.");
  const row = { full_name, job_title: fStr(fd, "job_title"), phone: fStr(fd, "phone"), active: id ? fBool(fd, "active") : true };
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("employees").update(row).eq("id", id);
    if (error) return fail(errMsg(error));
    refresh();
    return ok("Dati salvati.");
  }
  const { data, error } = await supabase.from("employees").insert({ ...row, company_id: s.company.id }).select("id").single();
  if (error) return fail(errMsg(error));
  const cost = fNum(fd, "hourly_cost");
  if (cost != null && cost > 0) {
    const { error: e2 } = await supabase
      .from("cost_rates")
      .insert({ company_id: s.company.id, employee_id: data.id, hourly_cost: cost, valid_from: fStr(fd, "valid_from") ?? undefined });
    if (e2) return fail(`Dipendente creato, ma il costo orario non è stato salvato: ${errMsg(e2)}`);
  }
  refresh();
  return ok("Dipendente aggiunto.", { id: data.id });
}

/** Aggiunge un costo orario con data di validità: lo storico non viene sovrascritto. */
export async function addCostRate(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireOffice();
  const employee_id = fStr(fd, "employee_id");
  const vehicle_id = fStr(fd, "vehicle_id");
  const cost = fNum(fd, "hourly_cost");
  const from = fStr(fd, "valid_from");
  if ((!employee_id && !vehicle_id) || cost == null || !from) return fail("Indica costo orario e data di inizio validità.");
  if (cost < 0 || cost > 1000) return fail("Costo orario non valido.");
  const supabase = await createClient();
  // stessa data: aggiorna quella riga invece di duplicarla
  let q = supabase.from("cost_rates").select("id").eq("valid_from", from);
  q = employee_id ? q.eq("employee_id", employee_id) : q.eq("vehicle_id", vehicle_id!);
  const { data: same } = await q.maybeSingle();
  const { error } = same
    ? await supabase.from("cost_rates").update({ hourly_cost: cost }).eq("id", same.id)
    : await supabase.from("cost_rates").insert({ company_id: s.company.id, employee_id, vehicle_id, hourly_cost: cost, valid_from: from });
  if (error) return fail(errMsg(error));
  refresh();
  revalidatePath("/app/mezzi");
  return ok(same ? "Costo della stessa data aggiornato." : "Nuovo costo orario registrato.");
}

export async function deleteCostRate(id: string): Promise<ActionResult> {
  await requireOffice();
  const supabase = await createClient();
  const { data, error } = await supabase.from("cost_rates").delete().eq("id", id).select("id");
  if (error) return fail(errMsg(error));
  if (!data?.length) return fail("Costo non trovato o non hai i permessi.");
  refresh();
  revalidatePath("/app/mezzi");
  return ok("Costo eliminato.");
}
