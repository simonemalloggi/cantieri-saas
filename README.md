# Cantiere Chiaro

Gestionale in cloud per imprese edili e di urbanizzazione / movimento terra (5-80 dipendenti). Nome provvisorio: si cambia in un punto solo, la costante `APP_NAME` in `src/lib/labels.ts`.

- **Titolare**: cruscotto con tutti i cantieri, semafori su costi e tempi, costo previsto a finire e margine previsto confrontati col preventivo diviso in fasi.
- **Ufficio**: validazione delle registrazioni, import fatture elettroniche abbinate ai DDT, SAL e relazione finale in PDF, export ore per il consulente, planning di squadre e mezzi, scadenzario, conferimenti terre e rifiuti.
- **Squadra (capocantiere e operai)**: app web dal telefono, anche offline. Turno, mezzi e materiali in 3 tocchi; foto di DDT e scontrini letti in automatico; foto di avanzamento e segnalazioni.

Prova gratuita 30 giorni senza carta. Prezzi in `src/lib/plans.ts` (IVA esclusa).

## Stack

- Next.js 16 (App Router, cartella `src/`), React 19, TypeScript
- Tailwind CSS v4 (tema in `src/app/globals.css`)
- Supabase: Postgres, Auth, Storage, Edge Functions (regione UE, Francoforte)
- Stripe (abbonamenti), Anthropic (lettura DDT e scontrini, opzionale)
- Librerie: `@supabase/ssr`, `lucide-react`, `recharts`, `@react-pdf/renderer`, `idb`, `zod`, `fast-xml-parser`, `qrcode`

Attenzione: in Next.js 16 il middleware si chiama `src/proxy.ts`; `params`, `searchParams` e `cookies()` sono Promise. La documentazione della versione installata è in `node_modules/next/dist/docs/`.

## Avvio in locale

Serve Node.js 20 o successivo.

```bash
npm install
cp .env.example .env.local   # poi compila i valori
npm run dev                  # http://localhost:3000
```

Variabili minime per partire: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`. Senza `ANTHROPIC_API_KEY` i documenti si inseriscono a mano; senza le chiavi Stripe la vendita online resta spenta.

Controlli prima di consegnare codice:

```bash
npx tsc --noEmit
npm run lint
```

## Struttura delle cartelle

```
src/
  proxy.ts                  sessione e protezione delle aree riservate
  app/
    page.tsx                landing pubblica
    (marketing)/            prezzi, privacy, termini, dpa, contatti (header e footer comuni)
    (auth)/                 login, registrazione, creazione azienda
    app/**                  area ufficio e direzione (ruoli admin, office)
    campo/**                app di campo per il telefono (worker, foreman), offline
    auth/                   callback e logout Supabase
    api/                    route handler (es. webhook Stripe)
    sitemap.ts, robots.ts, opengraph-image.tsx, not-found.tsx, error.tsx
  components/
    ui/                     componenti base (Button, Card, Table, Badge, TrafficDot...)
    shell/                  navigazione dell'area ufficio
    marketing/              componenti del sito pubblico
  lib/
    supabase/               client server, client browser, proxy, tipi del database
    auth.ts                 requireSession, requireOffice, requireAdmin
    format.ts, labels.ts, kpi.ts, plans.ts
supabase/
  migrations/               schema, sicurezza (RLS), funzioni, permessi
  functions/admin-users/    creazione utenti e gestione ruoli
  seed_demo.sql             azienda e dati demo
docs/
  ARCHITETTURA.md           convenzioni, modello dati, RPC: leggerlo prima di scrivere codice
  DEPLOY.md                 messa in produzione
  VENDITA.md                posizionamento, script demo, pilota
  PRIVACY-LAVORATORI.md     modello di informativa per i dipendenti dei clienti
```

Regole principali (dettagli in `docs/ARCHITETTURA.md`): ogni tabella ha `company_id`; le registrazioni di chi non è ufficio nascono `pending` e vanno validate; operai e capicantiere non vedono mai costi orari, margini o importi di contratto; l'app di campo ha pulsanti da almeno 48 px e funziona offline.

## Database

- Le migrazioni sono in `supabase/migrations/` (in ordine numerico). Si applicano con la CLI Supabase (`supabase db push`) o dall'editor SQL del progetto.
- I tipi TypeScript sono in `src/lib/supabase/database.types.ts`: rigenerarli dopo ogni modifica allo schema.
- Dati demo: eseguire `supabase/seed_demo.sql` nell'editor SQL. Crea l'azienda "Demo Movimento Terra srl" con 4 cantieri, squadra, mezzi e registrazioni. Per rigenerarla eliminare prima l'azienda con slug `demo` e i 4 utenti demo.

## Utenti demo

Password per tutti: `Demo2026!`

| Utente | Ruolo | Cosa vede |
| --- | --- | --- |
| titolare@demo-cantieri.it | Titolare (admin) | Tutto, compresi costi e margini |
| ufficio@demo-cantieri.it | Ufficio (office) | Validazioni, fatture, report, anagrafiche |
| capo@demo-cantieri.it | Capocantiere (foreman) | App di campo, squadra, avanzamento |
| operaio@demo-cantieri.it | Operaio (worker) | App di campo |

## Deploy

Vercel + Supabase + Stripe: tutti i passi e la checklist pre-lancio sono in [`docs/DEPLOY.md`](docs/DEPLOY.md).
