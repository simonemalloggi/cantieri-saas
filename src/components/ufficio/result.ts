/** Esito di una Server Action dell'area ufficio. */
export type ActionResult = { ok: boolean; error?: string; message?: string; data?: Record<string, unknown> } | null;

export const ok = (message?: string, data?: Record<string, unknown>): ActionResult => ({ ok: true, message, data });
export const fail = (error: string): ActionResult => ({ ok: false, error });

type PgError = { message?: string; code?: string; details?: string } | null | undefined;

/** Traduce gli errori di Postgres/Supabase in messaggi comprensibili. */
export function errMsg(e: PgError, fallback = "Operazione non riuscita. Riprova."): string {
  if (!e) return fallback;
  const m = e.message ?? "";
  if (e.code === "42501" || /row-level security|permission denied/i.test(m)) return "Non hai i permessi per questa operazione.";
  if (e.code === "23505") return "Esiste già un elemento con questi dati.";
  if (e.code === "23503") return "L'elemento è collegato ad altri dati e non può essere eliminato.";
  if (e.code === "23514") return "Alcuni valori non sono validi: controlla i campi.";
  if (e.code === "22P02" || e.code === "22007" || e.code === "22008") return "Formato di un campo non valido (data, ora o numero).";
  if (e.code === "23502") return "Manca un campo obbligatorio.";
  // I trigger del database sollevano già messaggi in italiano
  if (m && /^[A-ZÀ-Ý]/.test(m) && /[àèéìòù]|non |Utente|Cantiere|Fase|Dipendente|Mezzo|Materiale|Fornitore|Solo |Accesso|Puoi|Registrazione/.test(m)) return m;
  return fallback;
}

/* ---------- lettura FormData ---------- */
export function fStr(fd: FormData, k: string): string | null {
  const v = fd.get(k);
  if (v == null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}
export function fNum(fd: FormData, k: string): number | null {
  const s = fStr(fd, k);
  if (s == null) return null;
  const n = Number(s.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
export function fBool(fd: FormData, k: string): boolean {
  const v = fd.get(k);
  return v === "on" || v === "true" || v === "1";
}
export function fAll(fd: FormData, k: string): string[] {
  return fd.getAll(k).map(String).filter(Boolean);
}
