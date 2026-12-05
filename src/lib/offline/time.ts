/** Utility per orari "HH:MM" e date locali (fuso Europe/Rome). */

/** "07:30" o "07:30:00" -> minuti dalla mezzanotte */
export function toMinutes(t: string): number {
  const [h, m] = t.split(":").map((x) => Number(x));
  return (h || 0) * 60 + (m || 0);
}

/** minuti -> "07:30" (limitato a 00:00-23:59) */
export function fromMinutes(min: number): string {
  const v = Math.max(0, Math.min(23 * 60 + 59, Math.round(min)));
  return `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`;
}

/** Ore lavorate (2 decimali), mai negative. */
export function shiftHours(start: string, end: string, breakMinutes: number): number {
  const m = toMinutes(end) - toMinutes(start) - breakMinutes;
  return Math.max(0, Math.round((m / 60) * 100) / 100);
}

const hFmt = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 });
/** 8.5 -> "8,5 h" */
export function fmtH(h: number | null | undefined): string {
  return h == null ? "–" : `${hFmt.format(h)} h`;
}

/** Data lunga in italiano: "sabato 5 dicembre" */
export function fmtLongDate(iso: string): string {
  return new Date(iso + "T12:00:00").toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
}

/** Saluto in base all'ora italiana (uguale su server e telefono, evita differenze in idratazione). */
export function greeting(now = new Date()): string {
  const h = Number(new Intl.DateTimeFormat("it-IT", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Rome" }).format(now));
  if (h < 13) return "Buongiorno";
  if (h < 18) return "Buon pomeriggio";
  return "Buonasera";
}
