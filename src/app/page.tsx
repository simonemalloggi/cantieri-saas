import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle, ArrowRight, Building2, ClipboardCheck, Download, FileWarning, HardHat, History,
  MapPinOff, ReceiptText, ServerCog, ShieldCheck, TimerOff, Wrench,
} from "lucide-react";
import { APP_NAME } from "@/lib/labels";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { DashboardMockup } from "@/components/marketing/dashboard-mockup";
import { PhoneMockup } from "@/components/marketing/phone-mockup";
import { Container, CtaButtons, DemoBox, Eyebrow, Faq, FinalCta, SectionTitle } from "@/components/marketing/blocks";

export const metadata: Metadata = {
  title: { absolute: `${APP_NAME} · Il gestionale dei cantieri che la squadra usa davvero` },
  description:
    "Sai ogni sera quanto stai guadagnando su ogni cantiere. Ore, mezzi, materiali e DDT dal telefono della squadra, costo previsto a finire e margine confrontati col preventivo. Prova gratis 30 giorni.",
  alternates: { canonical: "/" },
};

const problems = [
  {
    icon: TimerOff,
    title: "Rapportini a fine settimana",
    text: "Le ore arrivano il venerdì, scritte a memoria su un foglio. Il lunedì nessuno ricorda più quante ore ha lavorato l'escavatore martedì.",
  },
  {
    icon: FileWarning,
    title: "DDT persi, scontrini nel portafoglio",
    text: "Bolle nel cassetto del furgone, scontrini del gasolio in tasca. Quando arriva la fattura non sai più a quale cantiere imputarla.",
  },
  {
    icon: AlertTriangle,
    title: "Il costo vero lo scopri a lavoro finito",
    text: "I conti si fanno a cantiere chiuso. Se hai perso soldi è troppo tardi per rimediare, e il prossimo preventivo lo fai con gli stessi numeri.",
  },
];

const steps = [
  {
    n: "1",
    title: "Inserisci il preventivo diviso in fasi",
    text: "Scavi, sottoservizi, fondazione stradale, asfalti. Per ogni fase metti il ricavo e i costi previsti di manodopera, mezzi e materiali. Con il preventivo davanti, mezz'ora a cantiere.",
  },
  {
    n: "2",
    title: "La squadra registra dal telefono",
    text: "A fine giornata ogni operaio segna turno, mezzi e materiali in 3 tocchi e fotografa DDT e scontrini: l'app li legge da sola. Funziona anche dove non c'è campo.",
  },
  {
    n: "3",
    title: "Tu vedi margini e scostamenti",
    text: "Ogni sera il cruscotto aggiorna costo sostenuto, costo previsto a finire e margine di ogni cantiere, fase per fase. Se una fase sfora, il semaforo diventa rosso.",
  },
];

const roles = [
  {
    icon: Building2,
    role: "Titolare",
    lead: "Decide con i numeri, non a sensazione.",
    items: [
      "Cruscotto con semafori su costi e tempi",
      "Costo previsto a finire e margine previsto",
      "Preventivo contro consuntivo, fase per fase",
      "Varianti ed extra da fatturare in evidenza",
    ],
  },
  {
    icon: ClipboardCheck,
    role: "Ufficio",
    lead: "Meno inserimenti, meno carta da rincorrere.",
    items: [
      "Validazione delle registrazioni della squadra",
      "Fatture elettroniche importate e abbinate ai DDT, senza doppi conteggi",
      "SAL e relazione finale in PDF con foto",
      "Ore pronte per il consulente del lavoro",
      "Scadenzario: DURC, patente a crediti, visite, patentini, revisioni",
      "Conferimenti di terre e rifiuti",
    ],
  },
  {
    icon: HardHat,
    role: "Capocantiere",
    lead: "Organizza la squadra e documenta il lavoro.",
    items: [
      "Planning settimanale di squadre e mezzi",
      "Avanzamento delle fasi",
      "Giornale dei lavori con foto",
      "Segnalazioni di problemi e consegne",
    ],
  },
  {
    icon: Wrench,
    role: "Operaio",
    lead: "Tre tocchi e la giornata è chiusa.",
    items: [
      "Turno, mezzi e materiali dal telefono",
      "Foto di DDT e scontrini carburante",
      "Foto di avanzamento",
      "Funziona anche senza campo",
    ],
  },
];

