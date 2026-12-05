import type { Metadata } from "next";
import { APP_NAME } from "@/lib/labels";
import { LegalPage } from "@/components/marketing/legal-page";
import { COMPANY } from "@/components/marketing/site";

export const metadata: Metadata = {
  title: "Accordo di nomina a responsabile del trattamento",
  description: `Accordo ex art. 28 GDPR tra l'impresa cliente e il fornitore di ${APP_NAME}, con l'elenco dei sub-responsabili.`,
  alternates: { canonical: "/dpa" },
};

const subs = [
  ["Supabase Inc.", "Database, autenticazione, archiviazione file, funzioni server", "Unione Europea (AWS eu-central-1, Francoforte)", "Non previsto per i dati a riposo; accesso per assistenza secondo DPA Supabase con SCC"],
  ["Vercel Inc.", "Hosting ed esecuzione dell'applicazione web", "Rete globale, funzioni in regione [UE da configurare]", "EU-US Data Privacy Framework / SCC"],
  ["Anthropic PBC", "Lettura automatica di DDT e scontrini (opzionale, solo se usata)", "Stati Uniti", "SCC; i dati inviati non sono usati per addestrare i modelli [verificare condizioni commerciali vigenti]"],
  ["Stripe Payments Europe Ltd.", "Pagamento dell'abbonamento (solo dati del Cliente, non dei dipendenti)", "Unione Europea / Stati Uniti", "EU-US Data Privacy Framework / SCC"],
  ["[Fornitore SMTP]", "Invio di email di servizio (inviti, reimpostazione password)", "[da definire]", "[da definire]"],
];

