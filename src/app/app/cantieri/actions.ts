"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOffice, type Session } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/format";
import { NEW_CLIENT, readSiteDraft, type SiteDraft } from "@/components/cantiere/site-draft";
import { PLAN_CATS, sanitizePlan, type PlanPayload } from "@/components/cantiere/plan";
import { errorText, failState, fdBool, fdNum, fdStr, isISODate, okState, type ActionState } from "@/components/cantiere/util";

type Supa = Awaited<ReturnType<typeof createClient>>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SITE_STATUSES = ["planned", "active", "suspended", "closed"];

function refreshSite(siteId: string) {
  revalidatePath(`/app/cantieri/${siteId}`, "layout");
  revalidatePath("/app/cantieri");
  revalidatePath("/app");
}

/* ------------------------------------------------------------------ */
/* Anagrafica cantiere                                                 */
/* ------------------------------------------------------------------ */

type SiteRow = {
  name: string; code: string | null; client_id: string | null; address: string | null;
  start_date: string | null; planned_end_date: string | null; foreman_id: string | null;
  status: string; description: string | null;
};

async function validateSite(supabase: Supa, s: Session, d: SiteDraft, excludeId?: string): Promise<{ row: SiteRow } | { error: string }> {
  const name = d.name.trim();
  if (!name) return { error: "Il nome del cantiere è obbligatorio." };
  if (name.length > 200) return { error: "Il nome del cantiere è troppo lungo." };
  if (d.start_date && !isISODate(d.start_date)) return { error: "Data di inizio non valida." };
  if (d.planned_end_date && !isISODate(d.planned_end_date)) return { error: "Data di fine prevista non valida." };
  if (d.start_date && d.planned_end_date && d.planned_end_date < d.start_date)
    return { error: "La fine prevista non può essere prima della data di inizio." };
  if (!SITE_STATUSES.includes(d.status)) return { error: "Stato del cantiere non valido." };
  if (d.foreman_id && !UUID.test(d.foreman_id)) return { error: "Capocantiere non valido." };

  const code = d.code.trim() || null;
  if (code) {
    let q = supabase.from("sites").select("id").eq("code", code);
    if (excludeId) q = q.neq("id", excludeId);
    const { data: dup } = await q.limit(1);
    if (dup?.length) return { error: `Il codice ${code} è già usato da un altro cantiere.` };
  }

  let clientId: string | null = null;
  if (d.client_id === NEW_CLIENT) {
    const cname = d.new_client_name.trim();
    if (!cname) return { error: "Indica il nome del nuovo cliente." };
    const { data: existing } = await supabase.from("clients").select("id").ilike("name", cname).limit(1);
    if (existing?.length) clientId = existing[0].id;
    else {
      const { data: c, error } = await supabase.from("clients").insert({ company_id: s.company.id, name: cname }).select("id").single();
      if (error || !c) return { error: errorText(error, "Impossibile creare il cliente.") };
      clientId = c.id;
    }
  } else if (d.client_id) {
    if (!UUID.test(d.client_id)) return { error: "Cliente non valido." };
    clientId = d.client_id;
  }

  return {
    row: {
      name, code, client_id: clientId, address: d.address.trim() || null,
      start_date: d.start_date || null, planned_end_date: d.planned_end_date || null,
      foreman_id: d.foreman_id || null, status: d.status, description: d.description.trim() || null,
    },
  };
}

