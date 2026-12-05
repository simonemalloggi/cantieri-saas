/** Struttura restituita da rpc('site_kpis') e rpc('company_dashboard') */
export type Traffic = "green" | "amber" | "red";

export type CategoryKpi = { category: string; budget: number; earned: number; actual: number; variance: number };
export type PhaseKpi = {
  id: string; name: string; progress: number; planned_start: string | null; planned_end: string | null;
  revenue: number; budget_cost: number; actual_cost: number;
};

export type SiteKpis = {
  site_id: string; name: string; code: string | null; status: string;
  start_date: string | null; planned_end_date: string | null;
  contract_value: number; variations_approved: number; revenue: number; extra_to_invoice: number;
  budget_cost: number; budget_margin: number;
  progress_pct: number; time_pct: number | null;
  actual_cost: number; eac: number; forecast_margin: number; forecast_margin_pct: number | null;
  cost_variance_pct: number | null;
  cost_status: Traffic; schedule_status: Traffic;
  pending_count: number; last_activity: string | null;
  categories: CategoryKpi[]; phases: PhaseKpi[];
};

export function worst(a: Traffic, b: Traffic): Traffic {
  const o = { green: 0, amber: 1, red: 2 } as const;
  return o[a] >= o[b] ? a : b;
}
