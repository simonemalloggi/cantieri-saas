/** Fotografia dei dati al momento dell'emissione del SAL (salvata in sal_reports.snapshot). Nessun dato di costo interno. */
export type SalSnapshot = {
  version: 1;
  generated_at: string;
  company: { name: string; vat_number: string | null; address: string | null };
  client: { name: string; vat_number: string | null; address: string | null } | null;
  site: { name: string; code: string | null; address: string | null; start_date: string | null; planned_end_date: string | null; actual_end_date: string | null };
  kpi: { contract_value: number; variations_approved: number; revenue: number; progress_pct: number };
  phases: { name: string; progress: number; revenue: number; earned: number }[];
  variations: { title: string; amount: number; status: string }[];
  previous: { number: number; kind: string; period_to: string | null; created_at: string; amount: number }[];
  executed_total: number; // ricavo x avanzamento
  previous_total: number;
  amount: number; // importo di questo SAL
  photos: { id: string; path: string; caption: string | null; taken_at: string }[];
};

export type PdfImage = { data: Buffer; format: "png" | "jpg" };
export type PdfPhoto = { caption: string | null; taken_at: string; image: PdfImage | null };
