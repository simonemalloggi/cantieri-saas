import type { SiteKpis, Traffic } from "@/lib/kpi";
import { worst } from "@/lib/kpi";
import { COST_CATEGORY_LABEL } from "@/lib/labels";
import { fmtDate, fmtEur, fmtNum } from "@/lib/format";

export type Reason = { tone: Traffic | "neutral"; text: string };
export type SiteInsight = {
  status: Traffic;
  /** punteggio per ordinare per gravità (più alto = più grave) */
  score: number;
  reasons: Reason[];
};

const sign = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "");
const pts = (n: number) => fmtNum(Math.abs(n));

/** Categorie che spendono più di quanto maturato, ordinate per scostamento. */
export function costDrivers(k: SiteKpis, min = 500) {
  return (k.categories ?? [])
    .filter((c) => Number(c.variance) > min)
    .sort((a, b) => Number(b.variance) - Number(a.variance));
}

function driverText(c: SiteKpis["categories"][number]) {
  const label = COST_CATEGORY_LABEL[c.category] ?? c.category;
  if (Number(c.budget) === 0) return `${label}: ${fmtEur(c.actual)} spesi senza nessuna voce a budget`;
  return `${label}: ${fmtEur(c.variance)} sopra il previsto (spesi ${fmtEur(c.actual)} contro ${fmtEur(c.earned)} attesi a questo avanzamento)`;
}

/**
 * Spiegazione in parole semplici dello stato di un cantiere, generata dai dati.
 * `today` in formato ISO (passarlo dal server per coerenza).
 */
export function explainSite(k: SiteKpis, today: string): SiteInsight {
  const reasons: Reason[] = [];
  const status = worst(k.cost_status, k.schedule_status);
  const rank = { green: 0, amber: 1, red: 2 } as const;
  let score = rank[k.cost_status] * 100 + rank[k.schedule_status] * 60;

  // Costi
  if (k.cost_status !== "green" && k.cost_variance_pct != null) {
    reasons.push({
      tone: k.cost_status,
      text: `Costo previsto a finire ${sign(k.cost_variance_pct)}${pts(k.cost_variance_pct)}% sul budget: ${fmtEur(k.eac)} contro ${fmtEur(k.budget_cost)} previsti`,
    });
    score += Math.max(0, k.cost_variance_pct);
    for (const c of costDrivers(k).slice(0, 2)) reasons.push({ tone: "neutral", text: driverText(c) });
  }

  // Tempi
  if (k.time_pct != null) {
    const gap = k.time_pct - k.progress_pct;
    if (k.schedule_status !== "green") {
      reasons.push({
        tone: k.schedule_status,
        text: `Avanzamento ${fmtNum(k.progress_pct)}% contro ${fmtNum(k.time_pct)}% del tempo trascorso (${pts(gap)} punti indietro)`,
      });
      score += Math.max(0, gap);
    }
  }
  if (k.planned_end_date && k.status === "active" && k.planned_end_date < today && k.progress_pct < 100) {
    reasons.push({ tone: "red", text: `Data di fine prevista (${fmtDate(k.planned_end_date)}) già superata con lavori al ${fmtNum(k.progress_pct)}%` });
    score += 40;
  }

  // Margine
  if (status !== "green" && k.revenue > 0 && k.forecast_margin < k.budget_margin) {
    const budgetPct = (k.budget_margin / k.revenue) * 100;
    reasons.push({
      tone: k.forecast_margin < 0 ? "red" : "neutral",
      text:
        k.forecast_margin < 0
          ? `Il cantiere è previsto in perdita: ${fmtEur(k.forecast_margin)} (a budget ${fmtEur(k.budget_margin)})`
          : `Margine previsto ${fmtNum(k.forecast_margin_pct)}% contro ${fmtNum(budgetPct)}% a budget (${fmtEur(k.forecast_margin - k.budget_margin)})`,
    });
  }
  if (status !== "green" && k.pending_count > 0) {
    reasons.push({ tone: "neutral", text: `${k.pending_count} registrazioni ancora da validare: i numeri possono cambiare` });
  }
  return { status, score, reasons };
}

/** Racconto completo per la scheda cantiere ("Cosa sta succedendo"), anche quando va tutto bene. */
export function narrateSite(k: SiteKpis, today: string): Reason[] {
  const out: Reason[] = [];
  const hasBudget = k.budget_cost > 0;
  if (!hasBudget) {
    out.push({ tone: "amber", text: "Manca il budget dei costi: inserisci fasi e costi previsti per avere semafori e previsioni affidabili." });
  }
  if (k.progress_pct === 0 && k.actual_cost > 0) {
    out.push({ tone: "amber", text: "Ci sono costi registrati ma l'avanzamento delle fasi è fermo a 0%: aggiorna le percentuali nella sezione Fasi e budget." });
  }

  // Tempi
  if (k.time_pct != null) {
    const gap = k.time_pct - k.progress_pct;
    const tone = k.schedule_status;
    if (gap > 0.5) out.push({ tone, text: `Lavori al ${fmtNum(k.progress_pct)}% con il ${fmtNum(k.time_pct)}% del tempo trascorso: ${pts(gap)} punti indietro sul programma.` });
    else if (gap < -0.5) out.push({ tone: "green", text: `Lavori al ${fmtNum(k.progress_pct)}% con il ${fmtNum(k.time_pct)}% del tempo trascorso: in anticipo di ${pts(gap)} punti.` });
    else out.push({ tone: "green", text: `Lavori al ${fmtNum(k.progress_pct)}%, in linea con il tempo trascorso.` });
  } else {
    out.push({ tone: "neutral", text: "Date di inizio e fine prevista mancanti: il confronto con il tempo non è disponibile." });
  }
  if (k.planned_end_date && k.status === "active" && k.planned_end_date < today && k.progress_pct < 100) {
    out.push({ tone: "red", text: `La fine prevista era il ${fmtDate(k.planned_end_date)}: valuta una nuova data e informa il cliente.` });
  }

  // Costi
  if (hasBudget && k.cost_variance_pct != null) {
    const v = k.cost_variance_pct;
    if (v > 0.5) out.push({ tone: k.cost_status, text: `A questo ritmo il cantiere costerà ${fmtEur(k.eac)}, ${pts(v)}% oltre il budget di ${fmtEur(k.budget_cost)}.` });
    else if (v < -0.5) out.push({ tone: "green", text: `A questo ritmo il cantiere costerà ${fmtEur(k.eac)}, ${pts(v)}% sotto il budget di ${fmtEur(k.budget_cost)}.` });
    else out.push({ tone: "green", text: `Costo previsto a finire in linea con il budget (${fmtEur(k.eac)}).` });
  }
  for (const c of costDrivers(k).slice(0, 3)) out.push({ tone: "neutral", text: driverText(c) + "." });

  // Margine
  if (k.revenue > 0) {
    out.push({
      tone: k.forecast_margin < 0 ? "red" : k.forecast_margin < k.budget_margin ? "amber" : "green",
      text: `Margine previsto ${fmtEur(k.forecast_margin)} (${fmtNum(k.forecast_margin_pct)}%) contro ${fmtEur(k.budget_margin)} a budget.`,
    });
  }
  if (k.extra_to_invoice > 0) {
    out.push({ tone: "neutral", text: `Varianti proposte o approvate per ${fmtEur(k.extra_to_invoice)}: verifica che siano fatturate.` });
  }
  if (k.pending_count > 0) {
    out.push({ tone: "neutral", text: `${k.pending_count} registrazioni da validare: finché non le controlli i costi sono provvisori.` });
  }
  return out;
}
