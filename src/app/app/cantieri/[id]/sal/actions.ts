"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { buildSalSnapshot } from "@/lib/pdf/sal-snapshot";
import type { Json } from "@/lib/supabase/database.types";

const schema = z.object({
  site_id: z.guid(),
  kind: z.enum(["sal", "final"]),
  number: z.number().int().min(1).max(999),
  period_from: z.iso.date().nullable(),
  period_to: z.iso.date().nullable(),
  notes: z.string().max(4000).nullable(),
  photo_ids: z.array(z.guid()).max(12),
});

export type CreateSalInput = z.infer<typeof schema>;

export async function createSal(input: CreateSalInput): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const session = await getSession();
  if (!session?.isOffice) return { ok: false, error: "Operazione riservata all'ufficio" };
  const p = schema.safeParse(input);
  if (!p.success) return { ok: false, error: "Dati non validi: controlla numero, date e foto (massimo 12)" };
  const d = p.data;
  if (d.period_from && d.period_to && d.period_from > d.period_to) return { ok: false, error: "Il periodo non è valido: la data iniziale è dopo quella finale" };

  const supabase = await createClient();
  let snapshot;
  try {
    snapshot = await buildSalSnapshot(supabase, session.company, d.site_id, d.kind, d.photo_ids);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Impossibile calcolare il SAL" };
  }

  const { data, error } = await supabase
    .from("sal_reports")
    .insert({
      company_id: session.company.id,
      site_id: d.site_id,
      kind: d.kind,
      number: d.number,
      period_from: d.period_from,
      period_to: d.period_to,
      notes: d.notes?.trim() || null,
      progress_pct: snapshot.kpi.progress_pct,
      amount: snapshot.amount,
      snapshot: snapshot as unknown as Json,
    })
    .select("id")
    .single();
  if (error || !data) {
    if (error?.code === "23505") return { ok: false, error: `Esiste già un ${d.kind === "final" ? "documento finale" : "SAL"} con il numero ${d.number}` };
    return { ok: false, error: "Salvataggio non riuscito" };
  }
  revalidatePath(`/app/cantieri/${d.site_id}/sal`);
  return { ok: true, id: data.id };
}

export async function deleteSal(id: string, siteId: string): Promise<{ ok: boolean; error?: string }> {
  const session = await getSession();
  if (!session?.isOffice) return { ok: false, error: "Operazione riservata all'ufficio" };
  const supabase = await createClient();
  // si può eliminare solo l'ultimo SAL emesso, per non creare buchi nella numerazione
  const { data: sal } = await supabase.from("sal_reports").select("id, kind, number").eq("id", id).maybeSingle();
  if (!sal) return { ok: false, error: "SAL non trovato" };
  const { data: last } = await supabase.from("sal_reports").select("id").eq("site_id", siteId).eq("kind", sal.kind).order("number", { ascending: false }).limit(1);
  if (last?.[0]?.id !== id) return { ok: false, error: "Puoi eliminare solo l'ultimo documento emesso" };
  const { error } = await supabase.from("sal_reports").delete().eq("id", id);
  if (error) return { ok: false, error: "Eliminazione non riuscita" };
  revalidatePath(`/app/cantieri/${siteId}/sal`);
  return { ok: true };
}
