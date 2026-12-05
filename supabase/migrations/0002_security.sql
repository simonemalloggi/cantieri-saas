-- =====================================================================
-- Trigger comuni, RLS, storage
-- =====================================================================

-- Imposta company_id dall'utente autenticato e impedisce di scrivere in altre aziende
create or replace function public.tg_set_company() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_company uuid := public.auth_company_id();
begin
  if auth.uid() is null then
    return new; -- service role / seed
  end if;
  if v_company is null then
    raise exception 'Utente senza azienda';
  end if;
  if tg_op = 'INSERT' then
    new.company_id := v_company;
  elsif new.company_id <> old.company_id then
    raise exception 'Non è possibile spostare dati tra aziende';
  end if;
  return new;
end $$;

-- Le registrazioni di operai e capicantiere nascono sempre "da validare"
create or replace function public.tg_entry_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    if not public.is_office() then
      new.status := 'pending';
    end if;
  elsif tg_op = 'UPDATE' then
    if not public.is_office() then
      if old.status <> 'pending' then
        raise exception 'Registrazione già validata: contatta l''ufficio';
      end if;
      new.status := 'pending';
    end if;
    if new.status = 'approved' and old.status <> 'approved' and to_jsonb(new) ? 'approved_by' then
      new := jsonb_populate_record(new, jsonb_build_object('approved_by', auth.uid()));
    end if;
  end if;
  return new;
end $$;

-- Gli operai registrano solo le proprie ore (capocantiere e ufficio anche per la squadra)
create or replace function public.tg_timesheet_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_manager() then return new; end if;
  if not exists (select 1 from public.employees e where e.id = new.employee_id and e.profile_id = auth.uid()) then
    raise exception 'Puoi registrare solo le tue ore';
  end if;
  return new;
end $$;

-- Coerenza: il sito/fase/dipendente/mezzo devono appartenere alla stessa azienda
create or replace function public.tg_same_company() returns trigger
language plpgsql security definer set search_path = public as $$
declare j jsonb := to_jsonb(new);
begin
  if j ? 'site_id' and (j->>'site_id') is not null and not exists
     (select 1 from public.sites where id = (j->>'site_id')::uuid and company_id = new.company_id) then
    raise exception 'Cantiere non valido';
  end if;
  if j ? 'phase_id' and (j->>'phase_id') is not null and not exists
     (select 1 from public.site_phases where id = (j->>'phase_id')::uuid and company_id = new.company_id
        and (not (j ? 'site_id') or site_id = (j->>'site_id')::uuid)) then
    raise exception 'Fase non valida';
  end if;
  if j ? 'employee_id' and (j->>'employee_id') is not null and not exists
     (select 1 from public.employees where id = (j->>'employee_id')::uuid and company_id = new.company_id) then
    raise exception 'Dipendente non valido';
  end if;
  if j ? 'vehicle_id' and (j->>'vehicle_id') is not null and not exists
     (select 1 from public.vehicles where id = (j->>'vehicle_id')::uuid and company_id = new.company_id) then
    raise exception 'Mezzo non valido';
  end if;
  if j ? 'material_id' and (j->>'material_id') is not null and not exists
     (select 1 from public.materials where id = (j->>'material_id')::uuid and company_id = new.company_id) then
    raise exception 'Materiale non valido';
  end if;
  if j ? 'supplier_id' and (j->>'supplier_id') is not null and not exists
     (select 1 from public.suppliers where id = (j->>'supplier_id')::uuid and company_id = new.company_id) then
    raise exception 'Fornitore non valido';
  end if;
  return new;
end $$;

create or replace function public.tg_audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare j jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  insert into public.audit_log(company_id, table_name, row_id, action, old_data, new_data, user_id)
  values ((j->>'company_id')::uuid, tg_table_name,
          coalesce(j->>'id', j->>'site_id')::uuid, tg_op,
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end,
          auth.uid());
  return coalesce(new, old);
end $$;

