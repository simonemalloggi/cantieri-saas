"use client";
import { listOutbox, notifyOutbox, removeItem, saveItem } from "./outbox";
import type { Supa } from "./ref";
import type { EventPayload, ExpensePayload, OutboxItem, PhotosPayload, ProgressPayload, ShiftPayload } from "./types";

/**
 * Sincronizzazione della coda verso Supabase.
 *
 * Regole:
 * - ogni riga ha un client_uuid: un doppio invio produce 23505 → l'elemento è già arrivato;
 * - errori di rete / server (0, 5xx, 401, 408, 429) → si riprova più tardi;
 * - errori di validazione (trigger, vincoli, permessi, 4xx) → l'elemento passa in "errore"
 *   con un messaggio leggibile e non viene più ritentato in automatico;
 * - ogni passaggio completato è salvato in `done`, così un invio interrotto riprende da dove era.
 */

/** Problema temporaneo (rete, server): si riprova. */
class RetryLater extends Error {}
/** Rifiuto definitivo: serve l'intervento dell'utente o dell'ufficio. */
class Rejected extends Error {}

type DbResult = { error: { code?: string; message: string } | null; status: number };

function isTransientStatus(status: number | undefined) {
  return !status || status >= 500 || status === 401 || status === 408 || status === 429;
}

function friendly(err: { code?: string; message: string }): string {
  const code = err.code ?? "";
  if (code === "P0001") return err.message; // messaggi dei trigger, già in italiano
  if (code === "42501") return "Non hai i permessi per questa operazione.";
  if (code === "23514") return "Dati non validi: controlla orari e quantità.";
  if (code === "23503") return "Un elemento scelto (cantiere, fase, mezzo o materiale) non esiste più.";
  if (code === "22P02" || code.startsWith("22")) return "Dati non validi.";
  return `Invio rifiutato: ${err.message}`;
}

/** Interpreta l'esito di una chiamata PostgREST. Ritorna "dup" se già inviato. */
function check(r: DbResult): "ok" | "dup" {
  if (!r.error) return "ok";
  if (r.error.code === "23505") return "dup";
  if (r.error.code === "PGRST301" || isTransientStatus(r.status)) throw new RetryLater("Rete assente o lenta");
  throw new Rejected(friendly(r.error));
}

/** Inserimento idempotente di più righe: se il blocco è già (in parte) arrivato, prova riga per riga. */
async function insertIdempotent<R>(rows: R[], insert: (batch: R[]) => PromiseLike<DbResult>): Promise<void> {
  if (!rows.length) return;
  const res = check(await insert(rows));
  if (res === "ok" || rows.length === 1) return;
  for (const row of rows) check(await insert([row]));
}

/** Carica una foto nello storage. Il nome file è il client_uuid: un secondo caricamento risulta "già esistente". */
async function uploadPhoto(supabase: Supa, path: string, blob: Blob): Promise<void> {
  const { error } = await supabase.storage.from("files").upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (!error) return;
  const e = error as unknown as { status?: number; statusCode?: string | number; message: string };
  const status = typeof e.status === "number" ? e.status : Number(e.statusCode) || undefined;
  if (status === 409 || /already exists|duplicate/i.test(e.message)) return;
  if (isTransientStatus(status)) throw new RetryLater("Rete assente o lenta");
  if (status === 413) throw new Rejected("Foto troppo grande.");
  throw new Rejected(`Foto non caricata: ${e.message}`);
}

/** Esegue un passaggio una sola volta, salvando il progresso. */
async function step(item: OutboxItem, key: string, fn: () => Promise<void>) {
  if (item.done.includes(key)) return;
  await fn();
  item.done = [...item.done, key];
  await saveItem(item);
}

// ---------------------------------------------------------------------------

