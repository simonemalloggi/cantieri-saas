"use server";
import { revalidatePath } from "next/cache";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errMsg, fail, fStr, ok, type ActionResult } from "@/components/ufficio/result";

const SCOPES = ["company", "employee", "vehicle", "site"] as const;

function refresh() {
  revalidatePath("/app", "layout"); // badge scadenze nel menu
}

export async function saveDeadline(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireOffice();
  const id = fStr(fd, "id");
  const scope = fStr(fd, "scope") as (typeof SCOPES)[number] | null;
  const title = fStr(fd, "title");
  const due = fStr(fd, "due_date");
  if (!scope || !SCOPES.includes(scope)) return fail("Scegli a cosa si riferisce la scadenza.");
  if (!title || !due) return fail("Titolo e data di scadenza sono obbligatori.");
  const row = {
    scope,
    title,
    due_date: due,
    notes: fStr(fd, "notes"),
    employee_id: scope === "employee" ? fStr(fd, "employee_id") : null,
    vehicle_id: scope === "vehicle" ? fStr(fd, "vehicle_id") : null,
    site_id: scope === "site" ? fStr(fd, "site_id") : null,
  };
  if (scope === "employee" && !row.employee_id) return fail("Scegli il dipendente.");
  if (scope === "vehicle" && !row.vehicle_id) return fail("Scegli il mezzo.");
  if (scope === "site" && !row.site_id) return fail("Scegli il cantiere.");
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("deadlines").update(row).eq("id", id)
    : await supabase.from("deadlines").insert({ ...row, company_id: s.company.id });
  if (error) return fail(errMsg(error));
  refresh();
  return ok(id ? "Scadenza aggiornata." : "Scadenza aggiunta.");
}

/** Segna fatta; se nextDate è indicata crea la scadenza successiva con gli stessi dati. */
export async function markDeadlineDone(id: string, nextDate: string | null): Promise<ActionResult> {
  const s = await requireOffice();
  const supabase = await createClient();
  const { data: d, error } = await supabase.from("deadlines").update({ done: true }).eq("id", id).select("*").single();
  if (error) return fail(errMsg(error));
  if (nextDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return fail("Data della prossima scadenza non valida.");
    const { error: e2 } = await supabase.from("deadlines").insert({
      company_id: s.company.id, scope: d.scope, employee_id: d.employee_id, vehicle_id: d.vehicle_id, site_id: d.site_id,
      title: d.title, notes: d.notes, due_date: nextDate,
    });
    if (e2) return fail(`Segnata come fatta, ma la prossima scadenza non è stata creata: ${errMsg(e2)}`);
  }
  refresh();
  return ok(nextDate ? "Fatto. Prossima scadenza creata." : "Segnata come fatta.");
}

export async function reopenDeadline(id: string): Promise<ActionResult> {
  await requireOffice();
  const supabase = await createClient();
  const { error } = await supabase.from("deadlines").update({ done: false }).eq("id", id);
  if (error) return fail(errMsg(error));
  refresh();
  return ok("Scadenza riaperta.");
}

export async function deleteDeadline(id: string): Promise<ActionResult> {
  await requireOffice();
  const supabase = await createClient();
  const { data, error } = await supabase.from("deadlines").delete().eq("id", id).select("id");
  if (error) return fail(errMsg(error));
  if (!data?.length) return fail("Scadenza non trovata.");
  refresh();
  return ok("Scadenza eliminata.");
}
