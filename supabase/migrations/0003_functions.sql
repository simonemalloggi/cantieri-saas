-- =====================================================================
-- Onboarding, costi, indicatori, timeline
-- =====================================================================

-- Crea azienda + profilo admin + dipendente collegato per l'utente appena registrato
create or replace function public.create_company(p_company_name text, p_full_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_company uuid;
begin
  if auth.uid() is null then raise exception 'Non autenticato'; end if;
  if exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'Utente già associato a un''azienda';
  end if;
  if coalesce(trim(p_company_name),'') = '' or coalesce(trim(p_full_name),'') = '' then
    raise exception 'Nome azienda e nome utente obbligatori';
  end if;
  insert into public.companies(name) values (trim(p_company_name)) returning id into v_company;
  insert into public.profiles(id, company_id, full_name, role) values (auth.uid(), v_company, trim(p_full_name), 'admin');
  insert into public.employees(company_id, profile_id, full_name, job_title)
    values (v_company, auth.uid(), trim(p_full_name), 'Titolare');
  return v_company;
end $$;

-- Dipendente collegato all'utente corrente
create or replace function public.my_employee_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.employees where profile_id = auth.uid() limit 1
$$;

-- Costo orario valido a una data (interno)
create or replace function public.rate_at(p_employee uuid, p_vehicle uuid, p_date date) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce((
    select hourly_cost from public.cost_rates
    where ((p_employee is not null and employee_id = p_employee) or (p_vehicle is not null and vehicle_id = p_vehicle))
      and valid_from <= p_date
    order by valid_from desc limit 1), 0)
$$;
revoke execute on function public.rate_at(uuid, uuid, date) from public, anon, authenticated;

-- Costi effettivi per categoria (esclusi i rifiutati). Solo ufficio.
create or replace function public.site_actual_costs(p_site uuid, p_to date default null)
returns table(category text, phase_id uuid, amount numeric)
language plpgsql stable security definer set search_path = public as $$
declare v_to date := coalesce(p_to, '9999-12-31'::date);
begin
  if not public.is_office() or not exists (select 1 from public.sites s where s.id = p_site and s.company_id = public.auth_company_id()) then
    raise exception 'Accesso non consentito';
  end if;
  return query
  select x.category, x.phase_id, sum(x.amount)::numeric from (
    select 'labor'::text as category, t.phase_id, t.hours * public.rate_at(t.employee_id, null, t.work_date) as amount
      from public.timesheets t where t.site_id = p_site and t.status <> 'rejected' and t.work_date <= v_to
    union all
    select 'equipment', e.phase_id, e.hours * public.rate_at(null, e.vehicle_id, e.work_date)
      from public.equipment_usage e where e.site_id = p_site and e.status <> 'rejected' and e.work_date <= v_to
    union all
    select 'materials', m.phase_id, m.quantity * coalesce(m.unit_price, mt.default_price, 0)
      from public.material_usage m left join public.materials mt on mt.id = m.material_id
      where m.site_id = p_site and m.status <> 'rejected' and m.work_date <= v_to
    union all
    -- DDT collegati a una fattura non si contano due volte
    select x2.category, x2.phase_id, coalesce(x2.amount, 0)
      from public.expenses x2
      where x2.site_id = p_site and x2.status <> 'rejected' and x2.linked_invoice_id is null
        and coalesce(x2.doc_date, x2.created_at::date) <= v_to
    union all
    select 'disposal', null::uuid, coalesce(w.cost, 0)
      from public.waste_transfers w where w.site_id = p_site and w.transfer_date <= v_to
  ) x group by x.category, x.phase_id;
end $$;

-- Indicatori di un cantiere
create or replace function public.site_kpis(p_site uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  s public.sites;
  c public.companies;
  v_contract numeric := 0;
  v_variations numeric := 0;
  v_revenue numeric;
  v_budget_cost numeric := 0;
  v_progress numeric := 0;
  v_time numeric := null;
  v_actual numeric := 0;
  v_eac numeric;
  v_cost_var numeric;
  v_status text := 'green';
  v_sched text := 'green';
  v_cats jsonb;
  v_phases jsonb;
  v_pending int;
  v_extra numeric;
  v_last date;
begin
  select * into s from public.sites where id = p_site and company_id = public.auth_company_id();
  if s.id is null or not public.is_office() then raise exception 'Accesso non consentito'; end if;
  select * into c from public.companies where id = s.company_id;

  select coalesce(contract_value,0) into v_contract from public.site_financials where site_id = p_site;
  v_contract := coalesce(v_contract, 0);
  select coalesce(sum(amount),0) into v_variations from public.variations where site_id = p_site and status in ('approved','invoiced');
  v_revenue := v_contract + v_variations;
  select coalesce(sum(amount),0) into v_extra from public.variations where site_id = p_site and status in ('proposed','approved') ;

  select coalesce(sum(amount),0) into v_budget_cost from public.site_budget_lines where site_id = p_site and category <> 'revenue';

  -- Avanzamento: pesato sul ricavo per fase; in mancanza sul costo previsto; in mancanza media semplice
  with ph as (
    select p.id, p.progress_pct,
      coalesce((select sum(amount) from public.site_budget_lines b where b.phase_id = p.id and b.category = 'revenue'),0) as rev,
      coalesce((select sum(amount) from public.site_budget_lines b where b.phase_id = p.id and b.category <> 'revenue'),0) as cost
    from public.site_phases p where p.site_id = p_site
  )
  select case
    when sum(rev) > 0 then sum(progress_pct * rev) / sum(rev)
    when sum(cost) > 0 then sum(progress_pct * cost) / sum(cost)
    when count(*) > 0 then avg(progress_pct)
    else 0 end
  into v_progress from ph;
  v_progress := round(coalesce(v_progress,0), 1);

  if s.start_date is not null and s.planned_end_date is not null and s.planned_end_date > s.start_date then
    v_time := round(least(100, greatest(0,
      (coalesce(s.actual_end_date, current_date) - s.start_date)::numeric / (s.planned_end_date - s.start_date) * 100)), 1);
  end if;

  select coalesce(sum(amount),0) into v_actual from public.site_actual_costs(p_site);

  -- Costo previsto a finire
  if v_progress >= 5 then
    v_eac := v_actual / (v_progress / 100);
  else
    v_eac := greatest(v_budget_cost, v_actual);
  end if;
  if v_progress >= 100 then v_eac := v_actual; end if;

  if v_budget_cost > 0 then
    v_cost_var := round((v_eac - v_budget_cost) / v_budget_cost * 100, 1);
    if v_cost_var > c.threshold_critical then v_status := 'red';
    elsif v_cost_var > c.threshold_warning then v_status := 'amber'; end if;
  end if;
  if v_time is not null then
    if v_time - v_progress > c.threshold_critical then v_sched := 'red';
    elsif v_time - v_progress > c.threshold_warning then v_sched := 'amber'; end if;
  end if;

  -- Per categoria: previsto, maturato (previsto x avanzamento), effettivo
  select coalesce(jsonb_agg(jsonb_build_object(
      'category', k.category,
      'budget', round(k.budget,2),
      'earned', round(k.budget * v_progress / 100, 2),
      'actual', round(k.actual,2),
      'variance', round(k.actual - k.budget * v_progress / 100, 2)
    ) order by k.category), '[]'::jsonb)
  into v_cats
  from (
    select cat as category,
      coalesce((select sum(amount) from public.site_budget_lines b where b.site_id = p_site and b.category = cat),0) as budget,
      coalesce((select sum(amount) from public.site_actual_costs(p_site) a where a.category = cat),0) as actual
    from unnest(array['labor','equipment','fuel','materials','rentals','subcontract','disposal','other']) cat
  ) k where k.budget <> 0 or k.actual <> 0;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'progress', p.progress_pct,
      'planned_start', p.planned_start, 'planned_end', p.planned_end,
      'revenue', coalesce((select sum(amount) from public.site_budget_lines b where b.phase_id = p.id and b.category = 'revenue'),0),
      'budget_cost', coalesce((select sum(amount) from public.site_budget_lines b where b.phase_id = p.id and b.category <> 'revenue'),0),
      'actual_cost', coalesce((select sum(amount) from public.site_actual_costs(p_site) a where a.phase_id = p.id),0)
    ) order by p.sort, p.name), '[]'::jsonb)
  into v_phases from public.site_phases p where p.site_id = p_site;

  select (select count(*) from public.timesheets where site_id = p_site and status = 'pending')
       + (select count(*) from public.expenses where site_id = p_site and status = 'pending')
       + (select count(*) from public.equipment_usage where site_id = p_site and status = 'pending')
       + (select count(*) from public.material_usage where site_id = p_site and status = 'pending')
  into v_pending;

  select max(work_date) into v_last from public.timesheets where site_id = p_site;

  return jsonb_build_object(
    'site_id', s.id, 'name', s.name, 'code', s.code, 'status', s.status,
    'start_date', s.start_date, 'planned_end_date', s.planned_end_date,
    'contract_value', v_contract, 'variations_approved', v_variations, 'revenue', v_revenue,
    'extra_to_invoice', v_extra,
    'budget_cost', round(v_budget_cost,2),
    'budget_margin', round(v_revenue - v_budget_cost, 2),
    'progress_pct', v_progress, 'time_pct', v_time,
    'actual_cost', round(v_actual,2),
    'eac', round(v_eac,2),
    'forecast_margin', round(v_revenue - v_eac, 2),
    'forecast_margin_pct', case when v_revenue > 0 then round((v_revenue - v_eac) / v_revenue * 100, 1) end,
    'cost_variance_pct', v_cost_var,
    'cost_status', v_status, 'schedule_status', v_sched,
    'pending_count', v_pending,
    'last_activity', v_last,
    'categories', v_cats, 'phases', v_phases
  );
