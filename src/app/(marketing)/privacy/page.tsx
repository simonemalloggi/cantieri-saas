import type { Metadata } from "next";
import Link from "next/link";
import { APP_NAME } from "@/lib/labels";
import { LegalPage } from "@/components/marketing/legal-page";
import { COMPANY, SITE_URL } from "@/components/marketing/site";

export const metadata: Metadata = {
  title: "Informativa privacy",
  description: `Come ${APP_NAME} tratta i dati personali di clienti, utenti e visitatori del sito.`,
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Informativa privacy"
      intro={
        <p>
          Questa informativa spiega come trattiamo i dati personali quando visiti il sito {SITE_URL}, attivi un account o usi il servizio {APP_NAME} (artt. 13 e 14 del Regolamento UE 2016/679, &quot;GDPR&quot;).
        </p>
      }
    >
      <h2>1. Due ruoli diversi, a seconda dei dati</h2>
      <p>
        <strong>Dati dei clienti e dei visitatori del sito.</strong> Per i dati di chi si registra, acquista un abbonamento o ci contatta (nome, email, telefono, dati di fatturazione, dati di navigazione) il titolare del trattamento è {COMPANY.name}.
      </p>
      <p>
        <strong>Dati inseriti dall&apos;impresa cliente nel gestionale.</strong> Per i dati che l&apos;impresa cliente inserisce o fa inserire ai propri collaboratori (anagrafiche dei dipendenti, ore lavorate, foto di cantiere, documenti, scadenze) il <strong>titolare del trattamento è l&apos;impresa cliente</strong>. {COMPANY.name} li tratta solo per suo conto e secondo le sue istruzioni, come <strong>responsabile del trattamento</strong> ai sensi dell&apos;art. 28 GDPR, sulla base dell&apos;<Link href="/dpa">accordo di nomina a responsabile</Link>. Per questi dati i dipendenti devono rivolgersi in primo luogo al proprio datore di lavoro, che deve fornire loro un&apos;informativa specifica.
      </p>

      <h2>2. Titolare del trattamento</h2>
      <p>
        {COMPANY.name}, P.IVA {COMPANY.vat}, sede in {COMPANY.address}. Email: {COMPANY.email}. PEC: {COMPANY.pec}.
      </p>
      <p>Responsabile della protezione dei dati (DPO): [nominato / non nominato: indicare i contatti se presente].</p>

      <h2>3. Quali dati trattiamo e perché</h2>
      <table>
        <thead>
          <tr>
            <th>Finalità</th>
            <th>Dati</th>
            <th>Base giuridica</th>
            <th>Conservazione</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Creazione e gestione dell&apos;account, erogazione del servizio, assistenza</td>
            <td>Nome, email, telefono, ragione sociale, ruolo, dati di accesso</td>
            <td>Esecuzione del contratto (art. 6.1.b)</td>
            <td>Per la durata del contratto e [12] mesi successivi</td>
          </tr>
          <tr>
            <td>Fatturazione e adempimenti fiscali</td>
            <td>Dati anagrafici e fiscali, storico pagamenti</td>
            <td>Obbligo di legge (art. 6.1.c)</td>
            <td>10 anni</td>
          </tr>
          <tr>
            <td>Sicurezza del servizio e prevenzione abusi</td>
            <td>Log di accesso, indirizzo IP, tipo di dispositivo</td>
            <td>Legittimo interesse (art. 6.1.f)</td>
            <td>[6] mesi</td>
          </tr>
          <tr>
            <td>Risposta a richieste di contatto e demo</td>
            <td>Nome, email, telefono, contenuto della richiesta</td>
            <td>Misure precontrattuali (art. 6.1.b)</td>
            <td>[12] mesi dall&apos;ultimo contatto</td>
          </tr>
          <tr>
            <td>Comunicazioni sul servizio (novità, manutenzioni)</td>
            <td>Email</td>
            <td>Legittimo interesse; puoi opporti in ogni momento</td>
            <td>Fino all&apos;opposizione o alla fine del contratto</td>
          </tr>
        </tbody>
      </table>
      <p>Non vendiamo dati personali e non li usiamo per pubblicità profilata.</p>

      <h2>4. Cookie</h2>
      <p>
        Il sito e l&apos;applicazione usano solo cookie tecnici necessari all&apos;accesso e al funzionamento (sessione di login). Non usiamo cookie di profilazione né strumenti di statistica di terze parti. [Aggiornare questa sezione e prevedere un banner se in futuro si aggiungono strumenti di analisi o marketing.]
      </p>

      <h2>5. A chi comunichiamo i dati</h2>
      <p>I dati sono trattati da personale autorizzato e da fornitori che agiscono come nostri responsabili o sub-responsabili:</p>
      <ul>
        <li>Supabase Inc.: database, autenticazione e archiviazione file, su server nell&apos;Unione Europea (Francoforte, Germania);</li>
        <li>Vercel Inc.: hosting dell&apos;applicazione web;</li>
        <li>Stripe Payments Europe Ltd.: gestione dei pagamenti (non riceviamo né conserviamo i dati completi della carta);</li>
        <li>Anthropic PBC: lettura automatica di DDT e scontrini, solo se la funzione è usata dal cliente;</li>
        <li>[fornitore email transazionali, es. servizio SMTP];</li>
        <li>[commercialista e consulenti, per gli adempimenti fiscali].</li>
      </ul>
      <p>I dati possono essere comunicati alle autorità quando la legge lo richiede.</p>

      <h2>6. Trasferimenti fuori dall&apos;Unione Europea</h2>
      <p>
        Il database e i file restano nell&apos;Unione Europea. Alcuni fornitori (Vercel, Stripe, Anthropic) hanno sede negli Stati Uniti o possono accedere ai dati da lì: in questi casi il trasferimento avviene sulla base del EU-US Data Privacy Framework, ove il fornitore vi aderisca, o delle Clausole Contrattuali Standard approvate dalla Commissione Europea. [Verificare per ogni fornitore lo strumento applicabile alla data di pubblicazione.]
      </p>

      <h2>7. Sicurezza</h2>
      <p>
        Connessioni cifrate (HTTPS), dati separati per impresa con controllo degli accessi a livello di database, password conservate in forma cifrata, copie di sicurezza periodiche, registro delle modifiche ai dati.
      </p>

      <h2>8. I tuoi diritti</h2>
      <p>
        Puoi chiedere accesso, rettifica, cancellazione, limitazione, portabilità dei dati e opporti al trattamento basato sul legittimo interesse (artt. 15-22 GDPR), scrivendo a {COMPANY.email}. Rispondiamo entro 30 giorni. Hai diritto di proporre reclamo al Garante per la protezione dei dati personali (www.garanteprivacy.it).
      </p>
      <p>
        Se sei dipendente di un&apos;impresa che usa {APP_NAME}, per i dati inseriti nel gestionale rivolgiti al tuo datore di lavoro: noi lo aiuteremo a rispondere.
      </p>

      <h2>9. Modifiche</h2>
      <p>Possiamo aggiornare questa informativa. La data in alto indica l&apos;ultima versione; le modifiche importanti saranno comunicate ai clienti via email.</p>
    </LegalPage>
  );
}
