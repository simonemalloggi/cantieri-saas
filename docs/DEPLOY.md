# Messa in produzione

Ordine consigliato: Supabase, Vercel, dominio, Stripe, Anthropic, checklist finale. Tempo stimato: mezza giornata.

## 1. Supabase

Progetto attuale: `sdmhgshqdimnjcfcxrhu`, regione eu-central-1 (Francoforte). Per la produzione valutare un progetto separato da quello di sviluppo.

1. **Schema**: applicare in ordine i file di `supabase/migrations/` (CLI: `supabase link --project-ref <ref>` poi `supabase db push`).
2. **Edge Function**: pubblicare `supabase/functions/admin-users` (`supabase functions deploy admin-users`).
3. **Dati demo** (solo se si vuole la demo pubblica): eseguire `supabase/seed_demo.sql`. In produzione la demo è usata dalla landing ("Guarda la demo"): valutare un reset periodico dei dati demo.
4. **Authentication > URL Configuration**
   - Site URL: `https://<dominio>` (es. `https://app.cantierechiaro.it`)
   - Redirect URLs: `https://<dominio>/auth/callback`, più eventuali anteprime Vercel (`https://*-<team>.vercel.app/auth/callback`) e `http://localhost:3000/auth/callback` per lo sviluppo.
5. **Authentication > Emails > SMTP Settings**: impostare un SMTP personalizzato (es. Brevo, Postmark, Amazon SES, Aruba) con mittente sul proprio dominio. Il servizio email incluso in Supabase ha limiti molto bassi e non va usato in produzione. Configurare SPF, DKIM e DMARC sul dominio.
6. **Template email**: tradurre in italiano i modelli (conferma registrazione, reimpostazione password, invito).
7. **Authentication > Providers > Email**: attivare "Prevent use of leaked passwords" (protezione password compromesse) e impostare una lunghezza minima di almeno 8 caratteri.
8. **Backup**: verificare il piano (i backup giornalieri richiedono un piano a pagamento; valutare Point in Time Recovery).
9. **Advisors**: aprire Security Advisor e Performance Advisor e risolvere gli avvisi.
10. Annotare: Project URL, chiave publishable (anon), chiave service role (segreta, solo server).

## 2. Vercel

1. Caricare il codice su un repository GitHub privato.
2. Vercel > Add New > Project > importare il repository. Framework: Next.js (rilevato da solo). Nessun comando personalizzato.
3. **Regione delle funzioni**: Settings > Functions > Function Region: `fra1` (Francoforte), vicina al database e coerente con la promessa "dati in UE".
4. **Variabili d'ambiente** (Settings > Environment Variables), prendendo l'elenco da `.env.example`:

| Variabile | Dove si trova | Note |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project Settings > API | |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase > API Keys (publishable) | |
| `NEXT_PUBLIC_APP_URL` | il dominio pubblico, senza barra finale | usato da sitemap, robots, link nelle email |
| `ANTHROPIC_API_KEY` | console.anthropic.com | opzionale |
| `STRIPE_SECRET_KEY` | Stripe > Developers > API keys | opzionale finché non si vende online |
| `STRIPE_WEBHOOK_SECRET` | Stripe > Webhooks > endpoint | |
| `STRIPE_PRICE_STARTER`, `STRIPE_PRICE_PRO`, `STRIPE_PRICE_BUSINESS` | Stripe > Prodotti | ID `price_...` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase > API Keys (secret) | **solo** ambiente Production, mai con prefisso `NEXT_PUBLIC_` |

5. Deploy. Ad ogni push sul ramo principale Vercel pubblica in automatico; gli altri rami producono anteprime.

## 3. Dominio

1. Vercel > Settings > Domains > aggiungere il dominio (es. `cantierechiaro.it` e `www`).
2. Impostare i record DNS indicati da Vercel presso il registrar.
3. Aggiornare `NEXT_PUBLIC_APP_URL` e la Site URL di Supabase con il dominio definitivo, poi rifare il deploy.

## 4. Stripe

