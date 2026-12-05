-- Il trigger che imposta company_id deve girare prima dei controlli di coerenza (ordine alfabetico).
-- Già incluso nel nome a_set_company in 0002_security.sql: questo file documenta la migrazione applicata in produzione.
do $$
declare t text;
begin
  foreach t in array array['employees','vehicles','cost_rates','clients','suppliers','materials','sites',
    'site_financials','site_phases','site_budget_lines','assignments','timesheets','equipment_usage',
    'material_usage','expenses','photos','site_events','variations','deliveries','waste_transfers',
    'deadlines','documents','sal_reports'] loop
    if exists (select 1 from pg_trigger where tgname = 'set_company' and tgrelid = ('public.' || t)::regclass) then
      execute format('alter trigger set_company on public.%I rename to a_set_company', t);
    end if;
  end loop;
end $$;
