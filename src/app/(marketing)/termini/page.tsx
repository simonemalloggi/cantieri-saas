import type { Metadata } from "next";
import Link from "next/link";
import { APP_NAME } from "@/lib/labels";
import { TRIAL_DAYS } from "@/lib/plans";
import { LegalPage } from "@/components/marketing/legal-page";
import { COMPANY } from "@/components/marketing/site";

export const metadata: Metadata = {
  title: "Termini di servizio",
  description: `Condizioni generali di abbonamento al servizio ${APP_NAME} per imprese.`,
  alternates: { canonical: "/termini" },
};

export default function TerminiPage() {
  return (
    <LegalPage
      title="Termini di servizio"
      intro={
        <p>
          Condizioni generali che regolano l&apos;abbonamento al servizio {APP_NAME} tra {COMPANY.name}, P.IVA {COMPANY.vat}, sede in {COMPANY.address} (&quot;Fornitore&quot;) e l&apos;impresa che si registra (&quot;Cliente&quot;).
        </p>
      }
    >
      <h2>1. Chi può abbonarsi</h2>
      <p>
        Il servizio è riservato a imprese, professionisti ed enti che agiscono nell&apos;ambito della propria attività. Non si applicano le norme del Codice del Consumo. Chi si registra dichiara di avere il potere di vincolare il Cliente.
      </p>

      <h2>2. Oggetto</h2>
      <p>
        Il Fornitore mette a disposizione, in modalità software as a service via internet, un gestionale per cantieri: registrazione di ore, mezzi, materiali e documenti, controllo di costi e avanzamento, report e funzioni accessorie, nella versione disponibile di volta in volta e secondo il piano scelto (vedi <Link href="/prezzi">Prezzi</Link>). Il servizio non comprende consulenza contabile, fiscale, del lavoro o sulla sicurezza: i calcoli e i documenti prodotti sono strumenti di supporto che il Cliente deve verificare.
      </p>

      <h2>3. Account e utenti</h2>
      <ul>
        <li>Il Cliente crea gli account per i propri collaboratori ed è responsabile del loro uso e della custodia delle credenziali.</li>
        <li>Il Cliente comunica senza ritardo usi non autorizzati di cui venga a conoscenza.</li>
        <li>È vietato usare il servizio per scopi illeciti, tentare di accedere a dati di altri clienti, o rivendere il servizio senza accordo scritto.</li>
      </ul>

      <h2>4. Prova gratuita</h2>
      <p>
        Alla registrazione il Cliente ha {TRIAL_DAYS} giorni di prova gratuita, senza obbligo di acquisto e senza inserire dati di pagamento. Durante la prova il servizio è fornito &quot;così com&apos;è&quot;, senza livelli di servizio garantiti. Al termine, se il Cliente non attiva un abbonamento, l&apos;accesso viene sospeso e i dati restano disponibili per l&apos;esportazione per [30] giorni, poi vengono cancellati.
      </p>

      <h2>5. Abbonamento, prezzi e pagamento</h2>
      <ul>
        <li>L&apos;abbonamento è mensile o annuale, al prezzo indicato al momento dell&apos;acquisto, IVA esclusa.</li>
        <li>Il pagamento è anticipato, tramite carta o altri metodi offerti da Stripe. Per ogni pagamento è emessa fattura elettronica.</li>
        <li>In caso di mancato pagamento, il Fornitore può sospendere il servizio dopo un preavviso di [15] giorni via email. I dati non vengono cancellati durante la sospensione.</li>
        <li>Il Fornitore può modificare i prezzi con preavviso di almeno [60] giorni; la modifica vale dal rinnovo successivo e il Cliente può disdire prima che diventi efficace.</li>
        <li>Il passaggio a un piano superiore è immediato, con addebito della differenza per il periodo residuo. Il passaggio a un piano inferiore vale dal rinnovo successivo.</li>
      </ul>

      <h2>6. Rinnovo e disdetta</h2>
      <ul>
        <li>L&apos;abbonamento si rinnova automaticamente per un periodo uguale, salvo disdetta.</li>
        <li>Il Cliente può disdire in ogni momento dalle impostazioni dell&apos;account o scrivendo a {COMPANY.email}. La disdetta ha effetto alla fine del periodo già pagato; non sono previsti rimborsi per periodi parziali, salvo quanto previsto all&apos;art. 8.</li>
        <li>Il Fornitore può recedere con preavviso di [90] giorni, rimborsando la quota di canone pagata e non goduta.</li>
        <li>Il Fornitore può risolvere il contratto con effetto immediato in caso di violazione grave dell&apos;art. 3.</li>
      </ul>

      <h2>7. Livelli di servizio</h2>
      <ul>
        <li><strong>Disponibilità:</strong> obiettivo del 99,5% su base mensile, escluse le manutenzioni programmate comunicate con almeno 48 ore di anticipo e svolte preferibilmente in orario serale o festivo.</li>
        <li><strong>Copie di sicurezza:</strong> backup automatici giornalieri del database, conservati per almeno [7] giorni.</li>
        <li><strong>Assistenza:</strong> via email nei giorni lavorativi, ore [9-18]. Presa in carico entro 1 giorno lavorativo; per i piani con supporto prioritario entro [4] ore lavorative.</li>
        <li><strong>Funzionamento offline:</strong> l&apos;app di campo conserva sul dispositivo le registrazioni fatte senza rete e le invia alla prima connessione. Il Fornitore non risponde di dati persi per cancellazione dei dati del browser, smarrimento o guasto del dispositivo prima dell&apos;invio.</li>
      </ul>

      <h2>8. Malfunzionamenti</h2>
      <p>
        Se la disponibilità mensile scende sotto il 99,5% per cause imputabili al Fornitore, il Cliente può chiedere entro 30 giorni un credito pari al [10]% del canone mensile per ogni punto percentuale sotto l&apos;obiettivo, fino al [50]% del canone del mese. Questo credito è l&apos;unico rimedio per l&apos;indisponibilità del servizio, salvo dolo o colpa grave.
      </p>

      <h2>9. Proprietà dei dati ed esportazione</h2>
      <ul>
        <li>I dati inseriti dal Cliente restano di proprietà del Cliente. Il Fornitore li usa solo per erogare il servizio, come responsabile del trattamento secondo l&apos;<Link href="/dpa">accordo di nomina (DPA)</Link>, che è parte integrante di questi termini.</li>
        <li>Il Cliente può esportare in ogni momento i propri dati in formati di uso comune (CSV o Excel per i dati, PDF per i report, file originali per foto e documenti).</li>
        <li>Alla cessazione del contratto i dati restano esportabili per [30] giorni; poi vengono cancellati, anche dalle copie di sicurezza entro i successivi [30] giorni, salvo obblighi di legge.</li>
        <li>Il Fornitore può usare dati aggregati e anonimi, che non permettono di identificare il Cliente né le persone, per migliorare il servizio.</li>
      </ul>

      <h2>10. Proprietà del software</h2>
      <p>
        Il software, il marchio e i contenuti del servizio restano di proprietà del Fornitore. Il Cliente riceve un diritto d&apos;uso non esclusivo e non trasferibile per la durata dell&apos;abbonamento.
      </p>

      <h2>11. Limitazione di responsabilità</h2>
      <ul>
        <li>Il Fornitore risponde dei danni diretti causati da inadempimento, entro un importo massimo pari ai canoni pagati dal Cliente nei 12 mesi precedenti l&apos;evento.</li>
        <li>Il Fornitore non risponde di danni indiretti, mancato guadagno, perdita di commesse, né di decisioni prese dal Cliente sulla base dei dati e delle previsioni del gestionale, che dipendono dalla correttezza dei dati inseriti.</li>
        <li>Le limitazioni non si applicano in caso di dolo o colpa grave (art. 1229 c.c.).</li>
        <li>Il Fornitore non risponde di interruzioni dovute a cause di forza maggiore o a malfunzionamenti di reti e servizi di terzi fuori dal suo controllo.</li>
      </ul>

      <h2>12. Modifiche ai termini</h2>
      <p>
        Il Fornitore può modificare questi termini comunicandolo via email con almeno 30 giorni di anticipo. Se il Cliente non accetta, può disdire prima dell&apos;entrata in vigore senza penali.
      </p>

      <h2>13. Legge applicabile e foro competente</h2>
      <p>
        Questi termini sono regolati dalla legge italiana. Per ogni controversia è competente in via esclusiva il Foro di [da definire].
      </p>

      <h2>14. Clausole da approvare specificamente</h2>
      <p>
        Ai sensi degli artt. 1341 e 1342 c.c. il Cliente approva specificamente gli articoli 5 (sospensione per mancato pagamento, modifiche di prezzo), 6 (rinnovo automatico, recesso), 8 (limite del rimedio), 11 (limitazione di responsabilità), 12 (modifiche) e 13 (foro competente). [Prevedere in fase di registrazione una seconda casella di accettazione specifica.]
      </p>
    </LegalPage>
  );
}
