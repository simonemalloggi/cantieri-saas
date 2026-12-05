/** Utilità condivise dell'area cantieri (usabili sia lato server sia lato client). */

/** Esito di una Server Action dell'area cantieri. */
export type ActionState = { ok: boolean; error?: string; message?: string; redirectTo?: string } | null;

export const okState = (message?: string): ActionState => ({ ok: true, message });
export const failState = (error: string): ActionState => ({ ok: false, error });

/**
 * Converte un numero scritto all'italiana (1.234,56 · 1234,56 · € 1 234) o all'inglese (1234.56).
 * Restituisce null se il testo non è un numero.
 */
export function parseItNumber(raw: unknown): number | null {
  if (raw == null) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  let s = String(raw).trim().replace(/[€\s ']/g, "");
  if (s === "" || s === "-") return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  const hasComma = s.includes(",");
  const hasDot = s.includes(".");
  if (hasComma && hasDot) {
    // il separatore decimale è l'ultimo che compare
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (hasComma) {
    // più virgole = separatori delle migliaia all'inglese; una sola = decimale all'italiana
    s = s.split(",").length > 2 ? s.replace(/,/g, "") : s.replace(",", ".");
  } else if (hasDot) {
    // "1.234" o "1.234.567" = migliaia; "12.5" = decimale
    if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return neg ? -n : n;
}

/** Arrotonda a 2 decimali */
export const round2 = (n: number) => Math.round(n * 100) / 100;

type PgError = { message?: string; code?: string } | null | undefined;

/** Traduce gli errori di Postgres/Supabase in messaggi comprensibili. */
export function errorText(e: PgError, fallback = "Operazione non riuscita. Riprova."): string {
  if (!e) return fallback;
  const m = e.message ?? "";
  if (e.code === "42501" || /row-level security|permission denied/i.test(m)) return "Non hai i permessi per questa operazione.";
  if (e.code === "23505") return "Esiste già un elemento con questi dati (es. codice cantiere duplicato).";
  if (e.code === "23503") return "L'elemento è collegato ad altri dati e non può essere eliminato.";
  if (e.code === "23514") return "Alcuni valori non sono validi: controlla date e importi.";
  if (e.code === "22P02" || e.code === "22007" || e.code === "22008") return "Formato di un campo non valido (data o numero).";
  if (e.code === "23502") return "Manca un campo obbligatorio.";
  if (/^[A-ZÀ-Ý]/.test(m) && /[àèéìòù]|non |Accesso|Cantiere|Fase|Solo |Registrazione/.test(m)) return m;
  return fallback;
}

/* ---------- lettura FormData ---------- */
export function fdStr(fd: FormData, k: string): string | null {
  const v = fd.get(k);
  if (v == null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}
export function fdNum(fd: FormData, k: string): number | null {
  return parseItNumber(fdStr(fd, k));
}
export function fdBool(fd: FormData, k: string): boolean {
  const v = fd.get(k);
  return v === "on" || v === "true" || v === "1";
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export const isISODate = (v: unknown): v is string => typeof v === "string" && ISO_DATE.test(v);

/** Differenza in giorni tra due date ISO (b - a). */
export function daysBetween(a: string, b: string) {
  return Math.round((new Date(b + "T12:00:00").getTime() - new Date(a + "T12:00:00").getTime()) / 86400000);
}

/** Costo orario valido a una data, da una lista di tariffe ordinata per valid_from crescente. */
export type Rate = { employee_id: string | null; vehicle_id: string | null; hourly_cost: number; valid_from: string };
export function makeRateLookup(rates: Rate[]) {
  const byKey = new Map<string, Rate[]>();
  for (const r of rates) {
    const k = r.employee_id ? `e:${r.employee_id}` : `v:${r.vehicle_id}`;
    const arr = byKey.get(k) ?? [];
    arr.push(r);
    byKey.set(k, arr);
  }
  for (const arr of byKey.values()) arr.sort((a, b) => a.valid_from.localeCompare(b.valid_from));
  return (kind: "e" | "v", id: string | null, date: string) => {
    if (!id) return 0;
    const arr = byKey.get(`${kind}:${id}`);
    if (!arr) return 0;
    let v = 0;
    for (const r of arr) {
      if (r.valid_from <= date) v = Number(r.hourly_cost);
      else break;
    }
    return v;
  };
}
