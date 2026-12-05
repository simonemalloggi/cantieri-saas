"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FatturaPAError, parseFatturaPA, type Fattura } from "@/lib/fatturapa/parse";
import {
  categoryFromSupplier, matchDdts, mostCommon, normalizeVat, supplierCategoryFromCost, type DdtCandidate,
} from "@/lib/fatturapa/match";
import { COST_CATEGORIES } from "@/lib/labels";
import { DOCUMENT_CATEGORIES } from "@/components/documenti/labels";
import type { Json } from "@/lib/supabase/database.types";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

async function officeCtx() {
  const session = await getSession();
  if (!session || !session.isOffice) return null;
  return { session, supabase: await createClient() };
}
type Ctx = NonNullable<Awaited<ReturnType<typeof officeCtx>>>;

function ownPath(ctx: Ctx, path: string, area: string) {
  const parts = path.split("/");
  return parts.length === 3 && parts[0] === ctx.session.company.id && parts[1] === area && !path.includes("..");
}

async function loadInvoices(ctx: Ctx, path: string): Promise<Fattura[]> {
  const { data, error } = await ctx.supabase.storage.from("files").download(path);
  if (error || !data) throw new FatturaPAError("File non trovato nell'archivio: ricaricalo");
  return parseFatturaPA(await data.text());
}

async function findSupplier(ctx: Ctx, f: Fattura) {
  const vat = normalizeVat(f.supplier.vat);
  if (vat) {
    const { data } = await ctx.supabase.from("suppliers").select("id, name, category, vat_number").in("vat_number", [vat, `IT${vat}`]).limit(1);
    if (data?.[0]) return data[0];
  }
  const { data } = await ctx.supabase.from("suppliers").select("id, name, category, vat_number").ilike("name", f.supplier.name).limit(1);
  return data?.[0] ?? null;
}

async function ddtCandidates(ctx: Ctx, f: Fattura, supplierId: string | null): Promise<DdtCandidate[]> {
  if (f.ddt.length === 0) return [];
  let q = ctx.supabase
    .from("expenses")
    .select("id, doc_number, doc_date, site_id, supplier_id, supplier_name, category, amount, status")
    .eq("kind", "ddt")
    .is("linked_invoice_id", null)
    .neq("status", "rejected");
  q = supplierId ? q.or(`supplier_id.eq.${supplierId},supplier_name.ilike.${pgLike(f.supplier.name)}`) : q.ilike("supplier_name", f.supplier.name);
  const { data } = await q.limit(500);
  return matchDdts(f, data ?? [], supplierId);
}

/** Valore sicuro per un filtro .or() di PostgREST. */
function pgLike(s: string) {
  return `"${s.replace(/["\\]/g, "")}"`;
}

async function findDuplicate(ctx: Ctx, f: Fattura, supplierId: string | null) {
  let q = ctx.supabase.from("expenses").select("id").eq("kind", "invoice").eq("doc_number", f.number);
  q = supplierId ? q.or(`supplier_id.eq.${supplierId},supplier_name.ilike.${pgLike(f.supplier.name)}`) : q.ilike("supplier_name", f.supplier.name);
  const { data } = await q.limit(1);
  return data?.[0]?.id ?? null;
}

export type InvoicePreview = {
  index: number;
  invoice: Fattura;
  supplier: { id: string; name: string; category: string | null } | null;
  duplicateId: string | null;
  ddts: DdtCandidate[];
  suggestedSiteId: string | null;
  suggestedCategory: string;
};

/** Analizza un XML già caricato nello storage e prepara l'anteprima con i suggerimenti. */
export async function previewInvoiceFile(path: string): Promise<Result<InvoicePreview[]>> {
  const ctx = await officeCtx();
  if (!ctx) return { ok: false, error: "Operazione riservata all'ufficio" };
  if (!ownPath(ctx, path, "invoices")) return { ok: false, error: "Percorso file non valido" };
  try {
    const invoices = await loadInvoices(ctx, path);
    const out: InvoicePreview[] = [];
    for (const [index, invoice] of invoices.entries()) {
      const supplier = await findSupplier(ctx, invoice);
      const [ddts, duplicateId] = await Promise.all([
        ddtCandidates(ctx, invoice, supplier?.id ?? null),
        findDuplicate(ctx, invoice, supplier?.id ?? null),
      ]);
      out.push({
        index,
        invoice,
        supplier: supplier ? { id: supplier.id, name: supplier.name, category: supplier.category } : null,
        duplicateId,
        ddts,
        suggestedSiteId: mostCommon(ddts.map((d) => d.site_id)),
        suggestedCategory: categoryFromSupplier(supplier?.category) ?? mostCommon(ddts.map((d) => d.category)) ?? "materials",
      });
    }
    return { ok: true, data: out };
  } catch (e) {
    return { ok: false, error: e instanceof FatturaPAError ? e.message : "Impossibile leggere la fattura" };
  }
}

const importSchema = z.object({
  path: z.string().min(1),
  index: z.number().int().min(0),
  site_id: z.guid(),
  phase_id: z.guid().nullable(),
  category: z.enum(COST_CATEGORIES),
});