async function sendShift(supabase: Supa, item: OutboxItem, p: ShiftPayload) {
  const c = item.companyId;
  await step(item, "timesheets", () =>
    insertIdempotent(
      p.timesheets.map((t) => ({
        company_id: c,
        client_uuid: t.clientUuid,
        site_id: p.siteId,
        phase_id: p.phaseId,
        employee_id: t.employeeId,
        work_date: p.workDate,
        start_time: p.startTime,
        end_time: p.endTime,
        break_minutes: p.breakMinutes,
        notes: p.notes,
      })),
      (b) => supabase.from("timesheets").insert(b),
    ),
  );
  await step(item, "equipment", () =>
    insertIdempotent(
      p.equipment.map((e) => ({
        company_id: c,
        client_uuid: e.clientUuid,
        site_id: p.siteId,
        phase_id: p.phaseId,
        vehicle_id: e.vehicleId,
        employee_id: p.operatorEmployeeId,
        work_date: p.workDate,
        hours: e.hours,
      })),
      (b) => supabase.from("equipment_usage").insert(b),
    ),
  );
  await step(item, "materials", () =>
    insertIdempotent(
      p.materials.map((m) => ({
        company_id: c,
        client_uuid: m.clientUuid,
        site_id: p.siteId,
        phase_id: p.phaseId,
        material_id: m.materialId,
        quantity: m.quantity,
        unit: m.unit,
        work_date: p.workDate,
      })),
      (b) => supabase.from("material_usage").insert(b),
    ),
  );
}

const EXPENSE_CATEGORY = { ddt: "materials", fuel: "fuel", receipt: "other" } as const;

async function sendExpense(supabase: Supa, item: OutboxItem, p: ExpensePayload) {
  const path = `${item.companyId}/expenses/${p.clientUuid}.jpg`;
  await step(item, "upload", () => uploadPhoto(supabase, path, p.photo));
  let expenseId: string | null = null;
  await step(item, "row", async () => {
    const r = await supabase
      .from("expenses")
      .insert({
        company_id: item.companyId,
        client_uuid: p.clientUuid,
        kind: p.kind,
        category: EXPENSE_CATEGORY[p.kind],
        site_id: p.siteId,
        vehicle_id: p.vehicleId,
        amount: p.amount,
        description: p.description,
        doc_date: p.docDate,
        photo_path: path,
        ocr_status: "pending",
        status: "pending",
      })
      .select("id")
      .maybeSingle();
    if (check(r) === "ok") expenseId = r.data?.id ?? null;
    else {
      const ex = await supabase.from("expenses").select("id").eq("client_uuid", p.clientUuid).maybeSingle();
      expenseId = ex.data?.id ?? null;
    }
  });
  // Lettura automatica del documento: chiamata "spara e dimentica", gli errori si ignorano.
  if (expenseId) {
    void fetch("/api/ocr", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ expense_id: expenseId }),
      keepalive: true,
    }).catch(() => {});
  }
}

async function sendPhotos(supabase: Supa, item: OutboxItem, p: PhotosPayload) {
  for (const ph of p.items) {
    const path = `${item.companyId}/photos/${ph.clientUuid}.jpg`;
    await step(item, `up:${ph.clientUuid}`, () => uploadPhoto(supabase, path, ph.blob));
    await step(item, `row:${ph.clientUuid}`, async () => {
      check(
        await supabase.from("photos").insert({
          company_id: item.companyId,
          client_uuid: ph.clientUuid,
          site_id: p.siteId,
          phase_id: p.phaseId,
          path,
          caption: p.caption,
          taken_at: ph.takenAt,
        }),
      );
    });
  }
}

