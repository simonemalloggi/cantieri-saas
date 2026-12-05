-- =====================================================================
-- Area ufficio: elenco account (login) degli utenti dell'azienda
-- Solo aggiunte. L'ufficio non può leggere auth.users: questa funzione
-- espone il solo login (email o nome utente interno) e l'ultimo accesso.
-- =====================================================================
create or replace function public.company_users()
returns table(id uuid, login text, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_office() then raise exception 'Accesso non consentito'; end if;
  return query
  select p.id, u.email::text, u.last_sign_in_at
  from public.profiles p join auth.users u on u.id = p.id
  where p.company_id = public.auth_company_id();
end $$;
revoke execute on function public.company_users() from public, anon;
grant execute on function public.company_users() to authenticated;
