# Cantiere Chiaro: architettura e convenzioni

SaaS multi-azienda per imprese edili e di urbanizzazione. Due esperienze:
- **Ufficio e direzione** (`/app/**`, ruoli `admin` e `office`): cruscotto, cantieri, validazioni, anagrafiche, report.
- **App di campo** (`/campo/**`, ruoli `worker` e `foreman`, ma accessibile a tutti): mobile, offline, inserimento in 3 tocchi.

## Stack
- Next.js 16 (App Router, `src/`). **Attenzione**: il file middleware si chiama `src/proxy.ts`. `params`, `searchParams`, `cookies()` sono **Promise** (vanno `await`). Prima di usare API Next poco comuni leggi `node_modules/next/dist/docs/`.
- React 19, Tailwind CSS v4 (tema in `src/app/globals.css`: colori `ink-*`, `brand-*`, `ok`, `warn`, `bad`).
- Supabase (Postgres + Auth + Storage). Progetto: `sdmhgshqdimnjcfcxrhu` (eu-central-1). Tipi: `src/lib/supabase/database.types.ts`.
- Librerie già installate (NON installarne altre): `@supabase/ssr`, `@supabase/supabase-js`, `lucide-react`, `recharts`, `@react-pdf/renderer`, `idb`, `zod`, `clsx`, `fast-xml-parser`, `stripe`, `@anthropic-ai/sdk`, `qrcode`.

## Helper esistenti (usali)
- `@/lib/supabase/server` → `createClient()` (async) per Server Components / Server Actions / Route Handlers.
- `@/lib/supabase/client` → `createClient()` per Client Components.
- `@/lib/auth` → `requireSession()`, `requireOffice()`, `requireAdmin()`, `getSession()`; `Session` contiene `profile`, `company`, `employeeId`, `role`, `isOffice`, `isManager`, `isAdmin`.
- `@/lib/format` → `fmtEur`, `fmtEur2`, `fmtNum`, `fmtPct`, `fmtHours`, `fmtDate`, `fmtDateShort`, `fmtDateTime`, `todayISO`, `addDaysISO`.
- `@/lib/labels` → etichette italiane (categorie costo, stati, ruoli, ecc.) e `APP_NAME`.
- `@/lib/kpi` → tipo `SiteKpis` restituito da `rpc('site_kpis', { p_site })` e `rpc('company_dashboard')` (array).
- `@/components/ui` → `Button`, `ButtonLink`, `Card`, `CardHeader`, `PageHeader`, `Input`, `Textarea`, `Select`, `Field`, `Label`, `Badge`, `StatusBadge`, `TrafficDot`, `ProgressBar`, `Stat`, `EmptyState`, `Table`/`Th`/`Td`, `Alert`, `cx`.

## Modello dati (vedi `supabase/migrations/*.sql`)
Tutte le tabelle hanno `company_id`: un trigger lo imposta da solo dall'utente collegato (nei tipi TS è obbligatorio: passa `session.company.id`).
- Anagrafiche: `employees`, `vehicles`, `cost_rates` (costi orari storicizzati, solo ufficio), `clients`, `suppliers`, `materials`.
- Cantieri: `sites`, `site_financials` (importo contratto, solo ufficio), `site_phases` (con `progress_pct`), `site_budget_lines` (per fase e categoria: `revenue` = ricavo della fase, le altre = costo previsto; solo ufficio).
- Campo: `timesheets` (ore calcolate in automatico), `equipment_usage`, `material_usage`, `expenses` (ddt/fuel/invoice/receipt/other, con `photo_path`, `ocr`, `linked_invoice_id`), `photos`, `site_events` (giornale e segnalazioni), `variations`, `waste_transfers`, `deliveries`, `assignments` (planning).
- Altro: `deadlines`, `documents`, `sal_reports`, `audit_log`, `companies` (soglie semaforo, orari standard, piano abbonamento).
- `status` delle registrazioni: `pending` → `approved`/`rejected`. Chi non è ufficio inserisce sempre `pending` (forzato da trigger). Record validati non modificabili da operai.
- `client_uuid` (unique per azienda): idempotenza degli invii offline. Su conflitto, considerare l'invio già riuscito.

## Funzioni RPC
`create_company`, `my_employee_id`, `site_kpis(p_site)`, `company_dashboard(p_include_closed)`, `site_actual_costs(p_site, p_to)`, `site_daily_costs(p_site, p_days)`, `site_timeline(p_site, p_limit)`, `approve_entries(p_table, p_ids, p_status)`.
Le funzioni economiche funzionano solo per `admin`/`office` (altrimenti errore).

## Storage
Bucket privato `files`. Percorso obbligatorio: `<company_id>/<area>/<uuid>.<ext>` (es. `.../expenses/…jpg`, `.../photos/…jpg`, `.../documents/…pdf`). Per mostrare un file: `createSignedUrl(path, 3600)`.

## Account utenti
Edge Function `admin-users` (già pubblicata): `supabase.functions.invoke('admin-users', { body: { action: 'create', full_name, role, password, email? | username?, employee_id? } })`. Senza email crea il login interno `username@<slug>.cantiere.local`. Altre azioni: `set_password`, `set_role`, `set_active`. Solo il titolare.
Login: `/login?u=<login>` precompila l'utente (utile per QR code sul badge dell'operaio).

## Utenti demo (password `Demo2026!`)
`titolare@demo-cantieri.it` (admin), `ufficio@demo-cantieri.it` (office), `capo@demo-cantieri.it` (foreman), `operaio@demo-cantieri.it` (worker).

## Regole di stile prodotto
- Tutto in italiano, tono professionale e diretto. Date `gg/mm/aaaa`, euro con formato italiano.
- Ufficio: denso ma leggibile, tabelle chiare, azioni principali in alto a destra.
- Campo: target touch ≥ 48px, testo grande, un'azione per schermata, niente tabelle, funziona offline.
- Mai mostrare costi orari, margini o importi contratto a `worker`/`foreman`.
- Ogni pagina gestisce: stato vuoto, errore, caricamento.
