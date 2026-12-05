/** Modello del piano economico (fasi + budget) condiviso tra wizard, editor fasi e Server Actions. */
import { COST_CATEGORIES } from "@/lib/labels";
import { parseItNumber } from "./util";

export type CostCat = (typeof COST_CATEGORIES)[number];
export type PlanCat = "revenue" | CostCat;
export const PLAN_CATS: PlanCat[] = ["revenue", ...COST_CATEGORIES];

export type PlanPhase = {
  key: string;
  id?: string;
  name: string;
  planned_start: string;
  planned_end: string;
  progress_pct: number;
  lines: Record<PlanCat, number>;
};

export type PlanPayload = { contract: number; phases: PlanPhase[] };

let seq = 0;
export const newKey = () => `n${(seq++).toString(36)}`;

export function emptyLines(): Record<PlanCat, number> {
  return Object.fromEntries(PLAN_CATS.map((c) => [c, 0])) as Record<PlanCat, number>;
}
export function emptyPhase(name = ""): PlanPhase {
  return { key: newKey(), name, planned_start: "", planned_end: "", progress_pct: 0, lines: emptyLines() };
}
export const phaseCost = (p: PlanPhase) => COST_CATEGORIES.reduce((s, c) => s + (Number(p.lines[c]) || 0), 0);

export function planTotals(phases: PlanPhase[]) {
  const t = emptyLines();
  for (const p of phases) for (const c of PLAN_CATS) t[c] += Number(p.lines[c]) || 0;
  const cost = COST_CATEGORIES.reduce((s, c) => s + t[c], 0);
  return { ...t, cost, margin: t.revenue - cost };
}

/** Modelli rapidi: nome fase + peso % sul ricavo (ripartito solo se l'importo contratto è noto). */
export const PLAN_TEMPLATES: { id: string; label: string; phases: [string, number][] }[] = [
  {
    id: "urbanizzazione", label: "Urbanizzazione",
    phases: [
      ["Allestimento cantiere", 5], ["Scavi e movimento terra", 20], ["Rete fognaria e acque bianche", 25],
      ["Sottoservizi (acqua, gas, telecom, elettrico)", 20], ["Fondazione stradale", 15], ["Asfalti e finiture", 10],
      ["Segnaletica e verde", 5],
    ],
  },
  {
    id: "fognatura", label: "Fognatura",
    phases: [
      ["Allestimento e tracciamenti", 5], ["Demolizione pavimentazione e scavo", 25], ["Posa collettore e pozzetti", 40],
      ["Allacci", 10], ["Rinterri e ripristini", 20],
    ],
  },
  {
    id: "piazzale", label: "Piazzale/asfaltatura",
    phases: [
      ["Allestimento cantiere", 5], ["Scotico e sbancamento", 20], ["Sottoservizi e caditoie", 20],
      ["Fondazione e misto stabilizzato", 25], ["Binder e tappeto d'usura", 25], ["Segnaletica", 5],
    ],
  },
  {
    id: "edilizia", label: "Edilizia civile",
    phases: [
      ["Allestimento cantiere", 4], ["Scavi e fondazioni", 12], ["Strutture", 28], ["Tamponamenti e coperture", 16],
      ["Impianti", 18], ["Finiture", 18], ["Sistemazioni esterne", 4],
    ],
  },
  { id: "vuoto", label: "Vuoto", phases: [["", 0]] },
];

export function applyTemplate(id: string, contract: number): PlanPhase[] {
  const t = PLAN_TEMPLATES.find((x) => x.id === id);
  if (!t) return [emptyPhase()];
  return t.phases.map(([name, w]) => {
    const p = emptyPhase(name);
    if (contract > 0 && w > 0) p.lines.revenue = Math.round((contract * w) / 100);
    return p;
  });
}

