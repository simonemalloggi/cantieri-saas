import { Document, Page, Text, View } from "@react-pdf/renderer";
import { fmtDate, fmtEur, fmtPct } from "@/lib/format";
import { COST_CATEGORY_LABEL, SITE_STATUS_LABEL, TRAFFIC_LABEL } from "@/lib/labels";
import type { SiteKpis } from "@/lib/kpi";
import { s } from "./styles";

export type SiteReportProps = {
  companyName: string;
  clientName: string | null;
  address: string | null;
  kpis: SiteKpis;
  sals: { number: number; kind: string; created_at: string; amount: number | null }[];
  generatedAt: string;
};

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={s.kpi}>
      <Text style={s.label}>{label}</Text>
      <Text style={s.kpiValue}>{value}</Text>
      {sub && <Text style={s.small}>{sub}</Text>}
    </View>
  );
}

/** Report interno per la direzione: contiene costi e margini, NON va consegnato al committente. */
export function SiteReportDocument({ companyName, clientName, address, kpis: k, sals, generatedAt }: SiteReportProps) {
  const catTot = k.categories.reduce(
    (a, c) => ({ budget: a.budget + c.budget, earned: a.earned + c.earned, actual: a.actual + c.actual, variance: a.variance + c.variance }),
    { budget: 0, earned: 0, actual: 0, variance: 0 },
  );
  const salTot = sals.reduce((a, x) => a + Number(x.amount ?? 0), 0);
  return (
    <Document title={`Report interno - ${k.name}`} author={companyName} language="it">
      <Page size="A4" style={s.page}>
        <View style={s.header} fixed>
          <View>
            <Text style={s.company}>{companyName}</Text>
            <Text style={s.small}>Report interno di cantiere · RISERVATO alla direzione</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.bold}>{k.code ? `${k.code} · ` : ""}{k.name}</Text>
            <Text style={s.small}>Generato il {fmtDate(generatedAt)}</Text>
          </View>
        </View>

        <Text style={s.small}>
          {[clientName && `Committente: ${clientName}`, address, `Stato: ${SITE_STATUS_LABEL[k.status] ?? k.status}`,
            `Inizio ${fmtDate(k.start_date)}`, `Fine prevista ${fmtDate(k.planned_end_date)}`].filter(Boolean).join(" · ")}
        </Text>

        <Text style={s.h2}>Indicatori economici</Text>
        <View style={s.kpiGrid}>
          <Kpi label="Contratto" value={fmtEur(k.contract_value)} sub={`Varianti ${fmtEur(k.variations_approved)}`} />
          <Kpi label="Ricavo totale" value={fmtEur(k.revenue)} sub={`Extra da fatturare ${fmtEur(k.extra_to_invoice)}`} />
          <Kpi label="Avanzamento" value={fmtPct(k.progress_pct)} sub={k.time_pct != null ? `Tempo trascorso ${fmtPct(k.time_pct)}` : undefined} />
          <Kpi label="Costi sostenuti" value={fmtEur(k.actual_cost)} sub={`Budget ${fmtEur(k.budget_cost)}`} />
          <Kpi label="Costo previsto a finire" value={fmtEur(k.eac)} sub={k.cost_variance_pct != null ? `Scostamento ${fmtPct(k.cost_variance_pct)}` : undefined} />
          <Kpi label="Margine a budget" value={fmtEur(k.budget_margin)} />
          <Kpi label="Margine previsto" value={fmtEur(k.forecast_margin)} sub={k.forecast_margin_pct != null ? fmtPct(k.forecast_margin_pct) : undefined} />
          <Kpi label="Semaforo" value={TRAFFIC_LABEL[k.cost_status]} sub={`Tempi: ${TRAFFIC_LABEL[k.schedule_status]}`} />
        </View>

        <Text style={s.h2}>Costi per categoria</Text>
        <View style={s.table}>
          <View style={s.tr}>
            {["Categoria", "Budget", "Maturato", "Effettivo", "Scostamento"].map((h, i) => (
              <Text key={h} style={[s.th, i ? s.right : {}, { width: i ? "18%" : "28%" }]}>{h}</Text>
            ))}
          </View>
          {k.categories.map((c) => (
            <View key={c.category} style={s.tr} wrap={false}>
              <Text style={[s.td, { width: "28%" }]}>{COST_CATEGORY_LABEL[c.category] ?? c.category}</Text>
              <Text style={[s.td, s.right, { width: "18%" }]}>{fmtEur(c.budget)}</Text>
              <Text style={[s.td, s.right, { width: "18%" }]}>{fmtEur(c.earned)}</Text>
              <Text style={[s.td, s.right, { width: "18%" }]}>{fmtEur(c.actual)}</Text>
              <Text style={[s.td, s.right, { width: "18%" }]}>{fmtEur(c.variance)}</Text>
            </View>
          ))}
          <View style={s.totalRow}>
            <Text style={[s.td, s.bold, { width: "28%" }]}>Totale</Text>
            <Text style={[s.td, s.right, s.bold, { width: "18%" }]}>{fmtEur(catTot.budget)}</Text>
            <Text style={[s.td, s.right, s.bold, { width: "18%" }]}>{fmtEur(catTot.earned)}</Text>
            <Text style={[s.td, s.right, s.bold, { width: "18%" }]}>{fmtEur(catTot.actual)}</Text>
            <Text style={[s.td, s.right, s.bold, { width: "18%" }]}>{fmtEur(catTot.variance)}</Text>
          </View>
        </View>
        <Text style={[s.small, { marginTop: 3 }]}>Scostamento = effettivo − budget maturato (budget × avanzamento). Valori positivi = costi oltre il previsto.</Text>

        <Text style={s.h2}>Fasi</Text>
        {k.phases.length === 0 ? <Text style={s.small}>Nessuna fase definita.</Text> : (
          <View style={s.table}>
            <View style={s.tr}>
              {["Fase", "Avanz.", "Ricavo", "Costo previsto", "Costo effettivo"].map((h, i) => (
                <Text key={h} style={[s.th, i ? s.right : {}, { width: i ? "16%" : "36%" }]}>{h}</Text>
              ))}
            </View>
            {k.phases.map((p) => (
              <View key={p.id} style={s.tr} wrap={false}>
                <Text style={[s.td, { width: "36%" }]}>{p.name}</Text>
                <Text style={[s.td, s.right, { width: "16%" }]}>{fmtPct(p.progress)}</Text>
                <Text style={[s.td, s.right, { width: "16%" }]}>{fmtEur(p.revenue)}</Text>
                <Text style={[s.td, s.right, { width: "16%" }]}>{fmtEur(p.budget_cost)}</Text>
                <Text style={[s.td, s.right, { width: "16%" }]}>{fmtEur(p.actual_cost)}</Text>
              </View>
            ))}
          </View>
        )}

        <Text style={s.h2}>SAL emessi</Text>
        {sals.length === 0 ? <Text style={s.small}>Nessun SAL emesso.</Text> : (
          <View style={s.table}>
            {sals.map((x, i) => (
              <View key={i} style={s.tr}>
                <Text style={[s.td, { width: "50%" }]}>{x.kind === "final" ? "Relazione finale" : `SAL n. ${x.number}`}</Text>
                <Text style={[s.td, { width: "25%" }]}>{fmtDate(x.created_at)}</Text>
                <Text style={[s.td, s.right, { width: "25%" }]}>{fmtEur(x.amount)}</Text>
              </View>
            ))}
            <View style={s.totalRow}>
              <Text style={[s.td, s.bold, { width: "75%" }]}>Totale SAL emessi · da emettere {fmtEur(Math.max(0, k.revenue * k.progress_pct / 100 - salTot))}</Text>
              <Text style={[s.td, s.right, s.bold, { width: "25%" }]}>{fmtEur(salTot)}</Text>
            </View>
          </View>
        )}

        {k.pending_count > 0 && (
          <Text style={[s.small, { marginTop: 10 }]}>Attenzione: {k.pending_count} registrazioni ancora da validare sono incluse nei costi.</Text>
        )}

        <View style={s.footer} fixed>
          <Text>{companyName} · Documento interno riservato</Text>
          <Text render={({ pageNumber, totalPages }) => `Pagina ${pageNumber} di ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
