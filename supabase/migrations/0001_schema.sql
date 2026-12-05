-- =====================================================================
-- Cantieri SaaS: schema multi-azienda
-- Ruoli: admin (titolare), office (ufficio), foreman (capocantiere), worker (operaio)
-- Ogni tabella operativa ha company_id. RLS su tutto.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Aziende e profili ----------
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  vat_number text,
  address text,
  slug text unique,
  plan text not null default 'trial' check (plan in ('trial','starter','pro','business','cancelled')),
  trial_ends_at timestamptz default (now() + interval '30 days'),
  stripe_customer_id text,
  stripe_subscription_id text,
  -- soglie semaforo in percentuale di scostamento sul costo
  threshold_warning numeric not null default 5,
  threshold_critical numeric not null default 10,
  default_start_time time not null default '07:30',
  default_end_time time not null default '17:00',
  default_break_minutes int not null default 60,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  full_name text not null,
  role text not null default 'worker' check (role in ('admin','office','foreman','worker')),
  phone text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.profiles(company_id);

-- ---------- Helper di sicurezza ----------
create or replace function public.auth_company_id() returns uuid
language sql stable security definer set search_path = public as $$
  select company_id from public.profiles where id = auth.uid() and active
$$;

create or replace function public.auth_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active
$$;

create or replace function public.is_office() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('admin','office') from public.profiles where id = auth.uid() and active), false)
$$;

create or replace function public.is_manager() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('admin','office','foreman') from public.profiles where id = auth.uid() and active), false)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid() and active), false)
$$;

-- ---------- Anagrafiche ----------
create table public.employees (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  profile_id uuid unique references public.profiles(id) on delete set null,
  full_name text not null,
  job_title text,           -- es. operatore escavatore, autista, manovale
  phone text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.employees(company_id);

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,       -- es. Escavatore CAT 320
  plate text,
  kind text not null default 'machine' check (kind in ('machine','truck','van','car','equipment')),
  ownership text not null default 'owned' check (ownership in ('owned','rented','leasing')),
  fuel text default 'diesel',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.vehicles(company_id);

-- Costi orari separati: visibili solo a ufficio/direzione
create table public.cost_rates (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  employee_id uuid references public.employees(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete cascade,
  hourly_cost numeric(10,2) not null check (hourly_cost >= 0),
  valid_from date not null default current_date,
  created_at timestamptz not null default now(),
  check ((employee_id is not null) <> (vehicle_id is not null))
);
create index on public.cost_rates(company_id);
create index on public.cost_rates(employee_id, valid_from);
create index on public.cost_rates(vehicle_id, valid_from);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  vat_number text, email text, phone text, address text,
  created_at timestamptz not null default now()
);
create index on public.clients(company_id);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  vat_number text, email text, phone text,
  category text,  -- materiali, noli, carburante, subappalto, discarica
  created_at timestamptz not null default now()
);
create index on public.suppliers(company_id);
create index on public.suppliers(company_id, vat_number);

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  unit text not null default 'pz',  -- m3, t, m, pz, sacchi
  default_price numeric(12,2),
  favorite boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.materials(company_id);

-- ---------- Cantieri ----------
create table public.sites (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  code text,
  name text not null,
  client_id uuid references public.clients(id) on delete set null,
  address text,
  lat double precision, lng double precision,
  status text not null default 'active' check (status in ('planned','active','suspended','closed')),
  start_date date,
  planned_end_date date,
  actual_end_date date,
  foreman_id uuid references public.profiles(id) on delete set null,
  description text,
  created_at timestamptz not null default now()
);
create index on public.sites(company_id, status);