/** Salva importo contratto, fasi e righe di budget per fase. Le righe di budget senza fase restano invariate. */
async function writePlan(supabase: Supa, s: Session, siteId: string, plan: PlanPayload): Promise<string | null> {
  const { error: fe } = await supabase
    .from("site_financials")
    .upsert({ site_id: siteId, company_id: s.company.id, contract_value: plan.contract }, { onConflict: "site_id" });
  if (fe) return errorText(fe, "Impossibile salvare l'importo del contratto.");

  const { data: existing, error: le } = await supabase.from("site_phases").select("id, progress_pct").eq("site_id", siteId);
  if (le) return errorText(le);
  const existingMap = new Map((existing ?? []).map((p) => [p.id, Number(p.progress_pct)]));
  const keep = new Set(plan.phases.map((p) => p.id).filter((id): id is string => !!id && existingMap.has(id)));
  const toDelete = [...existingMap.keys()].filter((id) => !keep.has(id));
  if (toDelete.length) {
    const { error } = await supabase.from("site_phases").delete().in("id", toDelete).eq("site_id", siteId);
    if (error) return errorText(error, "Impossibile eliminare le fasi rimosse.");
  }

  const now = new Date().toISOString();
  const phaseIds: string[] = [];
  for (const [i, p] of plan.phases.entries()) {
    const base = {
      name: p.name, sort: i, planned_start: p.planned_start || null, planned_end: p.planned_end || null,
      progress_pct: p.progress_pct,
    };
    if (p.id && keep.has(p.id)) {
      const changed = existingMap.get(p.id) !== p.progress_pct;
      const { error } = await supabase
        .from("site_phases")
        .update(changed ? { ...base, progress_updated_at: now } : base)
        .eq("id", p.id).eq("site_id", siteId);
      if (error) return errorText(error, `Impossibile aggiornare la fase "${p.name}".`);
      phaseIds.push(p.id);
    } else {
      const { data, error } = await supabase
        .from("site_phases")
        .insert({ ...base, company_id: s.company.id, site_id: siteId, progress_updated_at: p.progress_pct > 0 ? now : null })
        .select("id").single();
      if (error || !data) return errorText(error, `Impossibile creare la fase "${p.name}".`);
      phaseIds.push(data.id);
    }
  }

  if (phaseIds.length) {
    const { error } = await supabase.from("site_budget_lines").delete().eq("site_id", siteId).in("phase_id", phaseIds);
    if (error) return errorText(error, "Impossibile aggiornare il budget.");
  }
  const lines = plan.phases.flatMap((p, i) =>
    PLAN_CATS.filter((c) => p.lines[c] > 0).map((c) => ({
      company_id: s.company.id, site_id: siteId, phase_id: phaseIds[i], category: c, amount: p.lines[c],
    })),
  );
  if (lines.length) {
    const { error } = await supabase.from("site_budget_lines").insert(lines);
    if (error) return errorText(error, "Impossibile salvare le righe di budget.");
  }
  return null;
}

/** Wizard "Nuovo cantiere": crea cantiere, contratto, fasi e budget. */
export async function createSiteAction(input: { site: SiteDraft; plan: unknown }): Promise<ActionState> {
  const s = await requireOffice();
  const supabase = await createClient();
  const v = await validateSite(supabase, s, input.site);
  if ("error" in v) return failState(v.error);
  const p = sanitizePlan(input.plan);
  if (!p.ok) return failState(p.error);

  const row = { ...v.row, actual_end_date: v.row.status === "closed" ? todayISO() : null };
  const { data: site, error } = await supabase.from("sites").insert({ ...row, company_id: s.company.id }).select("id").single();
  if (error || !site) return failState(errorText(error, "Impossibile creare il cantiere."));

  const err = await writePlan(supabase, s, site.id, p.plan);
  if (err) {
    await supabase.from("sites").delete().eq("id", site.id);
    return failState(`${err} Il cantiere non è stato creato.`);
  }
  revalidatePath("/app/cantieri");
  revalidatePath("/app");
  return { ok: true, message: "Cantiere creato.", redirectTo: `/app/cantieri/${site.id}` };
}

/** Editor fasi e budget della scheda cantiere. */
export async function savePlanAction(siteId: string, plan: unknown): Promise<ActionState> {
  const s = await requireOffice();
  if (!UUID.test(siteId)) return failState("Cantiere non valido.");
  const p = sanitizePlan(plan);
  if (!p.ok) return failState(p.error);
  const supabase = await createClient();
  const err = await writePlan(supabase, s, siteId, p.plan);
  if (err) return failState(err);
  refreshSite(siteId);
  return okState("Fasi e budget salvati.");
}

export async function updateSiteAction(siteId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireOffice();
  const supabase = await createClient();
  const draft = readSiteDraft(fd);
  const v = await validateSite(supabase, s, draft, siteId);
  if ("error" in v) return failState(v.error);
  const { data: cur } = await supabase.from("sites").select("status, actual_end_date").eq("id", siteId).maybeSingle();
  if (!cur) return failState("Cantiere non trovato.");
  const actual_end_date =
    v.row.status === "closed" ? cur.actual_end_date ?? todayISO() : null;
  const { error } = await supabase.from("sites").update({ ...v.row, actual_end_date }).eq("id", siteId);
  if (error) return failState(errorText(error, "Impossibile salvare le modifiche."));
  refreshSite(siteId);
  return okState("Dati del cantiere aggiornati.");
}

