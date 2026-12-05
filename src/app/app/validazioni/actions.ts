"use server";
import { revalidatePath } from "next/cache";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errMsg, fail, fNum, fStr, ok, type ActionResult } from "@/components/ufficio/result";

const TABLES = ["timesheets", "equipment_usage", "material_usage", "expenses"] as const;
type EntryTable = (typeof TABLES)[number];

function refresh() {
  revalidatePath("/app", "layout");
}

/** Valida o respinge più registrazioni insieme (rpc approve_entries). */
export async function setEntriesStatus(table: EntryTable, ids: string[], status: "approved" | "rejected"): Promise<ActionResult> {
  await requireOffice();
  if (!TABLES.includes(table)) return fail("Tipo di registrazione non valido.");
  if (!ids.length) return fail("Nessuna registrazione selezionata.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("approve_entries", { p_table: table, p_ids: ids, p_status: status });
  if (error) return fail(errMsg(error));
  refresh();
  const n = data ?? 0;
  return ok(status === "approved" ? `${n} registrazioni validate.` : `${n} registrazioni respinte.`);
}

async function maybeApprove(table: EntryTable, id: string, fd: FormData) {
  if (fd.get("and_approve") !== "1") return null;
  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_entries", { p_table: table, p_ids: [id], p_status: "approved" });
  return error ? errMsg(error) : null;
}

export async function updateTimesheet(_: ActionResult, fd: FormData): Promise<ActionResult> {
  await requireOffice();
  const id = fStr(fd, "id");
  const start = fStr(fd, "start_time");
  const end = fStr(fd, "end_time");
  const brk = fNum(fd, "break_minutes") ?? 0;
  const site = fStr(fd, "site_id");
  if (!id || !start || !end || !site) return fail("Compila orario di inizio, fine e cantiere.");
  if (end <= start) return fail("L'ora di fine deve essere successiva all'inizio.");
  if (brk < 0 || brk > 600) return fail("Pausa non valida.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("timesheets")
    .update({ start_time: start, end_time: end, break_minutes: Math.round(brk), site_id: site, phase_id: fStr(fd, "phase_id"), notes: fStr(fd, "notes") })
    .eq("id", id);
  if (error) return fail(errMsg(error));
  const e2 = await maybeApprove("timesheets", id, fd);
  if (e2) return fail(e2);
  refresh();
  return ok("Ore aggiornate.");
}

export async function updateEquipment(_: ActionResult, fd: FormData): Promise<ActionResult> {
  await requireOffice();
  const id = fStr(fd, "id");
  const hours = fNum(fd, "hours");
  const site = fStr(fd, "site_id");
  const vehicle = fStr(fd, "vehicle_id");
  if (!id || hours == null || !site || !vehicle) return fail("Compila mezzo, ore e cantiere.");
  if (hours < 0 || hours > 24) return fail("Le ore devono essere tra 0 e 24.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("equipment_usage")
    .update({ hours, site_id: site, vehicle_id: vehicle, phase_id: fStr(fd, "phase_id"), employee_id: fStr(fd, "employee_id") })
    .eq("id", id);
  if (error) return fail(errMsg(error));
  const e2 = await maybeApprove("equipment_usage", id, fd);
  if (e2) return fail(e2);
  refresh();
  return ok("Utilizzo mezzo aggiornato.");
}

export async function updateMaterial(_: ActionResult, fd: FormData): Promise<ActionResult> {
  await requireOffice();
  const id = fStr(fd, "id");
  const qty = fNum(fd, "quantity");
  const site = fStr(fd, "site_id");
  if (!id || qty == null || !site) return fail("Compila quantità e cantiere.");
  if (qty <= 0) return fail("La quantità deve essere maggiore di zero.");
  const price = fNum(fd, "unit_price");
  if (price != null && price < 0) return fail("Prezzo non valido.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("material_usage")
    .update({ quantity: qty, unit_price: price, site_id: site, phase_id: fStr(fd, "phase_id") })
    .eq("id", id);
  if (error) return fail(errMsg(error));
  const e2 = await maybeApprove("material_usage", id, fd);
  if (e2) return fail(e2);
  refresh();
  return ok("Materiale aggiornato.");
}

export async function updateExpense(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireOffice();
  const id = fStr(fd, "id");
  if (!id) return fail("Registrazione non trovata.");
  const amount = fNum(fd, "amount");
  const liters = fNum(fd, "liters");
  if (amount != null && amount < 0) return fail("Importo non valido.");
  if (liters != null && liters < 0) return fail("Litri non validi.");
  const supabase = await createClient();
  let supplierId = fStr(fd, "supplier_id");
  let supplierName = fStr(fd, "supplier_name");
  if (supplierId === "__new" && supplierName) {
    // nuovo fornitore in anagrafica
    const { data: sup, error: se } = await supabase
      .from("suppliers")
      .insert({ company_id: s.company.id, name: supplierName, vat_number: fStr(fd, "supplier_vat") })
      .select("id")
      .single();
    if (se) return fail(errMsg(se));
    supplierId = sup.id;
  } else if (supplierId === "__new") {
    supplierId = null;
  }
  if (supplierId && !supplierName) {
    const { data: sup } = await supabase.from("suppliers").select("name").eq("id", supplierId).maybeSingle();
    supplierName = sup?.name ?? null;
  }
  const category = fStr(fd, "category") ?? "materials";
  const { error } = await supabase
    .from("expenses")
    .update({
      supplier_id: supplierId,
      supplier_name: supplierName,
      doc_number: fStr(fd, "doc_number"),
      doc_date: fStr(fd, "doc_date"),
      amount,
      liters,
      category,
      site_id: fStr(fd, "site_id"),
      phase_id: fStr(fd, "phase_id"),
      vehicle_id: fStr(fd, "vehicle_id"),
      description: fStr(fd, "description"),
    })
    .eq("id", id);
  if (error) return fail(errMsg(error));
  const e2 = await maybeApprove("expenses", id, fd);
  if (e2) return fail(e2);
  refresh();
  return ok(fd.get("and_approve") === "1" ? "Spesa salvata e validata." : "Spesa aggiornata.");
}