async function sendEvent(supabase: Supa, item: OutboxItem, p: EventPayload) {
  if (p.photo) {
    const ph = p.photo;
    const path = `${item.companyId}/photos/${ph.clientUuid}.jpg`;
    await step(item, "photo-up", () => uploadPhoto(supabase, path, ph.blob));
    await step(item, "photo-row", async () => {
      check(
        await supabase.from("photos").insert({
          company_id: item.companyId,
          client_uuid: ph.clientUuid,
          site_id: p.siteId,
          path,
          caption: p.title,
          include_in_report: false,
        }),
      );
    });
  }
  await step(item, "event", async () => {
    check(
      await supabase.from("site_events").insert({
        company_id: item.companyId,
        client_uuid: p.clientUuid,
        site_id: p.siteId,
        kind: p.kind,
        title: p.title,
        body: p.body,
        event_date: p.eventDate,
      }),
    );
  });
  if (p.variation) {
    const v = p.variation;
    await step(item, "variation", async () => {
      check(
        await supabase.from("variations").insert({
          company_id: item.companyId,
          client_uuid: v.clientUuid,
          site_id: p.siteId,
          title: p.title,
          description: p.body,
          amount: 0,
          status: "proposed",
          requested_by: "Committente",
        }),
      );
    });
  }
}

async function sendProgress(supabase: Supa, item: OutboxItem, p: ProgressPayload) {
  for (const ph of p.phases) {
    await step(item, `phase:${ph.phaseId}`, async () => {
      const r = await supabase
        .from("site_phases")
        .update({ progress_pct: ph.pct, progress_updated_at: new Date().toISOString() })
        .eq("id", ph.phaseId)
        .select("id");
      check(r);
      if (!r.data?.length) throw new Rejected("Non hai i permessi per aggiornare l'avanzamento.");
    });
  }
}

async function sendItem(supabase: Supa, item: OutboxItem) {
  switch (item.type) {
    case "shift":
      return sendShift(supabase, item, item.payload);
    case "expense":
      return sendExpense(supabase, item, item.payload);
    case "photos":
      return sendPhotos(supabase, item, item.payload);
    case "event":
      return sendEvent(supabase, item, item.payload);
    case "progress":
      return sendProgress(supabase, item, item.payload);
  }
}

// ---------------------------------------------------------------------------

export type SyncResult = { sent: number; failed: number; remaining: number; needsLogin?: boolean; offline?: boolean };

let running: Promise<SyncResult> | null = null;

/**
 * Invia tutto ciò che è in coda per l'utente.
 * Se un giro è già in corso, si attende la sua fine e se ne avvia (o condivide) un altro,
 * così anche gli elementi appena accodati vengono inclusi.
 */
export function syncOutbox(supabase: Supa, userId: string): Promise<SyncResult> {
  if (running) {
    const next = () => syncOutbox(supabase, userId);
    return running.then(next, next);
  }
  const run = doSync(supabase, userId).finally(() => {
    running = null;
  });
  running = run;
  return run;
}

async function doSync(supabase: Supa, userId: string): Promise<SyncResult> {
  const items = (await listOutbox(userId)).filter((i) => i.status === "queued");
  const result: SyncResult = { sent: 0, failed: 0, remaining: items.length };
  if (!items.length) return result;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return { ...result, offline: true };

  // Serve una sessione valida: se è scaduta e non si rinnova, bisogna rientrare.
  const { data } = await supabase.auth.getSession();
  if (!data.session || data.session.user.id !== userId) return { ...result, needsLogin: true };

  for (const item of items) {
    try {
      await sendItem(supabase, item);
      await removeItem(item.id);
      result.sent++;
      result.remaining--;
    } catch (e) {
      if (e instanceof Rejected) {
        await saveItem({ ...item, status: "error", error: e.message, attempts: item.attempts + 1 });
        result.failed++;
        result.remaining--;
        notifyOutbox();
        continue;
      }
      // Rete o server: ci fermiamo e riproviamo al prossimo giro.
      const msg = e instanceof RetryLater ? e.message : "Invio interrotto, riprovo a breve";
      await saveItem({ ...item, error: msg, attempts: item.attempts + 1 });
      notifyOutbox();
      return { ...result, offline: true };
    }
  }
  notifyOutbox();
  return result;
}
