import { normalizeDocNumber, normalizeVat, type Fattura } from "./parse";

/** Categoria di costo suggerita dalla categoria (testo libero) del fornitore. */
export function categoryFromSupplier(cat: string | null | undefined): string | null {
  const c = (cat ?? "").toLowerCase();
  if (!c) return null;
  if (c.includes("carbur") || c.includes("gasolio")) return "fuel";
  if (c.includes("nol")) return "rentals";
  if (c.includes("subappal")) return "subcontract";
  if (c.includes("discaric") || c.includes("rifiut") || c.includes("conferim")) return "disposal";
  if (c.includes("mezz") || c.includes("officin")) return "equipment";
  if (c.includes("materi")) return "materials";
  return null;
}

/** Testo categoria fornitore (come nelle anagrafiche) a partire dalla categoria di costo. */
export function supplierCategoryFromCost(cat: string): string {
  return (
    { fuel: "carburante", rentals: "noli", subcontract: "subappalto", disposal: "discarica", materials: "materiali", equipment: "mezzi" } as Record<string, string>
  )[cat] ?? "altro";
}

export type DdtCandidate = {
  id: string;
  doc_number: string | null;
  doc_date: string | null;
  site_id: string | null;
  supplier_id: string | null;
  supplier_name: string | null;
  category: string;
  amount: number | null;
  status: string;
};

/** DDT dello stesso fornitore il cui numero compare nei DatiDDT della fattura. */
export function matchDdts(f: Fattura, candidates: DdtCandidate[], supplierId: string | null): DdtCandidate[] {
  const wanted = new Set(f.ddt.map((d) => normalizeDocNumber(d.number)).filter(Boolean));
  if (wanted.size === 0) return [];
  const name = f.supplier.name.trim().toLowerCase();
  return candidates.filter((c) => {
    const sameSupplier = (supplierId && c.supplier_id === supplierId) || (c.supplier_name ?? "").trim().toLowerCase() === name;
    return sameSupplier && wanted.has(normalizeDocNumber(c.doc_number));
  });
}

/** Il valore più frequente (per suggerire il cantiere dai DDT collegati). */
export function mostCommon<T>(values: (T | null | undefined)[]): T | null {
  const m = new Map<T, number>();
  for (const v of values) if (v != null) m.set(v, (m.get(v) ?? 0) + 1);
  let best: T | null = null;
  let n = 0;
  for (const [k, c] of m) if (c > n) { best = k; n = c; }
  return best;
}

export { normalizeVat };
