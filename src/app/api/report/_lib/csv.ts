/** CSV per Excel italiano: separatore ';', decimali con virgola, BOM UTF-8. */
export type Cell = string | number | null | undefined;

const fmtNumber = (n: number, decimals = 2) => n.toFixed(decimals).replace(".", ",");

export function csvCell(v: Cell, decimals = 2): string {
  if (v == null) return "";
  if (typeof v === "number") return Number.isFinite(v) ? fmtNumber(v, decimals) : "";
  let s = String(v);
  // Evita che Excel interpreti come formula testi scritti dal cantiere (=, +, -, @)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Data ISO -> gg/mm/aaaa */
export function csvDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

export function toCsv(headers: string[], rows: Cell[][]): string {
  const lines = [headers.map((h) => csvCell(h)).join(";"), ...rows.map((r) => r.map((c) => csvCell(c)).join(";"))];
  return "﻿" + lines.join("\r\n") + "\r\n";
}

export function csvResponse(filename: string, body: string) {
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