end $$;

-- Cruscotto direzione: tutti i cantieri non chiusi (o tutti)
create or replace function public.company_dashboard(p_include_closed boolean default false) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v jsonb := '[]'::jsonb; r record;
begin
  if not public.is_office() then raise exception 'Accesso non consentito'; end if;
  for r in select id from public.sites where company_id = public.auth_company_id()
           and (p_include_closed or status <> 'closed') order by name loop
    v := v || jsonb_build_array(public.site_kpis(r.id));
  end loop;
  return v;
end $$;

-- Ore e costi giornalieri per grafico andamento (ultimi N giorni)
create or replace function public.site_daily_costs(p_site uuid, p_days int default 60)
returns table(day date, labor numeric, equipment numeric, other numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_office() or not exists (select 1 from public.sites s where s.id = p_site and s.company_id = public.auth_company_id()) then
    raise exception 'Accesso non consentito';
  end if;
  return query
  with d as (select generate_series(current_date - (p_days - 1), current_date, interval '1 day')::date as day)
  select d.day,
    coalesce((select sum(t.hours * public.rate_at(t.employee_id, null, t.work_date)) from public.timesheets t
              where t.site_id = p_site and t.work_date = d.day and t.status <> 'rejected'),0),
    coalesce((select sum(e.hours * public.rate_at(null, e.vehicle_id, e.work_date)) from public.equipment_usage e
              where e.site_id = p_site and e.work_date = d.day and e.status <> 'rejected'),0),
    coalesce((select sum(x.amount) from public.expenses x where x.site_id = p_site and x.doc_date = d.day
              and x.status <> 'rejected' and x.linked_invoice_id is null),0)
     + coalesce((select sum(m.quantity * coalesce(m.unit_price, mt.default_price, 0)) from public.material_usage m
              left join public.materials mt on mt.id = m.material_id
              where m.site_id = p_site and m.work_date = d.day and m.status <> 'rejected'),0)
  from d order by d.day;
end $$;

-- Timeline del cantiere (rispetta la RLS: security invoker)
create or replace function public.site_timeline(p_site uuid, p_limit int default 100)
returns table(at timestamptz, kind text, title text, detail text, author text, ref_id uuid, status text)
language sql stable security invoker set search_path = public as $$
  select * from (
    select t.created_at, 'timesheet'::text,
           e.full_name || ' · ' || to_char(t.hours, 'FM990.0') || ' h',
           to_char(t.work_date, 'DD/MM') || ' ' || to_char(t.start_time,'HH24:MI') || '-' || to_char(t.end_time,'HH24:MI') || coalesce(' · ' || t.notes, ''),
           p.full_name, t.id, t.status
      from public.timesheets t join public.employees e on e.id = t.employee_id
      left join public.profiles p on p.id = t.created_by where t.site_id = p_site
    union all
    select u.created_at, 'equipment', v.name || ' · ' || to_char(u.hours, 'FM990.0') || ' h',
           to_char(u.work_date, 'DD/MM'), p.full_name, u.id, u.status
      from public.equipment_usage u join public.vehicles v on v.id = u.vehicle_id
      left join public.profiles p on p.id = u.created_by where u.site_id = p_site
    union all
    select m.created_at, 'material', coalesce(mt.name, m.description) || ' · ' || m.quantity || ' ' || coalesce(m.unit, mt.unit, ''),
           to_char(m.work_date, 'DD/MM'), p.full_name, m.id, m.status
      from public.material_usage m left join public.materials mt on mt.id = m.material_id
      left join public.profiles p on p.id = m.created_by where m.site_id = p_site
    union all
    select x.created_at, 'expense_' || x.kind,
           case x.kind when 'ddt' then 'DDT' when 'fuel' then 'Carburante' when 'invoice' then 'Fattura' else 'Spesa' end
             || coalesce(' · ' || x.supplier_name, '') || coalesce(' · € ' || to_char(x.amount, 'FM999G999D00'), ''),
           coalesce(x.doc_number, '') || coalesce(' · ' || x.description, ''), p.full_name, x.id, x.status
      from public.expenses x left join public.profiles p on p.id = x.created_by where x.site_id = p_site
    union all
    select ph.created_at, 'photo', coalesce(ph.caption, 'Foto'), ph.path, p.full_name, ph.id, null
      from public.photos ph left join public.profiles p on p.id = ph.created_by where ph.site_id = p_site
    union all
    select ev.created_at, 'event_' || ev.kind, ev.title, ev.body, p.full_name, ev.id, case when ev.resolved then 'resolved' end
      from public.site_events ev left join public.profiles p on p.id = ev.created_by where ev.site_id = p_site
    union all
    select va.created_at, 'variation', va.title, va.description, p.full_name, va.id, va.status
      from public.variations va left join public.profiles p on p.id = va.created_by where va.site_id = p_site
  ) z order by 1 desc limit p_limit
$$;

-- Validazione massiva (ufficio)
create or replace function public.approve_entries(p_table text, p_ids uuid[], p_status text default 'approved')
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_office() then raise exception 'Accesso non consentito'; end if;
  if p_table not in ('timesheets','equipment_usage','material_usage','expenses') then raise exception 'Tabella non valida'; end if;
  if p_status not in ('approved','rejected','pending') then raise exception 'Stato non valido'; end if;
  execute format('update public.%I set status = $1 where company_id = $2 and id = any($3)', p_table)
    using p_status, public.auth_company_id(), p_ids;
  get diagnostics n = row_count;
  return n;
end $$;

grant execute on function public.create_company(text, text) to authenticated;
grant execute on function public.my_employee_id() to authenticated;
grant execute on function public.site_kpis(uuid) to authenticated;
grant execute on function public.company_dashboard(boolean) to authenticated;
grant execute on function public.site_actual_costs(uuid, date) to authenticated;
grant execute on function public.site_daily_costs(uuid, int) to authenticated;
grant execute on function public.site_timeline(uuid, int) to authenticated;
grant execute on function public.approve_entries(text, uuid[], text) to authenticated;
revoke execute on function public.create_company(text, text) from anon;
revoke execute on function public.site_kpis(uuid) from anon;
revoke execute on function public.company_dashboard(boolean) from anon;
revoke execute on function public.site_actual_costs(uuid, date) from anon;
revoke execute on function public.site_daily_costs(uuid, int) from anon;
revoke execute on function public.approve_entries(text, uuid[], text) from anon;
