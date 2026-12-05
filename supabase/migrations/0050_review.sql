-- =====================================================================
-- Revisione: solo aggiunte (nuova funzione trigger + trigger).
-- Il titolare può modificare i dati della propria azienda (RLS companies_update),
-- ma piano, prova gratuita e riferimenti Stripe li aggiorna solo il webhook
-- (service role, auth.uid() nullo). Unica eccezione: il primo collegamento del
-- cliente Stripe fatto dal checkout.
-- =====================================================================
create or replace function public.tg_company_billing_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if; -- service role / webhook
  if new.plan is distinct from old.plan
     or new.trial_ends_at is distinct from old.trial_ends_at
     or new.stripe_subscription_id is distinct from old.stripe_subscription_id
     or (old.stripe_customer_id is not null and new.stripe_customer_id is distinct from old.stripe_customer_id)
     or new.slug is distinct from old.slug then
    raise exception 'Piano e abbonamento si modificano solo dalla pagina Abbonamento';
  end if;
  return new;
end $$;
revoke execute on function public.tg_company_billing_guard() from public, anon, authenticated;

drop trigger if exists company_billing_guard on public.companies;
create trigger company_billing_guard before update on public.companies
  for each row execute function public.tg_company_billing_guard();

-- Il capocantiere aggiorna solo l'avanzamento delle fasi, non nomi, date o ordine
create or replace function public.tg_phase_foreman_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_office() then return new; end if;
  if new.name is distinct from old.name or new.sort is distinct from old.sort
     or new.planned_start is distinct from old.planned_start or new.planned_end is distinct from old.planned_end
     or new.site_id is distinct from old.site_id then
    raise exception 'Il capocantiere può aggiornare solo l''avanzamento delle fasi';
  end if;
  return new;
end $$;
revoke execute on function public.tg_phase_foreman_guard() from public, anon, authenticated;
drop trigger if exists phase_foreman_guard on public.site_phases;
create trigger phase_foreman_guard before update on public.site_phases
  for each row execute function public.tg_phase_foreman_guard();