const trust = [
  { icon: ShieldCheck, title: "L'ufficio valida tutto", text: "Quello che manda la squadra resta da validare finché l'ufficio non lo conferma. I numeri del cruscotto sono numeri controllati." },
  { icon: History, title: "Storico delle modifiche", text: "Ogni modifica resta registrata: chi l'ha fatta, quando e cosa ha cambiato. Un dato validato non lo può più toccare l'operaio." },
  { icon: ServerCog, title: "Server in Europa", text: "I dati stanno su server nell'Unione Europea, con copie di sicurezza automatiche. Accesso con utente e password per ogni persona." },
  { icon: MapPinOff, title: "Nessun GPS sugli operai", text: "L'app non registra la posizione di nessuno. Niente controllo a distanza: si segna il lavoro fatto, non dove si trova la persona." },
  { icon: Download, title: "I dati restano tuoi", text: "Esporti ore, costi e documenti quando vuoi, in Excel e PDF. Anche se un giorno decidi di andartene." },
  { icon: ReceiptText, title: "Prezzo chiaro", text: "Canone fisso per impresa, senza costi a utente nascosti e senza vincoli di durata nel piano mensile." },
];

const faqs = [
  {
    q: "Serve installare qualcosa?",
    a: "No. Si apre dal browser, sul computer dell'ufficio e sul telefono della squadra. Sul telefono si aggiunge alla schermata Home con un tocco e da lì si apre come una normale app. Niente store, niente aggiornamenti da fare.",
  },
  {
    q: "Funziona anche dove non c'è campo?",
    a: "Sì. L'operaio compila la giornata anche senza rete: i dati restano salvati sul telefono e partono da soli appena torna il segnale. Nessun doppio invio, nessun dato perso.",
  },
  {
    q: "Quanto tempo serve per partire?",
    a: "Un pomeriggio per inserire squadra, mezzi e i preventivi dei cantieri in corso. La prima sera vedi già le prime giornate registrate. In due settimane la squadra ha preso l'abitudine. Con il piano Business la configurazione la facciamo noi.",
  },
  {
    q: "Dove finiscono i miei dati?",
    a: "Su server nell'Unione Europea. I dati sono tuoi: non li vendiamo, non li usiamo per pubblicità e puoi esportarli quando vuoi. Le regole sono scritte nel contratto di nomina a responsabile del trattamento, che firmiamo con ogni cliente.",
  },
  {
    q: "Posso disdire quando voglio?",
    a: "Sì. Il piano mensile si disdice in qualsiasi momento e non si rinnova più dal mese successivo. Il piano annuale non si rinnova alla scadenza. Prima di chiudere scarichi tutti i tuoi dati.",
  },
  {
    q: "I miei operai sono capaci di usarlo?",
    a: "Se sanno mandare una foto su WhatsApp, sanno usare l'app. Pulsanti grandi, una cosa per schermata, niente da scrivere se non serve. Non serve un indirizzo email: il nome utente si compila inquadrando il QR code sul badge, poi basta la password.",
  },
  {
    q: "Si collega al consulente del lavoro e alle fatture?",
    a: "Le ore validate si esportano in un file pronto per il consulente del lavoro. Le fatture elettroniche dei fornitori si importano dai file XML del cassetto fiscale o del tuo intermediario, e vengono abbinate ai DDT già registrati così lo stesso costo non viene contato due volte.",
  },
];