export async function setSiteStatusAction(siteId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireOffice();
  const status = fdStr(fd, "status");
  if (!status || !SITE_STATUSES.includes(status)) return failState("Stato non valido.");
  const supabase = await createClient();
  const patch =
    status === "closed"
      ? { status, actual_end_date: fdStr(fd, "actual_end_date") ?? todayISO() }
      : { status, actual_end_date: null };
  if (patch.actual_end_date && !isISODate(patch.actual_end_date)) return failState("Data di fine lavori non valida.");
  const { error } = await supabase.from("sites").update(patch).eq("id", siteId);
  if (error) return failState(errorText(error));
  refreshSite(siteId);
  return okState(status === "closed" ? "Cantiere chiuso." : "Stato aggiornato.");
}

export async function deleteSiteAction(siteId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireOffice();
  const supabase = await createClient();
  const { data: site } = await supabase.from("sites").select("name").eq("id", siteId).maybeSingle();
  if (!site) return failState("Cantiere non trovato.");
  if ((fdStr(fd, "confirm") ?? "").toLowerCase() !== site.name.trim().toLowerCase())
    return failState("Per confermare scrivi esattamente il nome del cantiere.");
  const { error } = await supabase.from("sites").delete().eq("id", siteId);
  if (error) return failState(errorText(error, "Impossibile eliminare il cantiere."));
  revalidatePath("/app/cantieri");
  revalidatePath("/app");
  redirect("/app/cantieri");
}

/* ------------------------------------------------------------------ */
/* Varianti                                                            */
/* ------------------------------------------------------------------ */
const VAR_STATUSES = ["proposed", "approved", "invoiced", "rejected"];

export async function createVariationAction(siteId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireOffice();
  const title = fdStr(fd, "title");
  if (!title) return failState("Indica il titolo della variante.");
  const amount = fdNum(fd, "amount") ?? 0;
  if (amount < 0) return failState("L'importo non può essere negativo.");
  const status = fdStr(fd, "status") ?? "proposed";
  if (!VAR_STATUSES.includes(status)) return failState("Stato non valido.");
  const supabase = await createClient();
  const { error } = await supabase.from("variations").insert({
    company_id: s.company.id, site_id: siteId, title: title.slice(0, 200), description: fdStr(fd, "description"),
    amount, status, requested_by: fdStr(fd, "requested_by"),
  });
  if (error) return failState(errorText(error, "Impossibile salvare la variante."));
  refreshSite(siteId);
  return okState("Variante registrata.");
}

export async function updateVariationAction(siteId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireOffice();
  const id = fdStr(fd, "id");
  if (!id || !UUID.test(id)) return failState("Variante non valida.");
  const patch: { status?: string; amount?: number } = {};
  const status = fdStr(fd, "status");
  if (status) {
    if (!VAR_STATUSES.includes(status)) return failState("Stato non valido.");
    patch.status = status;
  }
  if (fd.has("amount")) {
    const amount = fdNum(fd, "amount");
    if (amount == null || amount < 0) return failState("Importo non valido.");
    patch.amount = amount;
  }
  const supabase = await createClient();
  const { error } = await supabase.from("variations").update(patch).eq("id", id).eq("site_id", siteId);
  if (error) return failState(errorText(error));
  refreshSite(siteId);
  return okState("Variante aggiornata.");
}

/* ------------------------------------------------------------------ */
/* Giornale dei lavori                                                 */
/* ------------------------------------------------------------------ */
const EVENT_KINDS = ["note", "issue", "delivery", "weather", "milestone", "inspection", "progress"];

export async function createEventAction(siteId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireOffice();
  const title = fdStr(fd, "title");
  if (!title) return failState("Scrivi un titolo per la nota.");
  const kind = fdStr(fd, "kind") ?? "note";
  if (!EVENT_KINDS.includes(kind)) return failState("Tipo non valido.");
  const date = fdStr(fd, "event_date") ?? todayISO();
  if (!isISODate(date)) return failState("Data non valida.");
  const supabase = await createClient();
  const { error } = await supabase.from("site_events").insert({
    company_id: s.company.id, site_id: siteId, kind, title: title.slice(0, 200), body: fdStr(fd, "body"), event_date: date,
  });
  if (error) return failState(errorText(error, "Impossibile salvare la nota."));
  refreshSite(siteId);
  return okState("Nota aggiunta al giornale.");
}

