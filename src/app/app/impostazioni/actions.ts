"use server";
import { revalidatePath } from "next/cache";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errMsg, fail, fNum, fStr, ok, type ActionResult } from "@/components/ufficio/result";
import type { TablesUpdate } from "@/lib/supabase/database.types";

/** Aggiorna una sezione dei dati azienda. La RLS consente la modifica solo al titolare. */
export async function updateCompany(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireOffice();
  if (!s.isAdmin) return fail("Solo il titolare può modificare queste impostazioni.");
  const section = fStr(fd, "section");
  let patch: TablesUpdate<"companies"> = {};
  if (section === "dati") {
    const name = fStr(fd, "name");
    if (!name) return fail("La ragione sociale è obbligatoria.");
    const vat = fStr(fd, "vat_number")?.replace(/\s/g, "").toUpperCase().replace(/^IT/, "") ?? null;
    if (vat && !/^\d{11}$/.test(vat)) return fail("La partita IVA deve avere 11 cifre.");
    patch = { name, vat_number: vat, address: fStr(fd, "address") };
  } else if (section === "orari") {
    const start = fStr(fd, "default_start_time");
    const end = fStr(fd, "default_end_time");
    const brk = fNum(fd, "default_break_minutes");
    if (!start || !end || brk == null) return fail("Compila inizio, fine e pausa.");
    if (end <= start) return fail("L'ora di fine deve essere successiva all'inizio.");
    if (brk < 0 || brk > 240) return fail("Pausa non valida (0-240 minuti).");
    patch = { default_start_time: start, default_end_time: end, default_break_minutes: Math.round(brk) };
  } else if (section === "soglie") {
    const w = fNum(fd, "threshold_warning");
    const c = fNum(fd, "threshold_critical");
    if (w == null || c == null) return fail("Indica entrambe le soglie.");
    if (w < 0 || c > 100) return fail("Le soglie devono essere tra 0 e 100%.");
    if (w >= c) return fail("La soglia di attenzione deve essere più bassa di quella critica.");
    patch = { threshold_warning: w, threshold_critical: c };
  } else {
    return fail("Sezione non valida.");
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("companies").update(patch).eq("id", s.company.id).select("id");
  if (error) return fail(errMsg(error));
  if (!data?.length) return fail("Solo il titolare può modificare queste impostazioni.");
  revalidatePath("/app", "layout");
  return ok("Impostazioni salvate.");
}