export default function DpaPage() {
  return (
    <LegalPage
      title="Accordo di nomina a responsabile del trattamento"
      intro={
        <p>
          Accordo ai sensi dell&apos;art. 28 del Regolamento UE 2016/679 (&quot;GDPR&quot;) tra l&apos;impresa che sottoscrive l&apos;abbonamento a {APP_NAME} (&quot;Titolare&quot; o &quot;Cliente&quot;) e {COMPANY.name}, P.IVA {COMPANY.vat}, sede in {COMPANY.address} (&quot;Responsabile&quot;). L&apos;accordo è parte integrante dei Termini di servizio e si intende accettato con l&apos;attivazione dell&apos;abbonamento. [Valutare se far firmare anche una copia in PDF ai clienti che lo richiedono.]
        </p>
      }
    >
      <h2>1. Oggetto e durata</h2>
      <p>
        Il Titolare nomina il Responsabile per i trattamenti necessari a fornire il servizio {APP_NAME}. La nomina dura quanto il contratto di abbonamento e cessa con esso, fatti salvi gli obblighi di restituzione e cancellazione dell&apos;art. 10.
      </p>

      <h2>2. Natura, finalità e oggetto del trattamento</h2>
      <ul>
        <li><strong>Natura:</strong> raccolta, registrazione, conservazione, consultazione, elaborazione, estrazione, cancellazione, mediante il software in cloud.</li>
        <li><strong>Finalità:</strong> consentire al Titolare la gestione tecnica ed economica dei cantieri: registrazione di ore, mezzi, materiali, documenti, foto e scadenze; calcolo di costi e avanzamento; produzione di report.</li>
        <li><strong>Interessati:</strong> dipendenti e collaboratori del Titolare; referenti di clienti, fornitori e subappaltatori del Titolare.</li>
        <li>
          <strong>Categorie di dati:</strong> dati anagrafici e di contatto; credenziali di accesso; ruolo e mansione; ore lavorate e presenze in cantiere; costo orario (visibile solo a titolare e ufficio); scadenze di formazione, abilitazioni e visite mediche (solo data di scadenza ed esito di idoneità, non diagnosi); foto di cantiere; documenti di trasporto e fiscali.
        </li>
        <li><strong>Dati non trattati:</strong> il servizio non raccoglie la posizione geografica dei dispositivi e non è progettato per categorie particolari di dati (art. 9). Il Titolare si impegna a non caricare certificati medici o documenti con dati sanitari.</li>
      </ul>

      <h2>3. Istruzioni del Titolare</h2>
      <p>
        Il Responsabile tratta i dati solo su istruzione documentata del Titolare, che sono costituite da questo accordo, dai Termini di servizio e dall&apos;uso delle funzioni del software. Se un&apos;istruzione appare in contrasto con la normativa, il Responsabile ne informa subito il Titolare.
      </p>

      <h2>4. Riservatezza</h2>
      <p>
        Il Responsabile autorizza al trattamento solo persone che ne hanno necessità per fornire il servizio o l&apos;assistenza, vincolate alla riservatezza. L&apos;accesso ai dati del Cliente per assistenza avviene solo su sua richiesta o per risolvere malfunzionamenti.
      </p>

      <h2>5. Misure di sicurezza (art. 32)</h2>
      <ul>
        <li>Cifratura delle connessioni (TLS) e dei dati a riposo presso il fornitore di hosting.</li>
        <li>Separazione dei dati di ogni Cliente con regole di accesso a livello di database (row level security).</li>
        <li>Accessi personali con password cifrate e controllo delle password compromesse; ruoli con permessi differenziati.</li>
        <li>Registro delle modifiche ai dati (chi, quando, cosa).</li>
        <li>Backup automatici giornalieri; archiviazione dei file in spazio privato con link temporanei.</li>
        <li>Aggiornamento periodico dei componenti software e verifica delle vulnerabilità note.</li>
      </ul>

      <h2>6. Sub-responsabili</h2>
      <p>
        Il Titolare autorizza in via generale il Responsabile a ricorrere ai sub-responsabili elencati sotto. Il Responsabile impone loro obblighi di protezione equivalenti a questo accordo e comunica via email, con almeno 30 giorni di anticipo, ogni aggiunta o sostituzione: il Titolare può opporsi per motivi legittimi e, in mancanza di soluzione, recedere senza penali.
      </p>
      <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Sub-responsabile</th>
              <th>Attività</th>
              <th>Luogo del trattamento</th>
              <th>Garanzie per trasferimenti extra UE</th>
            </tr>
          </thead>
          <tbody>
            {subs.map(([a, b, c, d]) => (
              <tr key={a}>
                <td>{a}</td>
                <td>{b}</td>
                <td>{c}</td>
                <td>{d}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        La lettura automatica dei documenti tramite Anthropic è facoltativa: se il Titolare non la usa (o se la chiave non è configurata) le immagini non vengono inviate a questo sub-responsabile. Le immagini inviate contengono documenti commerciali (DDT, scontrini) e non sono destinate a contenere dati di persone fisiche diversi da quelli eventualmente stampati sul documento.
      </p>

      <h2>7. Assistenza al Titolare</h2>
      <ul>
        <li>Il Responsabile aiuta il Titolare, con le funzioni del software e su richiesta, a rispondere alle richieste degli interessati (accesso, rettifica, cancellazione, portabilità).</li>
        <li>Fornisce le informazioni utili per la valutazione d&apos;impatto, ove il Titolare la ritenga necessaria.</li>
        <li>Se riceve direttamente una richiesta di un interessato, la inoltra al Titolare senza rispondere nel merito.</li>
      </ul>

      <h2>8. Violazioni di dati</h2>
      <p>
        Il Responsabile informa il Titolare senza ingiustificato ritardo, e comunque entro 48 ore da quando ne viene a conoscenza, di ogni violazione dei dati personali che lo riguardi, indicando natura, categorie e numero approssimativo di interessati, conseguenze probabili e misure adottate, per consentire al Titolare la notifica al Garante entro 72 ore.
      </p>

      <h2>9. Verifiche</h2>
      <p>
        Il Responsabile mette a disposizione le informazioni necessarie a dimostrare il rispetto di questo accordo. Il Titolare può svolgere verifiche, anche tramite un incaricato vincolato alla riservatezza, con preavviso di almeno 30 giorni, non più di una volta l&apos;anno salvo violazioni, a proprie spese.
      </p>

      <h2>10. Fine del trattamento</h2>
      <p>
        Alla cessazione del contratto il Titolare può esportare i dati per [30] giorni. Trascorso il termine il Responsabile cancella i dati, anche dalle copie di sicurezza entro i successivi [30] giorni, salvo obblighi di conservazione previsti dalla legge, e su richiesta ne dà conferma scritta.
      </p>

      <h2>11. Responsabilità del Titolare</h2>
      <p>
        Il Titolare garantisce di avere una base giuridica per i trattamenti, di aver fornito ai propri dipendenti l&apos;informativa (art. 13) e di rispettare la disciplina sui controlli a distanza (art. 4 L. 300/1970). Il servizio non geolocalizza i lavoratori; se il Titolare usa i dati raccolti per finalità ulteriori rispetto alla gestione dei cantieri, ne risponde in via esclusiva.
      </p>

      <h2>12. Contatti</h2>
      <p>Per questioni relative alla protezione dei dati: {COMPANY.email}, PEC {COMPANY.pec}.</p>
    </LegalPage>
  );
}