export async function toggleEventResolvedAction(siteId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireOffice();
  const id = fdStr(fd, "id");
  if (!id || !UUID.test(id)) return failState("Evento non valido.");
  const supabase = await createClient();
  const { error } = await supabase.from("site_events").update({ resolved: fdBool(fd, "resolved") }).eq("id", id).eq("site_id", siteId);
  if (error) return failState(errorText(error));
  refreshSite(siteId);
  return okState();
}

/* ------------------------------------------------------------------ */
/* Consegne                                                            */
/* ------------------------------------------------------------------ */
export async function createDeliveryAction(siteId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireOffice();
  const description = fdStr(fd, "description");
  if (!description) return failState("Descrivi il materiale ordinato.");
  const expected = fdStr(fd, "expected_date");
  if (expected && !isISODate(expected)) return failState("Data prevista non valida.");
  const supplier = fdStr(fd, "supplier_id");
  if (supplier && !UUID.test(supplier)) return failState("Fornitore non valido.");
  const supabase = await createClient();
  const { error } = await supabase.from("deliveries").insert({
    company_id: s.company.id, site_id: siteId, description: description.slice(0, 300), expected_date: expected, supplier_id: supplier,
  });
  if (error) return failState(errorText(error, "Impossibile salvare l'ordine."));
  refreshSite(siteId);
  return okState("Ordine registrato.");
}

export async function setDeliveryStatusAction(siteId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireOffice();
  const id = fdStr(fd, "id");
  const status = fdStr(fd, "status");
  if (!id || !UUID.test(id) || !status || !["ordered", "delivered", "late", "cancelled"].includes(status)) return failState("Dati non validi.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("deliveries")
    .update({ status, delivered_date: status === "delivered" ? todayISO() : null })
    .eq("id", id).eq("site_id", siteId);
  if (error) return failState(errorText(error));
  refreshSite(siteId);
  return okState();
}

/* ------------------------------------------------------------------ */
/* Conferimenti                                                        */
/* ------------------------------------------------------------------ */
export async function createWasteAction(siteId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireOffice();
  const date = fdStr(fd, "transfer_date");
  if (!date || !isISODate(date)) return failState("Indica la data del conferimento.");
  const qty = fdNum(fd, "quantity_t");
  const trips = fdNum(fd, "trips");
  const cost = fdNum(fd, "cost");
  if ((qty != null && qty < 0) || (trips != null && trips < 0) || (cost != null && cost < 0)) return failState("I valori non possono essere negativi.");
  const cer = fdStr(fd, "cer_code");
  if (cer && !/^[\d\s.*]{6,12}$/.test(cer)) return failState("Codice CER non valido (es. 17 05 04).");
  const supabase = await createClient();
  const { error } = await supabase.from("waste_transfers").insert({
    company_id: s.company.id, site_id: siteId, transfer_date: date, cer_code: cer, description: fdStr(fd, "description"),
    quantity_t: qty, trips: trips != null ? Math.round(trips) : null, destination: fdStr(fd, "destination"),
    fir_number: fdStr(fd, "fir_number"), cost,
  });
  if (error) return failState(errorText(error, "Impossibile salvare il conferimento."));
  refreshSite(siteId);
  return okState("Conferimento registrato.");
}

export async function deleteWasteAction(siteId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireOffice();
  const id = fdStr(fd, "id");
  if (!id || !UUID.test(id)) return failState("Conferimento non valido.");
  const supabase = await createClient();
  const { error } = await supabase.from("waste_transfers").delete().eq("id", id).eq("site_id", siteId);
  if (error) return failState(errorText(error));
  refreshSite(siteId);
  return okState();
}

/* ------------------------------------------------------------------ */
/* Foto                                                                */
/* ------------------------------------------------------------------ */
export async function setPhotoInReportAction(siteId: string, photoId: string, include: boolean): Promise<ActionState> {
  await requireOffice();
  if (!UUID.test(photoId)) return failState("Foto non valida.");
  const supabase = await createClient();
  const { error } = await supabase.from("photos").update({ include_in_report: include }).eq("id", photoId).eq("site_id", siteId);
  if (error) return failState(errorText(error));
  revalidatePath(`/app/cantieri/${siteId}/foto`);
  revalidatePath(`/app/cantieri/${siteId}`);
  return okState();
}
