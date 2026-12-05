import { z } from "zod";
import { apiGuard, jsonError } from "@/app/api/_lib/guard";
import { extractDocument, OCR_MODEL, OCR_SUPPORTED, sniffMediaType } from "@/lib/ocr/extract";
import type { TablesUpdate, Json } from "@/lib/supabase/database.types";

const bodySchema = z.object({ expense_id: z.guid() });

/**
 * Lettura automatica di un documento di spesa (DDT, scontrino, fattura).
 * Usa sempre il client dell'utente: RLS decide cosa può leggere e aggiornare.
 */
export async function POST(request: Request) {
  const ctx = await apiGuard();
  if (ctx instanceof Response) return ctx;
  const { supabase, session } = ctx;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Richiesta non valida: manca expense_id");

  const { data: exp, error } = await supabase.from("expenses").select("*").eq("id", parsed.data.expense_id).maybeSingle();
  if (error) return jsonError("Impossibile leggere la spesa", 500);
  if (!exp) return jsonError("Spesa non trovata", 404);
  // Dal cantiere la lettura parte una sola volta, sulle proprie spese appena inviate; rileggere è compito dell'ufficio.
  if (!session.isOffice && (exp.created_by !== session.userId || exp.ocr_status !== "pending")) {
    return jsonError("Lettura automatica già eseguita: la rilegge l'ufficio", 409);
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return Response.json({ skipped: true, reason: "Lettura automatica non configurata" });
  if (!exp.photo_path) return jsonError("La spesa non ha una foto o un file allegato");

  const { data: blob, error: dlErr } = await supabase.storage.from("files").download(exp.photo_path);
  if (dlErr || !blob) return jsonError("Impossibile scaricare il documento", 500);
  const buf = new Uint8Array(await blob.arrayBuffer());
  const mediaType = sniffMediaType(buf, blob.type);

  const markFailed = async (message: string) => {
    await supabase
      .from("expenses")
      .update({ ocr_status: "failed", ocr: { error: message, at: new Date().toISOString() } })
      .eq("id", exp.id);
  };

  if (!OCR_SUPPORTED.includes(mediaType)) {
    await markFailed(`Formato non supportato (${mediaType})`);
    return jsonError("Formato del file non supportato: usa una foto JPG/PNG o un PDF", 422);
  }

  let result;
  try {
    result = await extractDocument({ base64: Buffer.from(buf).toString("base64"), mediaType }, apiKey);
  } catch (e) {
    console.error("OCR non riuscito", e);
    await markFailed("Lettura non riuscita");
    return jsonError("Lettura automatica non riuscita: compila i dati a mano", 502);
  }

  const update: TablesUpdate<"expenses"> = {
    ocr: { ...result, model: OCR_MODEL, at: new Date().toISOString() } as unknown as Json,
    ocr_status: "done",
  };
  const applied: string[] = [];
  if (exp.status === "pending") {
    if (exp.supplier_name == null && result.supplier_name) { update.supplier_name = result.supplier_name; applied.push("supplier_name"); }
    if (exp.doc_number == null && result.doc_number) { update.doc_number = result.doc_number; applied.push("doc_number"); }
    if (exp.doc_date == null && result.doc_date) { update.doc_date = result.doc_date; applied.push("doc_date"); }
    if (exp.amount == null && result.total_amount != null) { update.amount = result.total_amount; applied.push("amount"); }
    if (exp.liters == null && result.liters != null) { update.liters = result.liters; applied.push("liters"); }
    if (exp.supplier_id == null && result.supplier_vat) {
      const vat = result.supplier_vat;
      const { data: sup } = await supabase.from("suppliers").select("id, name").in("vat_number", [vat, `IT${vat}`]).limit(1).maybeSingle();
      if (sup) {
        update.supplier_id = sup.id;
        if (exp.supplier_name == null) update.supplier_name = sup.name;
        applied.push("supplier_id");
      }
    }
    if (exp.vehicle_id == null && result.plate) {
      const plate = result.plate.replace(/[\s-]/g, "").toUpperCase();
      const { data: vehicles } = await supabase.from("vehicles").select("id, plate").not("plate", "is", null);
      const v = vehicles?.find((x) => (x.plate ?? "").replace(/[\s-]/g, "").toUpperCase() === plate);
      if (v) { update.vehicle_id = v.id; applied.push("vehicle_id"); }
    }
  }

  const { data: updated, error: upErr } = await supabase.from("expenses").update(update).eq("id", exp.id).select("id");
  const saved = !upErr && (updated?.length ?? 0) > 0;

  return Response.json({ ok: true, saved, applied: saved ? applied : [], ocr: result });
}