-- Applica i trigger
do $$
declare t text;
begin
  foreach t in array array['employees','vehicles','cost_rates','clients','suppliers','materials','sites',
    'site_financials','site_phases','site_budget_lines','assignments','timesheets','equipment_usage',
    'material_usage','expenses','photos','site_events','variations','deliveries','waste_transfers',
    'deadlines','documents','sal_reports'] loop
    execute format('create trigger a_set_company before insert or update on public.%I for each row execute function public.tg_set_company()', t);
  end loop;
  foreach t in array array['site_phases','site_budget_lines','assignments','timesheets','equipment_usage',
    'material_usage','expenses','photos','site_events','variations','deliveries','waste_transfers',
    'deadlines','documents','sal_reports','site_financials','cost_rates'] loop
    execute format('create trigger same_company before insert or update on public.%I for each row execute function public.tg_same_company()', t);
  end loop;
  foreach t in array array['timesheets','equipment_usage','material_usage','expenses'] loop
    execute format('create trigger entry_guard before insert or update on public.%I for each row execute function public.tg_entry_guard()', t);
  end loop;
  foreach t in array array['timesheets','equipment_usage','material_usage','expenses','site_financials',
    'site_budget_lines','variations','cost_rates','sal_reports'] loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function public.tg_audit()', t);
  end loop;
end $$;

