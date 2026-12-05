const eur = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const eur2 = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 });

export const fmtEur = (v: number | string | null | undefined) => (v == null || v === "" ? "–" : eur.format(Number(v)));
export const fmtEur2 = (v: number | string | null | undefined) => (v == null || v === "" ? "–" : eur2.format(Number(v)));
export const fmtNum = (v: number | string | null | undefined) => (v == null || v === "" ? "–" : num.format(Number(v)));
export const fmtPct = (v: number | string | null | undefined) => (v == null || v === "" ? "–" : `${num.format(Number(v))}%`);
export const fmtHours = (v: number | string | null | undefined) => (v == null ? "–" : `${num.format(Number(v))} h`);

/** Data ISO (YYYY-MM-DD o timestamp) -> 05/12/2026 */
export function fmtDate(v: string | Date | null | undefined) {
  if (!v) return "–";
  const d = typeof v === "string" ? new Date(v.length === 10 ? v + "T12:00:00" : v) : v;
  return d.toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric" });
}
export function fmtDateShort(v: string | Date | null | undefined) {
  if (!v) return "–";
  const d = typeof v === "string" ? new Date(v.length === 10 ? v + "T12:00:00" : v) : v;
  return d.toLocaleDateString("it-IT", { day: "2-digit", month: "short" });
}
export function fmtDateTime(v: string | null | undefined) {
  if (!v) return "–";
  return new Date(v).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}
/** Oggi in formato YYYY-MM-DD (fuso Europe/Rome) */
export function todayISO() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(new Date());
}
export function addDaysISO(iso: string, days: number) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