-- Dati economici del cantiere: solo ufficio/direzione
create table public.site_financials (
  site_id uuid primary key references public.sites(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  contract_value numeric(14,2) not null default 0,
  notes text
);

create table public.site_phases (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  name text not null,
  sort int not null default 0,
  planned_start date, planned_end date,
  progress_pct numeric(5,2) not null default 0 check (progress_pct between 0 and 100),
  progress_updated_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.site_phases(site_id);

-- Budget per fase e categoria di costo + ricavo per fase (peso avanzamento)
create table public.site_budget_lines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  phase_id uuid references public.site_phases(id) on delete cascade,
  category text not null check (category in ('revenue','labor','equipment','fuel','materials','rentals','subcontract','disposal','other')),
  amount numeric(14,2) not null default 0,
  description text
);
create index on public.site_budget_lines(site_id);

-- Planning: chi va dove
create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  work_date date not null,
  employee_id uuid references public.employees(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete cascade,
  notes text,
  created_at timestamptz not null default now(),
  check (employee_id is not null or vehicle_id is not null)
);
create index on public.assignments(company_id, work_date);

-- ---------- Registrazioni dal cantiere ----------
-- status: pending (da validare) / approved / rejected
-- client_uuid: idempotenza invii offline

create table public.timesheets (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  phase_id uuid references public.site_phases(id) on delete set null,
  employee_id uuid not null references public.employees(id) on delete cascade,
  work_date date not null,
  start_time time not null,
  end_time time not null,
  break_minutes int not null default 0 check (break_minutes >= 0),
  hours numeric(5,2) generated always as (
    greatest(0, round(((extract(epoch from (end_time - start_time)) / 60.0 - break_minutes) / 60.0)::numeric, 2))
  ) stored,
  notes text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  approved_by uuid references public.profiles(id) on delete set null,
  client_uuid uuid,
  created_at timestamptz not null default now(),
  unique (company_id, client_uuid),
  check (end_time > start_time)
);
create index on public.timesheets(site_id, work_date);
create index on public.timesheets(company_id, status);
create index on public.timesheets(employee_id, work_date);

create table public.equipment_usage (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  phase_id uuid references public.site_phases(id) on delete set null,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  employee_id uuid references public.employees(id) on delete set null,
  work_date date not null,
  hours numeric(5,2) not null check (hours >= 0 and hours <= 24),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  client_uuid uuid,
  created_at timestamptz not null default now(),
  unique (company_id, client_uuid)
);
create index on public.equipment_usage(site_id, work_date);

create table public.material_usage (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  phase_id uuid references public.site_phases(id) on delete set null,
  material_id uuid references public.materials(id) on delete set null,
  description text,
  quantity numeric(12,3) not null check (quantity > 0),
  unit text,
  unit_price numeric(12,2), -- se nullo si usa il prezzo di listino del materiale
  work_date date not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  client_uuid uuid,
  created_at timestamptz not null default now(),
  unique (company_id, client_uuid),
  check (material_id is not null or description is not null)
);
create index on public.material_usage(site_id, work_date);

-- Spese con documento: DDT, carburante, fattura, altro
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  site_id uuid references public.sites(id) on delete cascade,
  phase_id uuid references public.site_phases(id) on delete set null,
  kind text not null check (kind in ('ddt','fuel','invoice','receipt','other')),
  category text not null default 'materials' check (category in ('labor','equipment','fuel','materials','rentals','subcontract','disposal','other')),
  supplier_id uuid references public.suppliers(id) on delete set null,
  supplier_name text,
  doc_number text,
  doc_date date,
  amount numeric(14,2),     -- imponibile; il DDT spesso non ha importo
  liters numeric(10,2),
  vehicle_id uuid references public.vehicles(id) on delete set null,
  description text,
  photo_path text,
  ocr jsonb,
  ocr_status text default 'none' check (ocr_status in ('none','pending','done','failed')),
  linked_invoice_id uuid references public.expenses(id) on delete set null, -- DDT -> fattura
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  approved_by uuid references public.profiles(id) on delete set null,
  client_uuid uuid,
  created_at timestamptz not null default now(),
  unique (company_id, client_uuid)
);
create index on public.expenses(site_id, doc_date);
create index on public.expenses(company_id, status);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  phase_id uuid references public.site_phases(id) on delete set null,
  path text not null,
  caption text,
  taken_at timestamptz not null default now(),
  include_in_report boolean not null default true,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  client_uuid uuid,
  created_at timestamptz not null default now(),
  unique (company_id, client_uuid)
);
create index on public.photos(site_id, taken_at);

-- Giornale dei lavori / segnalazioni / eventi
create table public.site_events (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  kind text not null default 'note' check (kind in ('note','issue','delivery','weather','milestone','inspection','progress')),
  title text not null,
  body text,
  resolved boolean not null default false,
  event_date date not null default current_date,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  client_uuid uuid,
  created_at timestamptz not null default now(),
  unique (company_id, client_uuid)
);
create index on public.site_events(site_id, created_at);

-- Varianti e lavori extra
create table public.variations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  title text not null,
  description text,
  amount numeric(14,2) not null default 0,
  status text not null default 'proposed' check (status in ('proposed','approved','invoiced','rejected')),
  requested_by text,
  sal_id uuid,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  client_uuid uuid,
  created_at timestamptz not null default now(),
  unique (company_id, client_uuid)
);
create index on public.variations(site_id);

-- Ordini e consegne attese
create table public.deliveries (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  supplier_id uuid references public.suppliers(id) on delete set null,
  description text not null,
  expected_date date,
  delivered_date date,
  status text not null default 'ordered' check (status in ('ordered','delivered','late','cancelled')),
  created_at timestamptz not null default now()
);
create index on public.deliveries(site_id);

-- Conferimenti terre/rifiuti
create table public.waste_transfers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  transfer_date date not null,
  cer_code text,
  description text,
  quantity_t numeric(10,2),
  trips int,
  destination text,
  fir_number text,
  cost numeric(12,2),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.waste_transfers(site_id);

-- Scadenzario
create table public.deadlines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  scope text not null check (scope in ('company','employee','vehicle','site')),
  employee_id uuid references public.employees(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete cascade,
  site_id uuid references public.sites(id) on delete cascade,
  title text not null,
  due_date date not null,
  notes text,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.deadlines(company_id, due_date);

-- Documenti di cantiere/azienda
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  site_id uuid references public.sites(id) on delete cascade,
  name text not null,
  category text default 'altro',
  path text not null,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.documents(company_id, site_id);

-- SAL
create table public.sal_reports (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  number int not null,
  kind text not null default 'sal' check (kind in ('sal','final')),
  period_from date, period_to date,
  progress_pct numeric(5,2),
  amount numeric(14,2),
  notes text,
  snapshot jsonb,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (site_id, kind, number)
);

-- Registro modifiche (audit)
create table public.audit_log (
  id bigserial primary key,
  company_id uuid,
  table_name text not null,
  row_id uuid,
  action text not null,
  old_data jsonb,
  new_data jsonb,
  user_id uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.audit_log(company_id, created_at desc);