create trigger timesheet_owner before insert or update on public.timesheets
  for each row execute function public.tg_timesheet_owner();

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['companies','profiles','employees','vehicles','cost_rates','clients','suppliers',
    'materials','sites','site_financials','site_phases','site_budget_lines','assignments','timesheets',
    'equipment_usage','material_usage','expenses','photos','site_events','variations','deliveries',
    'waste_transfers','deadlines','documents','sal_reports','audit_log'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Azienda
create policy companies_select on public.companies for select to authenticated
  using (id = public.auth_company_id());
create policy companies_update on public.companies for update to authenticated
  using (id = public.auth_company_id() and public.is_admin())
  with check (id = public.auth_company_id() and public.is_admin());

-- Profili: tutti vedono i colleghi; gestione solo admin
create policy profiles_select on public.profiles for select to authenticated
  using (company_id = public.auth_company_id() or id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated
  using (company_id = public.auth_company_id() and public.is_admin())
  with check (company_id = public.auth_company_id() and public.is_admin());

-- Tabelle leggibili da tutti i membri, scrivibili dall'ufficio
do $$
declare t text;
begin
  foreach t in array array['employees','vehicles','materials','sites','suppliers'] loop
    execute format($f$create policy %1$s_select on public.%1$I for select to authenticated
      using (company_id = public.auth_company_id())$f$, t);
    execute format($f$create policy %1$s_write on public.%1$I for all to authenticated
      using (company_id = public.auth_company_id() and public.is_office())
      with check (company_id = public.auth_company_id() and public.is_office())$f$, t);
  end loop;
end $$;

-- Tabelle solo ufficio/direzione (lettura e scrittura)
do $$
declare t text;
begin
  foreach t in array array['cost_rates','site_financials','site_budget_lines','clients','sal_reports'] loop
    execute format($f$create policy %1$s_office on public.%1$I for all to authenticated
      using (company_id = public.auth_company_id() and public.is_office())
      with check (company_id = public.auth_company_id() and public.is_office())$f$, t);
  end loop;
end $$;

-- Fasi: tutti leggono, capocantiere aggiorna avanzamento, ufficio gestisce
create policy site_phases_select on public.site_phases for select to authenticated
  using (company_id = public.auth_company_id());
create policy site_phases_office on public.site_phases for all to authenticated
  using (company_id = public.auth_company_id() and public.is_office())
  with check (company_id = public.auth_company_id() and public.is_office());
create policy site_phases_foreman on public.site_phases for update to authenticated
  using (company_id = public.auth_company_id() and public.is_manager())
  with check (company_id = public.auth_company_id() and public.is_manager());

-- Planning, consegne, documenti, scadenze: lettura membri (scadenze e documenti solo manager), scrittura manager
create policy assignments_select on public.assignments for select to authenticated
  using (company_id = public.auth_company_id());
create policy assignments_write on public.assignments for all to authenticated
  using (company_id = public.auth_company_id() and public.is_manager())
  with check (company_id = public.auth_company_id() and public.is_manager());

create policy deliveries_select on public.deliveries for select to authenticated
  using (company_id = public.auth_company_id());
create policy deliveries_write on public.deliveries for all to authenticated
  using (company_id = public.auth_company_id() and public.is_manager())
  with check (company_id = public.auth_company_id() and public.is_manager());

create policy documents_manager on public.documents for all to authenticated
  using (company_id = public.auth_company_id() and public.is_manager())
  with check (company_id = public.auth_company_id() and public.is_manager());

create policy deadlines_office on public.deadlines for all to authenticated
  using (company_id = public.auth_company_id() and public.is_office())
  with check (company_id = public.auth_company_id() and public.is_office());
create policy deadlines_foreman_read on public.deadlines for select to authenticated
  using (company_id = public.auth_company_id() and public.is_manager());

-- Registrazioni dal campo
do $$
declare t text;
begin
  foreach t in array array['timesheets','equipment_usage','material_usage','expenses','photos',
    'site_events','variations','waste_transfers'] loop
    -- lettura: manager tutto, operaio le proprie
    execute format($f$create policy %1$s_select on public.%1$I for select to authenticated
      using (company_id = public.auth_company_id() and (public.is_manager() or created_by = auth.uid()))$f$, t);
    -- inserimento: ogni membro attivo nella propria azienda
    execute format($f$create policy %1$s_insert on public.%1$I for insert to authenticated
      with check (company_id = public.auth_company_id())$f$, t);
    -- modifica: ufficio sempre, manager e autore (i trigger bloccano i record già validati)
    execute format($f$create policy %1$s_update on public.%1$I for update to authenticated
      using (company_id = public.auth_company_id() and (public.is_manager() or created_by = auth.uid()))
      with check (company_id = public.auth_company_id())$f$, t);
    execute format($f$create policy %1$s_delete on public.%1$I for delete to authenticated
      using (company_id = public.auth_company_id() and (public.is_office() or created_by = auth.uid()))$f$, t);
  end loop;
end $$;

-- Le ore personali sono visibili anche se inserite dal capocantiere
create policy timesheets_select_own on public.timesheets for select to authenticated
  using (company_id = public.auth_company_id() and exists
    (select 1 from public.employees e where e.id = employee_id and e.profile_id = auth.uid()));

-- Un operaio può cancellare solo registrazioni ancora da validare
create or replace function public.tg_delete_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_office() and old.status <> 'pending' then
    raise exception 'Registrazione già validata: contatta l''ufficio';
  end if;
  return old;
end $$;
do $$
declare t text;
begin
  foreach t in array array['timesheets','equipment_usage','material_usage','expenses'] loop
    execute format('create trigger delete_guard before delete on public.%I for each row execute function public.tg_delete_guard()', t);
  end loop;
end $$;

-- Varianti: importi gestiti solo dall'ufficio
create or replace function public.tg_variation_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_office() then
    if tg_op = 'INSERT' then
      new.status := 'proposed';
      new.created_by := auth.uid();
    elsif new.status <> old.status or new.amount <> old.amount then
      raise exception 'Solo l''ufficio può approvare o valorizzare le varianti';
    end if;
  end if;
  return new;
end $$;
create trigger variation_guard before insert or update on public.variations
  for each row execute function public.tg_variation_guard();

create policy audit_select on public.audit_log for select to authenticated
  using (company_id = public.auth_company_id() and public.is_office());

-- ---------------------------------------------------------------------
-- Storage: bucket privato, cartella = company_id
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('files', 'files', false, 20971520,
        array['image/jpeg','image/png','image/webp','image/heic','application/pdf','text/xml','application/xml'])
on conflict (id) do nothing;

create policy files_read on storage.objects for select to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = public.auth_company_id()::text);
create policy files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = public.auth_company_id()::text);
create policy files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = public.auth_company_id()::text and public.is_office());
