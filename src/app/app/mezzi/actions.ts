"use server";
import { revalidatePath } from "next/cache";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errMsg, fail, fBool, fNum, fStr, ok, type ActionResult } from "@/components/ufficio/result";

const KINDS = ["machine", "truck", "van", "car", "equipment"];
const OWN = ["owned", "rented", "leasing"];

export async function saveVehicle(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireOffice();
  const id = fStr(fd, "id");
  const name = fStr(fd, "name");
  const kind = fStr(fd, "kind") ?? "machine";
  const ownership = fStr(fd, "ownership") ?? "owned";
  if (!name) return fail("Il nome del mezzo è obbligatorio.");
  if (!KINDS.includes(kind) || !OWN.includes(ownership)) return fail("Tipo o proprietà non validi.");
  const row = { name, plate: fStr(fd, "plate")?.toUpperCase() ?? null, kind, ownership, fuel: fStr(fd, "fuel"), active: id ? fBool(fd, "active") : true };
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("vehicles").update(row).eq("id", id);
    if (error) return fail(errMsg(error));
    revalidatePath("/app/mezzi");
    return ok("Mezzo aggiornato.");
  }
  const { data, error } = await supabase.from("vehicles").insert({ ...row, company_id: s.company.id }).select("id").single();
  if (error) return fail(errMsg(error));
  const cost = fNum(fd, "hourly_cost");
  if (cost != null && cost > 0) {
    const { error: e2 } = await supabase.from("cost_rates").insert({ company_id: s.company.id, vehicle_id: data.id, hourly_cost: cost, valid_from: fStr(fd, "valid_from") ?? undefined });
    if (e2) return fail(`Mezzo creato, ma il costo orario non è stato salvato: ${errMsg(e2)}`);
  }
  revalidatePath("/app/mezzi");
  revalidatePath("/app/benvenuto");
  return ok("Mezzo aggiunto.", { id: data.id });
}