/** Registra la fattura come costo approvato e collega i DDT corrispondenti. */
export async function importInvoice(input: z.infer<typeof importSchema>): Promise<Result<{ expenseId: string; linked: number; supplierCreated: boolean }>> {
  const ctx = await officeCtx();
  if (!ctx) return { ok: false, error: "Operazione riservata all'ufficio" };
  const p = importSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Scegli cantiere e categoria" };
  const { path, index, site_id, phase_id, category } = p.data;
  if (!ownPath(ctx, path, "invoices")) return { ok: false, error: "Percorso file non valido" };

  let invoice: Fattura | undefined;
  try {
    invoice = (await loadInvoices(ctx, path))[index];
  } catch (e) {
    return { ok: false, error: e instanceof FatturaPAError ? e.message : "Impossibile leggere la fattura" };
  }
  if (!invoice) return { ok: false, error: "Fattura non trovata nel file" };

  let supplier = await findSupplier(ctx, invoice);
  if (await findDuplicate(ctx, invoice, supplier?.id ?? null)) {
    return { ok: false, error: `La fattura n. ${invoice.number} di ${invoice.supplier.name} è già stata registrata` };
  }

  let supplierCreated = false;
  if (!supplier) {
    const { data, error } = await ctx.supabase
      .from("suppliers")
      .insert({
        company_id: ctx.session.company.id,
        name: invoice.supplier.name,
        vat_number: invoice.supplier.vat ? normalizeVat(invoice.supplier.vat) : null,
        category: supplierCategoryFromCost(category),
      })
      .select("id, name, category, vat_number")
      .single();
    if (error || !data) return { ok: false, error: "Impossibile creare il fornitore" };
    supplier = data;
    supplierCreated = true;
  }

  const description =
    invoice.causale ?? (invoice.lines.slice(0, 3).map((l) => l.description).filter(Boolean).join("; ").slice(0, 300) || null);
  const { data: exp, error } = await ctx.supabase
    .from("expenses")
    .insert({
      company_id: ctx.session.company.id,
      site_id,
      phase_id,
      kind: "invoice",
      category,
      supplier_id: supplier.id,
      supplier_name: invoice.supplier.name,
      doc_number: invoice.number,
      doc_date: invoice.date,
      amount: invoice.taxable,
      description,
      photo_path: path,
      status: "approved",
      ocr_status: "done",
      ocr: { source: "fatturapa", ...invoice } as unknown as Json,
    })
    .select("id")
    .single();
  if (error?.code === "23505") return { ok: false, error: `La fattura n. ${invoice.number} di ${invoice.supplier.name} è già stata registrata` };
  if (error || !exp) return { ok: false, error: "Registrazione non riuscita. Riprova." };

  const ddts = await ddtCandidates(ctx, invoice, supplier.id);
  let linked = 0;
  if (ddts.length > 0) {
    const { data: upd } = await ctx.supabase
      .from("expenses")
      .update({ linked_invoice_id: exp.id })
      .in("id", ddts.map((d) => d.id))
      .select("id");
    linked = upd?.length ?? 0;
  }

  revalidatePath("/app/documenti");
  return { ok: true, data: { expenseId: exp.id, linked, supplierCreated } };
}

/** Elimina un XML caricato ma non registrato. */
export async function discardInvoiceFile(path: string): Promise<Result<null>> {
  const ctx = await officeCtx();
  if (!ctx) return { ok: false, error: "Operazione riservata all'ufficio" };
  if (!ownPath(ctx, path, "invoices")) return { ok: false, error: "Percorso file non valido" };
  const { count } = await ctx.supabase.from("expenses").select("id", { count: "exact", head: true }).eq("photo_path", path);
  if ((count ?? 0) === 0) await ctx.supabase.storage.from("files").remove([path]);
  return { ok: true, data: null };
}

// ---------------- Archivio documenti ----------------

const docSchema = z.object({
  name: z.string().trim().min(1).max(200),
  category: z.enum(DOCUMENT_CATEGORIES),
  site_id: z.guid().nullable(),
  path: z.string().min(1),
});

export async function createDocument(input: z.infer<typeof docSchema>): Promise<Result<null>> {
  const ctx = await officeCtx();
  if (!ctx) return { ok: false, error: "Operazione riservata all'ufficio" };
  const p = docSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Dati del documento non validi" };
  if (!ownPath(ctx, p.data.path, "documents")) return { ok: false, error: "Percorso file non valido" };
  const { error } = await ctx.supabase.from("documents").insert({ company_id: ctx.session.company.id, ...p.data });
  if (error) {
    await ctx.supabase.storage.from("files").remove([p.data.path]);
    return { ok: false, error: "Salvataggio non riuscito" };
  }
  revalidatePath("/app/documenti");
  return { ok: true, data: null };
}

export async function deleteDocument(id: string): Promise<Result<null>> {
  const ctx = await officeCtx();
  if (!ctx) return { ok: false, error: "Operazione riservata all'ufficio" };
  const { data: doc } = await ctx.supabase.from("documents").select("id, path").eq("id", id).maybeSingle();
  if (!doc) return { ok: false, error: "Documento non trovato" };
  const { error } = await ctx.supabase.from("documents").delete().eq("id", id);
  if (error) return { ok: false, error: "Eliminazione non riuscita" };
  await ctx.supabase.storage.from("files").remove([doc.path]);
  revalidatePath("/app/documenti");
  return { ok: true, data: null };
}

/** Link temporaneo (1 ora) per scaricare un documento dell'archivio. */
export async function documentDownloadUrl(id: string): Promise<Result<string>> {
  const ctx = await officeCtx();
  if (!ctx) return { ok: false, error: "Operazione riservata all'ufficio" };
  const { data: doc } = await ctx.supabase.from("documents").select("name, path").eq("id", id).maybeSingle();
  if (!doc) return { ok: false, error: "Documento non trovato" };
  const ext = doc.path.split(".").pop();
  const fileName = doc.name.toLowerCase().endsWith(`.${ext}`) ? doc.name : `${doc.name}.${ext}`;
  const { data, error } = await ctx.supabase.storage.from("files").createSignedUrl(doc.path, 3600, { download: fileName });
  if (error || !data) return { ok: false, error: "Link non disponibile" };
  return { ok: true, data: data.signedUrl };
}