1. Completare l'attivazione dell'account (dati aziendali di Digital Point, IBAN).
2. **Prodotti e prezzi** (Catalogo prodotti), IVA esclusa, valuta EUR. Per ogni piano di `src/lib/plans.ts` un prodotto con due prezzi ricorrenti:

| Prodotto | Mensile | Annuale |
| --- | --- | --- |
| Starter | 49 € | 490 € |
| Pro | 119 € | 1.190 € |
| Business | 249 € | 2.490 € |

   Copiare gli ID dei prezzi nelle variabili `STRIPE_PRICE_*` (verificare con chi ha scritto il checkout se servono gli ID mensili, annuali o entrambi).
3. **Imposte**: attivare Stripe Tax o impostare l'aliquota IVA 22% "esclusa dal prezzo"; raccogliere la partita IVA del cliente nel checkout. La fattura elettronica verso SdI va emessa con il proprio gestionale di fatturazione o con un'integrazione dedicata: Stripe da solo non la invia allo SdI.
4. **Webhook**: Developers > Webhooks > Add endpoint
   - URL: `https://<dominio>/api/stripe/webhook`
   - Eventi: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`
   - Copiare il signing secret in `STRIPE_WEBHOOK_SECRET`.
5. **Customer portal** (Settings > Billing > Customer portal): attivare disdetta e cambio piano se l'app lo usa.
6. Provare tutto in modalità test (carta `4242 4242 4242 4242`) prima di passare alle chiavi live. Le chiavi live hanno un webhook separato con un secret diverso.

## 5. Anthropic (lettura DDT e scontrini)

1. Creare l'organizzazione su console.anthropic.com con i dati aziendali e caricare credito o impostare la fatturazione.
2. Creare una chiave API dedicata al progetto e impostarla in `ANTHROPIC_API_KEY` su Vercel.
3. Impostare un limite di spesa mensile nella console.
4. Verificare le condizioni commerciali sul trattamento dei dati e aggiornare di conseguenza la tabella dei sub-responsabili nel DPA (`/dpa`).
5. Senza chiave la funzione si disattiva: l'ufficio inserisce i dati dei documenti a mano.

## 6. Checklist pre-lancio

**Legale**
- [ ] Privacy, termini e DPA verificati da un consulente; rimosso l'avviso di bozza in `src/components/marketing/legal-page.tsx`
- [ ] Completati tutti i segnaposto `[...]`: P.IVA, sede, PEC, email, telefono, foro competente (`src/components/marketing/site.ts` e pagine legali)
- [ ] Doppia casella in registrazione: accettazione termini + approvazione specifica clausole (artt. 1341-1342 c.c.)
- [ ] `docs/PRIVACY-LAVORATORI.md` pronto da consegnare ai clienti
- [ ] Registro dei trattamenti aggiornato (anche come responsabile)

**Tecnica**
- [ ] `npx tsc --noEmit` e `npm run lint` senza errori, `next build` riuscito
- [ ] Registrazione nuova impresa, conferma email, login, logout provati sul dominio vero
- [ ] Email in arrivo in posta in arrivo (non spam) da Gmail, Outlook, Libero
- [ ] App di campo provata su un Android economico e su iPhone, anche in modalità aereo e poi online
- [ ] Un utente `worker` non vede costi né margini (provare anche chiamando le API direttamente)
- [ ] Due imprese di prova: i dati dell'una non si vedono dall'altra
- [ ] Webhook Stripe: acquisto, cambio piano, disdetta aggiornano il piano dell'azienda
- [ ] Pagine pubbliche raggiungibili da non autenticati: `/`, `/prezzi`, `/privacy`, `/termini`, `/dpa`, `/contatti`, `/sitemap.xml`, `/robots.txt`, `/opengraph-image`
- [ ] Anteprima del link su WhatsApp e LinkedIn corretta
- [ ] Backup attivi e un ripristino di prova eseguito

**Commerciale**
- [ ] Dati demo puliti e realistici, cantiere rosso presente
- [ ] Indirizzo email di assistenza attivo e presidiato
- [ ] Listino Stripe uguale a `src/lib/plans.ts`
