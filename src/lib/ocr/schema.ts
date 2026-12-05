import { z } from "zod";

/** Numero tollerante: accetta "1.234,56", "12,5", 12.5, null. */
const num = z.preprocess((v) => {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") {
    let s = v.replace(/[^\d,.-]/g, "");
    if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
    else if (s.includes(",")) s = s.replace(",", ".");
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}, z.number().nullable());

const str = z.preprocess((v) => (v == null || v === "" ? null : String(v).trim() || null), z.string().nullable());

const isoDate = z.preprocess((v) => {
  if (v == null || v === "") return null;
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return null;
}, z.string().nullable());

export const ocrLineSchema = z.object({
  description: str.default(null),
  quantity: num.default(null),
  unit: str.default(null),
  unit_price: num.default(null),
});

export const ocrResultSchema = z.object({
  supplier_name: str.default(null),
  supplier_vat: z.preprocess((v) => (v == null ? null : String(v).replace(/^IT/i, "").replace(/\W/g, "") || null), z.string().nullable()).default(null),
  doc_number: str.default(null),
  doc_date: isoDate.default(null),
  total_amount: num.default(null),
  vat_amount: num.default(null),
  liters: num.default(null),
  fuel_type: str.default(null),
  plate: str.default(null),
  lines: z.preprocess((v) => (Array.isArray(v) ? v : []), z.array(ocrLineSchema)).default([]),
  confidence: z.preprocess((v) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
  }, z.number()).default(0),
});

export type OcrResult = z.infer<typeof ocrResultSchema>;