export default function LandingPage() {
  const from = Math.min(...PLANS.map((p) => p.monthly));
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <SiteHeader />
      <main id="contenuto" className="flex-1">
        {/* HERO */}
        <section aria-labelledby="hero-title" className="relative overflow-hidden bg-ink-900">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(to_right,white_1px,transparent_1px),linear-gradient(to_bottom,white_1px,transparent_1px)] [background-size:48px_48px]"
          />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1.5 bg-[repeating-linear-gradient(135deg,#E07A1F_0_16px,#1f2a33_16px_32px)]" />
          <Container className="relative grid items-center gap-14 py-16 sm:py-20 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:py-28">
            <div>
              <Eyebrow className="text-brand-300">Gestionale per imprese edili e movimento terra</Eyebrow>
              <h1 id="hero-title" className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight text-balance text-white sm:text-5xl lg:text-6xl">
                Sai ogni sera quanto stai guadagnando su <span className="text-brand-400">ogni cantiere</span>.
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-pretty text-ink-300 sm:text-xl">
                La squadra registra ore, mezzi, materiali e DDT dal telefono a fine giornata. Tu vedi costo previsto a finire e margine di ogni cantiere, confrontati con il tuo preventivo, fase per fase.
              </p>
              <CtaButtons dark className="mt-9" />
              <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink-300">
                <li>{TRIAL_DAYS} giorni gratis, senza carta</li>
                <li>Niente da installare</li>
                <li>Dati su server europei</li>
              </ul>
              <DemoBox dark className="mt-8 max-w-md" />
            </div>
            <DashboardMockup className="lg:translate-x-4" />
          </Container>
        </section>

        {/* PROBLEMA */}
        <section aria-labelledby="problema" className="bg-ink-50">
          <Container className="py-20 sm:py-24">
            <SectionTitle
              id="problema"
              eyebrow="Il problema"
              title="Il margine di un cantiere si perde un giorno alla volta. E lo vedi solo alla fine."
            />
            <ul className="mt-12 grid gap-5 md:grid-cols-3">
              {problems.map(({ icon: Icon, title, text }) => (
                <li key={title} className="rounded-2xl bg-white p-7 ring-1 ring-ink-200/70">
                  <Icon className="h-7 w-7 text-bad" aria-hidden="true" />
                  <h3 className="mt-5 text-lg font-bold text-ink-900">{title}</h3>
                  <p className="mt-2 leading-relaxed text-ink-600">{text}</p>
                </li>
              ))}
            </ul>
            <p className="mt-10 max-w-3xl border-l-4 border-brand-500 pl-5 text-xl font-semibold leading-snug text-ink-900">
              Il problema non è la squadra. È che le informazioni arrivano tardi, sparse e incomplete.
            </p>
          </Container>
        </section>

        {/* COME FUNZIONA */}
        <section id="come-funziona" aria-labelledby="come-funziona-title" className="scroll-mt-16 bg-white">
          <Container className="py-20 sm:py-24">
            <SectionTitle id="come-funziona-title" eyebrow="Come funziona" title="Tre passi. Nessun corso di formazione." />
            <ol className="mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
              {steps.map((s) => (
                <li key={s.n} className="relative">
                  <span aria-hidden="true" className="tabular block text-7xl font-extrabold leading-none text-brand-500">
                    {s.n}
                  </span>
                  <h3 className="mt-5 text-xl font-bold text-ink-900">{s.title}</h3>
                  <p className="mt-3 leading-relaxed text-ink-600">{s.text}</p>
                </li>
              ))}
            </ol>
          </Container>
        </section>

        {/* APP OPERAIO */}
        <section aria-labelledby="app-campo" className="overflow-hidden bg-ink-900">
          <Container className="grid items-center gap-14 py-20 sm:py-24 lg:grid-cols-[1fr_auto] lg:gap-20">
            <div>
              <SectionTitle
                dark
                id="app-campo"
                eyebrow="L'app per la squadra"
                title="Pensata per chi lavora in cantiere, non in ufficio."
                intro="Se la squadra non la usa, nessun gestionale funziona. Per questo l'app di campo fa poche cose, con pulsanti grandi, e chiude la giornata in meno di un minuto."
              />
              <ul className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2">
                {[
                  ["3 tocchi a fine giornata", "Turno, mezzi, materiali. Gli orari standard sono già compilati."],
                  ["Foto al posto della carta", "DDT e scontrini carburante vengono letti in automatico."],
                  ["Senza campo si salva", "E parte da sola appena il telefono ritrova la rete."],
                  ["Vede solo il suo", "L'operaio non vede costi orari, margini né importi del contratto."],
                ].map(([t, d]) => (
                  <li key={t} className="border-t border-white/15 pt-4">
                    <p className="font-bold text-white">{t}</p>
                    <p className="mt-1 text-ink-300">{d}</p>
                  </li>
                ))}
              </ul>
            </div>
            <PhoneMockup />
          </Container>
        </section>

        {/* RUOLI */}
        <section aria-labelledby="ruoli" className="bg-white">
          <Container className="py-20 sm:py-24">
            <SectionTitle
              id="ruoli"
              eyebrow="Per tutta l'impresa"
              title="Ognuno vede quello che gli serve. Niente di più."
              intro="Un solo strumento per titolare, ufficio e cantiere. Ogni ruolo ha le sue schermate e i suoi permessi."
            />
            <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {roles.map(({ icon: Icon, role, lead, items }) => (
                <li key={role} className="flex flex-col rounded-2xl bg-ink-50 p-6 ring-1 ring-ink-200/70">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-ink-900 text-brand-400">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-lg font-bold text-ink-900">{role}</h3>
                  <p className="mt-1 text-sm font-medium text-ink-600">{lead}</p>
                  <ul className="mt-5 space-y-2.5 border-t border-ink-200 pt-5 text-sm text-ink-700">
                    {items.map((i) => (
                      <li key={i} className="flex gap-2.5">
                        <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                        {i}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </Container>
        </section>

        {/* AFFIDABILITÀ */}
        <section aria-labelledby="affidabilita" className="bg-ink-50">
          <Container className="py-20 sm:py-24">
            <SectionTitle
              id="affidabilita"
              eyebrow="Affidabilità e privacy"
              title="Numeri di cui ti puoi fidare. Regole chiare con i tuoi dipendenti."
            />
            <ul className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {trust.map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <Icon className="h-6 w-6 text-brand-600" aria-hidden="true" />
                  <h3 className="mt-4 text-lg font-bold text-ink-900">{title}</h3>
                  <p className="mt-2 leading-relaxed text-ink-600">{text}</p>
                </li>
              ))}
            </ul>
          </Container>
        </section>

        {/* PREZZI */}
        <section aria-labelledby="prezzi-sintesi" className="bg-white">
          <Container className="py-20 sm:py-24">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <SectionTitle
                id="prezzi-sintesi"
                eyebrow="Prezzi"
                title={`Da ${from} € al mese per tutta l'impresa.`}
                intro={`Canone fisso, IVA esclusa. ${TRIAL_DAYS} giorni di prova con tutte le funzioni, senza carta di credito.`}
              />
              <Link href="/prezzi" className="inline-flex items-center gap-2 rounded-md text-base font-semibold text-brand-700 hover:text-brand-800">
                Confronta i piani <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <ul className="mt-12 grid gap-5 md:grid-cols-3">
              {PLANS.map((p) => (
                <li
                  key={p.id}
                  className={
                    p.highlight
                      ? "rounded-2xl bg-ink-900 p-7 text-white"
                      : "rounded-2xl p-7 text-ink-900 ring-1 ring-ink-200"
                  }
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-lg font-bold">{p.name}</h3>
                    {p.highlight && <span className="rounded-full bg-brand-500 px-2.5 py-0.5 text-xs font-bold text-white">Il più scelto</span>}
                  </div>
                  <p className="mt-4">
                    <span className="tabular text-4xl font-extrabold tracking-tight">{p.monthly} €</span>
                    <span className={p.highlight ? "text-ink-300" : "text-ink-500"}> / mese</span>
                  </p>
                  <p className={p.highlight ? "mt-2 text-sm text-ink-300" : "mt-2 text-sm text-ink-500"}>
                    {p.users}, {p.sites}
                  </p>
                </li>
              ))}
            </ul>
          </Container>
        </section>

        {/* FAQ */}
        <section aria-labelledby="faq" className="bg-ink-50">
          <Container className="grid gap-12 py-20 sm:py-24 lg:grid-cols-[1fr_2fr]">
            <SectionTitle
              id="faq"
              eyebrow="Domande frequenti"
              title="Le domande che ci fanno tutti."
              intro={
                <>
                  Ne hai un&apos;altra? <Link href="/contatti" className="font-semibold text-brand-700 underline underline-offset-2">Scrivici</Link>, risponde una persona.
                </>
              }
            />
            <Faq items={faqs} />
          </Container>
        </section>

        <FinalCta
          title="Prova per 30 giorni su un cantiere vero."
          text="Inserisci un preventivo, dai l'app a una squadra e guarda il cruscotto la sera. Se dopo un mese non ti serve, non paghi niente."
        />
      </main>
      <SiteFooter />
    </div>
  );
}
