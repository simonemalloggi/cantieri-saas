import { Document, Image, Page, Text, View } from "@react-pdf/renderer";
import { fmtDate, fmtEur2, fmtPct } from "@/lib/format";
import { VARIATION_STATUS_LABEL } from "@/lib/labels";
import { s } from "./styles";
import type { PdfPhoto, SalSnapshot } from "./types";

export type SalPdfProps = {
  kind: "sal" | "final";
  number: number;
  periodFrom: string | null;
  periodTo: string | null;
  notes: string | null;
  createdAt: string;
  snap: SalSnapshot;
  photos: PdfPhoto[];
};

const W = { name: "52%", pct: "16%", rev: "16%", earned: "16%" };

export function SalDocument({ kind, number, periodFrom, periodTo, notes, createdAt, snap, photos }: SalPdfProps) {
  const title = kind === "final" ? "Relazione di fine lavori" : `Stato di avanzamento lavori n. ${number}`;
  const docLabel = kind === "final" ? "Relazione finale" : `SAL n. ${number}`;
  const phasesRevenue = snap.phases.reduce((a, p) => a + p.revenue, 0);
  const phasesEarned = snap.phases.reduce((a, p) => a + p.earned, 0);
  const photoPages: PdfPhoto[][] = [];
  for (let i = 0; i < photos.length; i += 2) photoPages.push(photos.slice(i, i + 2));

  const Header = (
    <View style={s.header} fixed>
      <View>
        <Text style={s.company}>{snap.company.name}</Text>
        <Text style={s.small}>{[snap.company.address, snap.company.vat_number && `P.IVA ${snap.company.vat_number}`].filter(Boolean).join(" · ")}</Text>
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <Text style={s.bold}>{docLabel}</Text>
        <Text style={s.small}>Emesso il {fmtDate(createdAt)}</Text>
      </View>
    </View>
  );
  const Footer = (
    <View style={s.footer} fixed>
      <Text>{snap.site.name} · {docLabel}</Text>
      <Text render={({ pageNumber, totalPages }) => `Pagina ${pageNumber} di ${totalPages}`} />
    </View>
  );

  return (
    <Document title={`${docLabel} - ${snap.site.name}`} author={snap.company.name} language="it">
      <Page size="A4" style={s.page}>
        {Header}
        <Text style={s.title}>{title}</Text>
        <Text style={[s.small, { marginBottom: 10 }]}>
          {kind === "final"
            ? `Lavori dal ${fmtDate(snap.site.start_date)} al ${fmtDate(snap.site.actual_end_date ?? periodTo)}`
            : `Periodo dal ${fmtDate(periodFrom)} al ${fmtDate(periodTo)}`}
        </Text>

        <View style={s.boxRow}>
          <View style={s.box}>
            <Text style={s.label}>Committente</Text>
            <Text style={s.bold}>{snap.client?.name ?? "–"}</Text>
            {snap.client?.address && <Text>{snap.client.address}</Text>}
            {snap.client?.vat_number && <Text>P.IVA {snap.client.vat_number}</Text>}
          </View>
          <View style={s.box}>
            <Text style={s.label}>Cantiere</Text>
            <Text style={s.bold}>{snap.site.code ? `${snap.site.code} · ` : ""}{snap.site.name}</Text>
            {snap.site.address && <Text>{snap.site.address}</Text>}
            <Text>Inizio lavori: {fmtDate(snap.site.start_date)}{snap.site.planned_end_date ? ` · Fine prevista: ${fmtDate(snap.site.planned_end_date)}` : ""}</Text>
          </View>
        </View>

        <Text style={s.h2}>Avanzamento per lavorazione</Text>
        {snap.phases.length === 0 ? (
          <Text style={s.small}>Avanzamento complessivo: {fmtPct(snap.kpi.progress_pct)}</Text>
        ) : (
          <View style={s.table}>
            <View style={s.tr}>
              <Text style={[s.th, { width: W.name }]}>Lavorazione</Text>
              <Text style={[s.th, s.right, { width: W.pct }]}>Avanzamento</Text>
              <Text style={[s.th, s.right, { width: W.rev }]}>Importo</Text>
              <Text style={[s.th, s.right, { width: W.earned }]}>Maturato</Text>
            </View>
            {snap.phases.map((p, i) => (
              <View key={i} style={s.tr} wrap={false}>
                <Text style={[s.td, { width: W.name }]}>{p.name}</Text>
                <Text style={[s.td, s.right, { width: W.pct }]}>{fmtPct(p.progress)}</Text>
                <Text style={[s.td, s.right, { width: W.rev }]}>{p.revenue ? fmtEur2(p.revenue) : "–"}</Text>
                <Text style={[s.td, s.right, { width: W.earned }]}>{p.revenue ? fmtEur2(p.earned) : "–"}</Text>
              </View>
            ))}
            {phasesRevenue > 0 && (
              <View style={s.totalRow}>
                <Text style={[s.td, s.bold, { width: W.name }]}>Totale lavorazioni</Text>
                <Text style={[s.td, s.right, s.bold, { width: W.pct }]}>{fmtPct(snap.kpi.progress_pct)}</Text>
                <Text style={[s.td, s.right, s.bold, { width: W.rev }]}>{fmtEur2(phasesRevenue)}</Text>
                <Text style={[s.td, s.right, s.bold, { width: W.earned }]}>{fmtEur2(phasesEarned)}</Text>
              </View>
            )}
          </View>
        )}

        {snap.variations.length > 0 && (
          <>
            <Text style={s.h2}>Varianti e lavori extra approvati</Text>
            <View style={s.table}>
              {snap.variations.map((v, i) => (
                <View key={i} style={s.tr} wrap={false}>
                  <Text style={[s.td, { width: "64%" }]}>{v.title}</Text>
                  <Text style={[s.td, { width: "18%" }]}>{VARIATION_STATUS_LABEL[v.status] ?? v.status}</Text>
                  <Text style={[s.td, s.right, { width: "18%" }]}>{fmtEur2(v.amount)}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        <View style={s.sumBox} wrap={false}>
          <View style={s.sumLine}><Text>Importo contrattuale</Text><Text>{fmtEur2(snap.kpi.contract_value)}</Text></View>
          <View style={s.sumLine}><Text>Varianti approvate</Text><Text>{fmtEur2(snap.kpi.variations_approved)}</Text></View>
          <View style={s.sumLine}><Text style={s.bold}>Importo complessivo lavori</Text><Text style={s.bold}>{fmtEur2(snap.kpi.revenue)}</Text></View>
          <View style={s.sumLine}><Text>Avanzamento complessivo</Text><Text>{fmtPct(snap.kpi.progress_pct)}</Text></View>
          <View style={s.sumLine}><Text style={s.bold}>Totale lavori eseguiti ({fmtPct(snap.kpi.progress_pct)} dell&apos;importo complessivo)</Text><Text style={s.bold}>{fmtEur2(snap.executed_total)}</Text></View>
          {snap.previous.map((p, i) => (
            <View key={i} style={s.sumLine}>
              <Text style={s.small}>a dedurre SAL n. {p.number}{p.period_to ? ` al ${fmtDate(p.period_to)}` : ""}</Text>
              <Text style={s.small}>- {fmtEur2(p.amount)}</Text>
            </View>
          ))}
          {snap.previous.length > 0 && (
            <View style={s.sumLine}><Text>Totale SAL precedenti</Text><Text>- {fmtEur2(snap.previous_total)}</Text></View>
          )}
          <View style={s.sumBig}>
            <Text>{kind === "final" ? "Importo a saldo" : "Importo del presente SAL"}</Text>
            <Text>{fmtEur2(snap.amount)}</Text>
          </View>
          <Text style={[s.small, { marginTop: 4 }]}>Importi IVA esclusa.</Text>
        </View>

        {notes && (
          <>
            <Text style={s.h2}>Note</Text>
            <Text>{notes}</Text>
          </>
        )}

        <View style={s.signRow} wrap={false}>
          <Text style={s.sign}>L&apos;impresa{"\n"}{snap.company.name}</Text>
          <Text style={s.sign}>La direzione lavori{"\n"} </Text>
          {kind === "final" && <Text style={s.sign}>Il committente{"\n"} </Text>}
        </View>
        {Footer}
      </Page>

      {photoPages.map((pair, i) => (
        <Page key={i} size="A4" style={s.page}>
          {Header}
          <Text style={s.h2}>Documentazione fotografica {photoPages.length > 1 ? `(${i + 1}/${photoPages.length})` : ""}</Text>
          {pair.map((p, k) => (
            <View key={k} style={s.photoBox} wrap={false}>
              {p.image ? (
                // eslint-disable-next-line jsx-a11y/alt-text
                <Image style={s.photo} src={p.image} />
              ) : (
                <View style={[s.photo, { justifyContent: "center", alignItems: "center" }]}><Text style={s.small}>Immagine non disponibile in questo formato</Text></View>
              )}
              <Text style={{ marginTop: 4 }}>
                <Text style={s.bold}>Foto {i * 2 + k + 1}</Text> · {fmtDate(p.taken_at)}{p.caption ? ` · ${p.caption}` : ""}
              </Text>
            </View>
          ))}
          {Footer}
        </Page>
      ))}
    </Document>
  );
}
