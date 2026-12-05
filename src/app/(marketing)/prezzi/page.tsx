import type { Metadata } from "next";
import { Check, Minus } from "lucide-react";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";
import { PricingCards } from "@/components/marketing/pricing-cards";
import { Container, Faq, FinalCta, SectionTitle } from "@/components/marketing/blocks";

export const metadata: Metadata = {
  title: "Prezzi",
  description: `Tre piani a canone fisso per imprese edili e di movimento terra, da ${Math.min(...PLANS.map((p) => p.monthly))} € al mese IVA esclusa. Prova gratuita di ${TRIAL_DAYS} giorni senza carta di credito.`,
  alternates: { canonical: "/prezzi" },
};

type Cell = boolean | string;
const rows: { group: string; items: [string, Cell, Cell, Cell][] }[] = [
  {
    group: "Dimensioni",
    items: [
      ["Utenti", "fino a 10", "fino a 30", "illimitati"],
      ["Cantieri attivi", "fino a 5", "illimitati", "illimitati"],
      ["Più imprese o sedi", false, false, true],
    ],
  },
  {
    group: "Cantiere",
    items: [
      ["App di cantiere per operai, anche offline", true, true, true],
      ["Ore, mezzi, materiali e foto", true, true, true],
      ["Segnalazioni e giornale dei lavori", true, true, true],
      ["Lettura automatica di DDT e scontrini", false, true, true],
    ],
  },
  {
    group: "Controllo economico",
    items: [
      ["Cruscotto costi per cantiere", true, true, true],
      ["Budget per fasi e indicatori dinamici", false, true, true],
      ["Costo previsto a finire e margine previsto", false, true, true],
    ],
  },
  {
    group: "Ufficio",
    items: [
      ["Validazione delle registrazioni", true, true, true],
      ["Export ore per il consulente del lavoro", true, true, true],
      ["Import fatture elettroniche abbinate ai DDT", false, true, true],
      ["SAL e relazione finale in PDF con foto", false, true, true],
      ["Planning di squadre e mezzi", false, true, true],
      ["Scadenzario (DURC, patente a crediti, visite, patentini, revisioni)", false, true, true],
    ],
  },
  {
    group: "Assistenza",
    items: [
      ["Assistenza via email", true, true, true],
      ["Configurazione iniziale assistita", false, false, true],
      ["Formazione in sede", false, false, true],
      ["Supporto prioritario", false, false, true],
    ],
  },
];

function CellView({ v }: { v: Cell }) {
  if (typeof v === "string") return <span className="font-medium text-ink-900">{v}</span>;
  return v ? (
    <>
      <Check className="mx-auto h-5 w-5 text-ok" aria-hidden="true" />
      <span className="sr-only">Incluso</span>
    </>
  ) : (
    <>
      <Minus className="mx-auto h-5 w-5 text-ink-300" aria-hidden="true" />
      <span className="sr-only">Non incluso</span>
    </>
  );
}

const faqs = [
  {
    q: "La prova gratuita è davvero gratuita?",
    a: `Sì. ${TRIAL_DAYS} giorni con tutte le funzioni del piano Pro, senza inserire la carta di credito. Alla fine della prova scegli il piano. Se non scegli, l'accesso si sospende e i dati restano disponibili per l'esportazione.`,
  },
  {
    q: "Il prezzo è per utente?",
    a: "No. È un canone fisso per impresa. Ogni piano comprende un numero di utenti: titolare, ufficio, capicantiere e operai contano allo stesso modo.",
  },
  {
    q: "Cosa succede se supero il numero di utenti o di cantieri?",
    a: "Nessun blocco improvviso: ti avvisiamo e puoi passare al piano superiore quando vuoi. La differenza si paga solo per il periodo rimanente.",
  },
  {
    q: "Come funziona il piano annuale?",
    a: "Paghi 10 mesi e ne usi 12. Si paga in anticipo con carta o addebito, e alla scadenza puoi rinnovare o passare al mensile.",
  },
  {
    q: "Posso disdire?",
    a: "Il mensile si disdice in qualsiasi momento e non si rinnova dal mese successivo. L'annuale non si rinnova alla scadenza. Prima di chiudere esporti tutti i dati.",
  },
  {
    q: "Ricevo fattura elettronica?",
    a: "Sì, per ogni pagamento ricevi fattura elettronica intestata alla tua impresa. Tutti i prezzi indicati sono IVA esclusa.",
  },
];

export default function PrezziPage() {
  return (
    <>
      <section aria-labelledby="prezzi-title" className="bg-ink-50">
        <Container className="py-16 sm:py-20">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">Prezzi</p>
            <h1 id="prezzi-title" className="mt-3 text-4xl font-extrabold tracking-tight text-balance text-ink-900 sm:text-5xl">
              Un canone fisso per tutta l&apos;impresa.
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-ink-600">
              Nessun costo di attivazione, nessun vincolo nel piano mensile. {TRIAL_DAYS} giorni di prova gratuita senza carta di credito.
            </p>
          </div>
          <div className="mt-12">
            <PricingCards />
          </div>
          <p className="mt-8 text-center text-sm text-ink-500">Tutti i prezzi sono IVA esclusa.</p>
        </Container>
      </section>

      <section aria-labelledby="confronto" className="bg-white">
        <Container className="py-20 sm:py-24">
          <SectionTitle id="confronto" eyebrow="Confronto" title="Cosa comprende ogni piano." />
          <div className="mt-10 overflow-x-auto rounded-2xl ring-1 ring-ink-200">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <caption className="sr-only">Confronto delle funzioni incluse nei piani</caption>
              <thead>
                <tr className="bg-ink-50">
                  <th scope="col" className="w-1/2 px-5 py-4 text-left font-semibold text-ink-500">Funzione</th>
                  {PLANS.map((p) => (
                    <th key={p.id} scope="col" className="px-4 py-4 text-center">
                      <span className="block text-base font-bold text-ink-900">{p.name}</span>
                      <span className="tabular block text-xs font-medium text-ink-500">{p.monthly} € / mese</span>
                    </th>
                  ))}
                </tr>
              </thead>
              {rows.map((g) => (
                <tbody key={g.group}>
                  <tr>
                    <th colSpan={4} scope="colgroup" className="border-t border-ink-200 bg-white px-5 pb-2 pt-6 text-left text-xs font-bold uppercase tracking-widest text-brand-700">
                      {g.group}
                    </th>
                  </tr>
                  {g.items.map(([label, ...vals]) => (
                    <tr key={label} className="border-t border-ink-100">
                      <th scope="row" className="px-5 py-3 text-left font-normal text-ink-700">{label}</th>
                      {vals.map((v, i) => (
                        <td key={i} className="px-4 py-3 text-center">
                          <CellView v={v} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
          <p className="mt-4 text-sm text-ink-500">Durante la prova gratuita sono attive tutte le funzioni del piano Pro.</p>
        </Container>
      </section>

      <section aria-labelledby="faq-prezzi" className="bg-ink-50">
        <Container className="grid gap-12 py-20 sm:py-24 lg:grid-cols-[1fr_2fr]">
          <SectionTitle id="faq-prezzi" eyebrow="Domande sui prezzi" title="Chiaro prima di iniziare." />
          <Faq items={faqs} />
        </Container>
      </section>

      <FinalCta
        title="Prova senza impegno, decidi dopo."
        text="Attivi l'account in due minuti, inserisci un cantiere e dai l'app a una squadra. Il piano lo scegli alla fine della prova."
      />
    </>
  );
}
