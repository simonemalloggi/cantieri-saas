import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { APP_NAME } from "@/lib/labels";

/** Esporta le scadenze da fare in formato iCalendar (.ics). */
export async function GET() {
  const s = await getSession();
  if (!s || !s.isOffice) return new Response("Non autorizzato", { status: 401 });
  const supabase = await createClient();
  const [{ data, error }, emps, vehs, sites] = await Promise.all([
    supabase.from("deadlines").select("*").eq("done", false).order("due_date"),
    supabase.from("employees").select("id, full_name"),
    supabase.from("vehicles").select("id, name, plate"),
    supabase.from("sites").select("id, name"),
  ]);
  if (error) return new Response("Errore nel caricamento delle scadenze", { status: 500 });
  const names = new Map<string, string>([
    ...(emps.data ?? []).map((e) => [e.id, e.full_name] as [string, string]),
    ...(vehs.data ?? []).map((v) => [v.id, v.plate ? `${v.name} (${v.plate})` : v.name] as [string, string]),
    ...(sites.data ?? []).map((x) => [x.id, x.name] as [string, string]),
  ]);

  const esc = (t: string) => t.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  // righe max 75 ottetti (RFC 5545): piega in modo semplice
  const fold = (line: string) => {
    const out: string[] = [];
    let cur = line;
    while (Buffer.byteLength(cur, "utf8") > 74) {
      let cut = 74;
      while (Buffer.byteLength(cur.slice(0, cut), "utf8") > 74) cut--;
      out.push(cur.slice(0, cut));
      cur = " " + cur.slice(cut);
    }
    out.push(cur);
    return out.join("\r\n");
  };
  const ymd = (iso: string) => iso.replace(/-/g, "");
  const nextDay = (iso: string) => {
    const d = new Date(iso + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10).replace(/-/g, "");
  };
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const host = new URL(process.env.NEXT_PUBLIC_APP_URL || "https://cantierechiaro.it").host;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${APP_NAME}//Scadenze//IT`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(`Scadenze ${s.company.name}`)}`,
  ];
  for (const d of data ?? []) {
    const ref = d.employee_id ?? d.vehicle_id ?? d.site_id;
    const summary = ref && names.get(ref) && !d.title.includes(names.get(ref)!) ? `${d.title} · ${names.get(ref)}` : d.title;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${d.id}@${host}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(d.due_date)}`,
      `DTEND;VALUE=DATE:${nextDay(d.due_date)}`,
      `SUMMARY:${esc(`Scadenza: ${summary}`)}`,
      ...(d.notes ? [`DESCRIPTION:${esc(d.notes)}`] : []),
      "TRANSP:TRANSPARENT",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(summary)}`,
      "TRIGGER:-P7D",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  const body = lines.map(fold).join("\r\n") + "\r\n";
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="scadenze.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