/** Ordine delle colonne nell'import da Excel/preventivo. */
export const IMPORT_COLUMNS: { cat: PlanCat | "name"; label: string }[] = [
  { cat: "name", label: "Fase" },
  { cat: "revenue", label: "Ricavo" },
  { cat: "labor", label: "Manodopera" },
  { cat: "equipment", label: "Mezzi" },
  { cat: "materials", label: "Materiali" },
  { cat: "fuel", label: "Carburante" },
  { cat: "rentals", label: "Noli" },
  { cat: "subcontract", label: "Subappalti" },
  { cat: "disposal", label: "Conferimenti" },
  { cat: "other", label: "Altro" },
];

export type ImportRow = { phase: PlanPhase; errors: string[] };

/** Interpreta righe incollate (separate da tab o ;). Salta intestazioni e righe di totale. */
export function parsePastedPlan(text: string): ImportRow[] {
  const rows: ImportRow[] = [];
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const cells = (raw.includes("\t") ? raw.split("\t") : raw.split(";")).map((c) => c.trim().replace(/^"(.*)"$/, "$1"));
    const name = cells[0] ?? "";
    if (!name && cells.slice(1).every((c) => !c)) continue;
    if (/^(fase|descrizione|lavorazione)$/i.test(name)) continue;
    if (/^(totale|totali|tot\.?)\b/i.test(name)) continue;
    const phase = emptyPhase(name);
    const errors: string[] = [];
    if (!name) errors.push("Nome fase mancante");
    IMPORT_COLUMNS.slice(1).forEach((col, i) => {
      const cell = cells[i + 1];
      if (cell == null || cell === "" || cell === "-") return;
      const n = parseItNumber(cell);
      if (n == null) errors.push(`${col.label}: "${cell}" non è un numero`);
      else phase.lines[col.cat as PlanCat] = Math.round(n * 100) / 100;
    });
    rows.push({ phase, errors });
  }
  return rows;
}

/** Validazione e normalizzazione lato server del piano ricevuto dal client. */
export function sanitizePlan(input: unknown): { ok: true; plan: PlanPayload } | { ok: false; error: string } {
  if (!input || typeof input !== "object") return { ok: false, error: "Dati del piano non validi." };
  const o = input as { contract?: unknown; phases?: unknown };
  const contract = parseItNumber(o.contract) ?? 0;
  if (contract < 0) return { ok: false, error: "L'importo del contratto non può essere negativo." };
  if (!Array.isArray(o.phases)) return { ok: false, error: "Elenco fasi non valido." };
  if (o.phases.length > 200) return { ok: false, error: "Troppe fasi (massimo 200)." };
  const iso = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
  const phases: PlanPhase[] = [];
  for (const [i, raw] of o.phases.entries()) {
    const p = (raw ?? {}) as Partial<PlanPhase>;
    const name = String(p.name ?? "").trim().slice(0, 200);
    if (!name) return { ok: false, error: `La fase n. ${i + 1} non ha un nome.` };
    const ps = iso(p.planned_start), pe = iso(p.planned_end);
    if (ps && pe && pe < ps) return { ok: false, error: `Fase "${name}": la fine prevista è prima dell'inizio.` };
    const lines = emptyLines();
    for (const c of PLAN_CATS) {
      const n = parseItNumber((p.lines as Record<string, unknown> | undefined)?.[c]) ?? 0;
      if (n < 0) return { ok: false, error: `Fase "${name}": gli importi non possono essere negativi.` };
      lines[c] = Math.round(n * 100) / 100;
    }
    const progress = Math.min(100, Math.max(0, parseItNumber(p.progress_pct) ?? 0));
    const id = typeof p.id === "string" && /^[0-9a-f-]{36}$/i.test(p.id) ? p.id : undefined;
    phases.push({ key: String(p.key ?? i), id, name, planned_start: ps, planned_end: pe, progress_pct: progress, lines });
  }
  return { ok: true, plan: { contract: Math.round(contract * 100) / 100, phases } };
}
