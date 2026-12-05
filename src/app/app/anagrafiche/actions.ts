"use server";
import { revalidatePath } from "next/cache";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errMsg, fail, fBool, fNum, fStr, ok, type ActionResult } from "@/components/ufficio/result";

const P = "/app/anagrafiche";
const vat = (v: string | null) => (v ? v.replace(/\s/g, "").toUpperCase().replace(/^IT/, "") : null);

export async function saveSupplier(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireOffice();
  const id = fStr(fd, "id");
  const name = fStr(fd, "name");
  if (!name) return fail("La ragione sociale è obbligatoria.");
  const row = { name, vat_number: vat(fStr(fd, "vat_number")), category: fStr(fd, "category"), email: fStr(fd, "email"), phone: fStr(fd, "phone") };
  const supabase = await createClient();
  const { error } = id ? await supabase.from("suppliers").update(row).eq("id", id) : await supabase.from("suppliers").insert({ ...row, company_id: s.company.id });
  if (error) return fail(errMsg(error));
  revalidatePath(P);
  return ok(id ? "Fornitore aggiornato." : "Fornitore aggiunto.");
}

export async function deleteSupplier(id: string): Promise<ActionResult> {
  await requireOffice();
  const supabase = await createClient();
  const { data, error } = await supabase.from("suppliers").delete().eq("id", id).select("id");
  if (error) return fail(errMsg(error));
  if (!data?.length) return fail("Fornitore non trovato.");
  revalidatePath(P);
  return ok("Fornitore eliminato. I documenti già registrati conservano il nome.");
}

export async function saveClient(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireOffice();
  const id = fStr(fd, "id");
  const name = fStr(fd, "name");
  if (!name) return fail("Il nome del cliente è obbligatorio.");
  const row = { name, vat_number: vat(fStr(fd, "vat_number")), email: fStr(fd, "email"), phone: fStr(fd, "phone"), address: fStr(fd, "address") };
  const supabase = await createClient();
  const { error } = id ? await supabase.from("clients").update(row).eq("id", id) : await supabase.from("clients").insert({ ...row, company_id: s.company.id });
  if (error) return fail(errMsg(error));
  revalidatePath(P);
  return ok(id ? "Cliente aggiornato." : "Cliente aggiunto.");
}

export async function deleteClient(id: string): Promise<ActionResult> {
  await requireOffice();
  const supabase = await createClient();
  const { data, error } = await supabase.from("clients").delete().eq("id", id).select("id");
  if (error) return fail(errMsg(error));
  if (!data?.length) return fail("Cliente non trovato.");
  revalidatePath(P);
  return ok("Cliente eliminato.");
}

export async function saveMaterial(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireOffice();
  const id = fStr(fd, "id");
  const name = fStr(fd, "name");
  const unit = fStr(fd, "unit") ?? "pz";
  const price = fNum(fd, "default_price");
  if (!name) return fail("Il nome del materiale è obbligatorio.");
  if (price != null && price < 0) return fail("Prezzo non valido.");
  const row = { name, unit, default_price: price, favorite: fBool(fd, "favorite") };
  const supabase = await createClient();
  const { error } = id ? await supabase.from("materials").update(row).eq("id", id) : await supabase.from("materials").insert({ ...row, company_id: s.company.id });
  if (error) return fail(errMsg(error));
  revalidatePath(P);
  revalidatePath("/app/benvenuto");
  return ok(id ? "Materiale aggiornato." : "Materiale aggiunto.");
}

export async function toggleFavorite(id: string, favorite: boolean): Promise<ActionResult> {
  await requireOffice();
  const supabase = await createClient();
  const { error } = await supabase.from("materials").update({ favorite }).eq("id", id);
  if (error) return fail(errMsg(error));
  revalidatePath(P);
  revalidatePath("/app/benvenuto");
  return ok();
}

export async function deleteMaterial(id: string): Promise<ActionResult> {
  await requireOffice();
  const supabase = await createClient();
  const { count } = await supabase.from("material_usage").select("id", { count: "exact", head: true }).eq("material_id", id);
  if (count) return fail(`Il materiale è usato in ${count} registrazioni di cantiere: non si può eliminare. Puoi togliere la stella dei preferiti.`);
  const { data, error } = await supabase.from("materials").delete().eq("id", id).select("id");
  if (error) return fail(errMsg(error));
  if (!data?.length) return fail("Materiale non trovato.");
  revalidatePath(P);
  return ok("Materiale eliminato.");
}
