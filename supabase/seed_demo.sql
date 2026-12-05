-- =====================================================================
-- Dati demo: "Demo Movimento Terra srl"
-- Utenti (password Demo2026!):
--   titolare@demo-cantieri.it (admin) · ufficio@demo-cantieri.it (office)
--   capo@demo-cantieri.it (foreman)   · operaio@demo-cantieri.it (worker)
-- Per rigenerare: eliminare prima l'azienda con slug 'demo' e i 4 utenti demo.
-- =====================================================================
do $$
declare
  v_co uuid;
  u_admin uuid := 'a0000000-0000-4000-8000-000000000001';
  u_office uuid := 'a0000000-0000-4000-8000-000000000002';
  u_fore uuid := 'a0000000-0000-4000-8000-000000000003';
  u_work uuid := 'a0000000-0000-4000-8000-000000000004';
  r record;
  e_ids uuid[]; v_ids uuid[];
  s1 uuid; s2 uuid; s3 uuid; s4 uuid;
  cl1 uuid; cl2 uuid; cl3 uuid;
  sp1 uuid; sp2 uuid; sp3 uuid; sp4 uuid; sp5 uuid;
  m1 uuid; m2 uuid; m3 uuid; m4 uuid;
  ph uuid; d date; k int; emp uuid; veh uuid; site uuid;
  v_ph1 uuid[]; v_ph2 uuid[]; v_ph3 uuid[];
begin
  if exists (select 1 from public.companies where slug = 'demo') then
    raise notice 'Azienda demo già presente: eliminala prima di rieseguire';
    return;
  end if;

  insert into public.companies(name, slug, vat_number, address, plan, trial_ends_at)
  values ('Demo Movimento Terra srl', 'demo', '01234567890', 'Via dell''Industria 12, Arezzo', 'pro', now() + interval '365 days')
  returning id into v_co;

  -- Utenti auth
  for r in select * from (values
      (u_admin, 'titolare@demo-cantieri.it', 'Marco Bianchi', 'admin', 'Titolare'),
      (u_office, 'ufficio@demo-cantieri.it', 'Laura Neri', 'office', 'Amministrazione'),
      (u_fore, 'capo@demo-cantieri.it', 'Giuseppe Rossi', 'foreman', 'Capocantiere'),
      (u_work, 'operaio@demo-cantieri.it', 'Luca Verdi', 'worker', 'Operatore escavatore')
    ) as t(id, email, name, role, title) loop
    insert into auth.users(instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', r.id, 'authenticated', 'authenticated', r.email,
      crypt('Demo2026!', gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', r.name), now(), now(), '', '', '', '');
    insert into auth.identities(id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), r.id, r.id::text, jsonb_build_object('sub', r.id::text, 'email', r.email, 'email_verified', true),
      'email', now(), now(), now());
    insert into public.profiles(id, company_id, full_name, role) values (r.id, v_co, r.name, r.role);
    insert into public.employees(company_id, profile_id, full_name, job_title) values (v_co, r.id, r.name, r.title);
  end loop;

  -- Altri dipendenti senza account
  insert into public.employees(company_id, full_name, job_title) values
    (v_co, 'Andrea Galli', 'Autista camion'),
    (v_co, 'Paolo Conti', 'Manovale'),
    (v_co, 'Stefano Ricci', 'Operatore escavatore'),
    (v_co, 'Davide Moretti', 'Manovale'),
    (v_co, 'Simone Fabbri', 'Asfaltista');

  -- Costi orari aziendali
  insert into public.cost_rates(company_id, employee_id, hourly_cost, valid_from)
  select v_co, e.id, case e.job_title
      when 'Titolare' then 45 when 'Amministrazione' then 28 when 'Capocantiere' then 36
      when 'Operatore escavatore' then 32 when 'Autista camion' then 30 when 'Asfaltista' then 31 else 27 end,
    current_date - 400
  from public.employees e where e.company_id = v_co;

  select array_agg(id order by full_name) into e_ids from public.employees
   where company_id = v_co and job_title not in ('Titolare','Amministrazione');

  -- Mezzi
  insert into public.vehicles(company_id, name, plate, kind, ownership) values
    (v_co, 'Escavatore CAT 320', 'AR-ESC-01', 'machine', 'owned'),
    (v_co, 'Miniescavatore Kubota KX057', 'AR-ESC-02', 'machine', 'owned'),
    (v_co, 'Pala gommata Volvo L60', 'AR-PAL-01', 'machine', 'owned'),
    (v_co, 'Camion Iveco Trakker 4 assi', 'FG123AB', 'truck', 'owned'),
    (v_co, 'Rullo compattatore Bomag', 'AR-RUL-01', 'machine', 'rented'),
    (v_co, 'Furgone Ducato', 'GH456CD', 'van', 'owned');
  insert into public.cost_rates(company_id, vehicle_id, hourly_cost, valid_from)
  select v_co, v.id, case v.kind when 'machine' then 38 when 'truck' then 42 when 'van' then 9 else 20 end, current_date - 400
  from public.vehicles v where v.company_id = v_co;
  select array_agg(id order by name) into v_ids from public.vehicles where company_id = v_co and kind <> 'van';

  -- Clienti e fornitori
  insert into public.clients(company_id, name, vat_number) values (v_co, 'Comune di Castiglion Fiorentino', '00137080512') returning id into cl1;
  insert into public.clients(company_id, name, vat_number) values (v_co, 'Immobiliare Valdichiana spa', '02233445566') returning id into cl2;
  insert into public.clients(company_id, name, vat_number) values (v_co, 'Logistica Toscana srl', '03344556677') returning id into cl3;
  insert into public.suppliers(company_id, name, vat_number, category) values (v_co, 'Cave Riunite srl', '01111111111', 'materiali') returning id into sp1;
  insert into public.suppliers(company_id, name, vat_number, category) values (v_co, 'Edil Tubi spa', '02222222222', 'materiali') returning id into sp2;
  insert into public.suppliers(company_id, name, vat_number, category) values (v_co, 'Q8 Stazione Arezzo Est', '03333333333', 'carburante') returning id into sp3;
  insert into public.suppliers(company_id, name, vat_number, category) values (v_co, 'Noleggi Centro Italia', '04444444444', 'noli') returning id into sp4;
  insert into public.suppliers(company_id, name, vat_number, category) values (v_co, 'Ecocentro Valdichiana', '05555555555', 'discarica') returning id into sp5;

  insert into public.materials(company_id, name, unit, default_price, favorite) values (v_co, 'Stabilizzato 0/30', 't', 14.50, true) returning id into m1;
  insert into public.materials(company_id, name, unit, default_price, favorite) values (v_co, 'Sabbia di fiume', 't', 22.00, true) returning id into m2;
  insert into public.materials(company_id, name, unit, default_price, favorite) values (v_co, 'Tubo PVC SN8 Ø315', 'm', 28.00, true) returning id into m3;
  insert into public.materials(company_id, name, unit, default_price, favorite) values (v_co, 'Calcestruzzo C25/30', 'm3', 98.00, true) returning id into m4;
  insert into public.materials(company_id, name, unit, default_price) values
    (v_co, 'Pozzetto 60x60', 'pz', 85.00), (v_co, 'Chiusino ghisa D400', 'pz', 160.00), (v_co, 'Geotessuto', 'm2', 1.80);

  -- Cantieri
  insert into public.sites(company_id, code, name, client_id, address, status, start_date, planned_end_date, foreman_id, description)
  values (v_co, 'C-2026-014', 'Urbanizzazione lottizzazione Le Fonti', cl2, 'Loc. Le Fonti, Foiano della Chiana', 'active',
          current_date - 70, current_date + 50, u_fore, 'Opere di urbanizzazione primaria: strade, fognature, sottoservizi') returning id into s1;
  insert into public.sites(company_id, code, name, client_id, address, status, start_date, planned_end_date, foreman_id, description)
  values (v_co, 'C-2026-019', 'Rifacimento fognatura via Roma', cl1, 'Via Roma, Castiglion Fiorentino', 'active',
          current_date - 45, current_date + 15, u_fore, 'Sostituzione collettore fognario e ripristino pavimentazione') returning id into s2;
  insert into public.sites(company_id, code, name, client_id, address, status, start_date, planned_end_date, foreman_id, description)
  values (v_co, 'C-2026-022', 'Piazzale logistico e sottoservizi', cl3, 'Zona industriale Sinalunga', 'active',
          current_date - 25, current_date + 75, u_fore, 'Scavo di sbancamento, fondazione e asfaltatura piazzale 6.000 m²') returning id into s3;
  insert into public.sites(company_id, code, name, client_id, address, status, start_date, planned_end_date, actual_end_date)
  values (v_co, 'C-2026-006', 'Parcheggio scuola media', cl1, 'Via XX Settembre, Foiano della Chiana', 'closed',
          current_date - 160, current_date - 90, current_date - 85) returning id into s4;

  insert into public.site_financials(site_id, company_id, contract_value) values
    (s1, v_co, 480000), (s2, v_co, 165000), (s3, v_co, 390000), (s4, v_co, 95000);

  -- Fasi + budget per cantiere: (nome, ricavo, manodopera, mezzi, materiali, carburante, altro/subappalti, progresso)
  for r in select * from (values
    (s1, 1, 'Scavi e movimento terra',      90000, 22000, 26000,  4000, 6000,  3000, 100),
    (s1, 2, 'Rete fognaria e acque bianche',140000, 30000, 18000, 52000, 3500,  4000, 85),
    (s1, 3, 'Sottoservizi (acqua, gas, telecom)', 95000, 22000, 9000, 33000, 1500, 6000, 55),
    (s1, 4, 'Fondazione stradale',           85000, 12000, 15000, 30000, 4000,  2000, 20),
    (s1, 5, 'Asfalti e finiture',            70000,  6000,  4000,  9000, 1000, 32000, 0),
    (s2, 1, 'Demolizione e scavo',           40000, 14000, 12000,  1000, 3000,  6000, 100),
    (s2, 2, 'Posa collettore',               85000, 26000, 12000, 30000, 2500,  2000, 70),
    (s2, 3, 'Rinterri e ripristini',         40000,  9000,  6000, 10000, 1500,  9000, 10),
    (s3, 1, 'Sbancamento',                  110000, 14000, 34000,  1000, 9000, 18000, 60),
    (s3, 2, 'Sottoservizi piazzale',        120000, 26000, 14000, 38000, 2500,  3000, 15),
    (s3, 3, 'Fondazione e asfalto',         160000, 18000, 16000, 45000, 4000, 30000, 0),
    (s4, 1, 'Opere complete',                95000, 22000, 14000, 25000, 3000, 14000, 100)
  ) as t(site, sort, name, rev, lab, eq, mat, fuel, oth, prog) loop
    insert into public.site_phases(company_id, site_id, name, sort, progress_pct, progress_updated_at)
    values (v_co, r.site, r.name, r.sort, r.prog, now() - interval '2 days') returning id into ph;
    insert into public.site_budget_lines(company_id, site_id, phase_id, category, amount) values
      (v_co, r.site, ph, 'revenue', r.rev), (v_co, r.site, ph, 'labor', r.lab), (v_co, r.site, ph, 'equipment', r.eq),
      (v_co, r.site, ph, 'materials', r.mat), (v_co, r.site, ph, 'fuel', r.fuel),
      (v_co, r.site, ph, case when r.oth > 10000 then 'subcontract' else 'disposal' end, r.oth);
  end loop;

  select array_agg(id order by sort) into v_ph1 from public.site_phases where site_id = s1;
  select array_agg(id order by sort) into v_ph2 from public.site_phases where site_id = s2;
  select array_agg(id order by sort) into v_ph3 from public.site_phases where site_id = s3;

  -- Registrazioni giornaliere (giorni feriali)
  for d in select g::date from generate_series(current_date - 70, current_date - 1, interval '1 day') g loop
    continue when extract(isodow from d) > 5;
    for k in 1..array_length(e_ids, 1) loop
      emp := e_ids[k];
      -- assegnazione dipendente -> cantiere
      site := case
        when k <= 3 and d >= current_date - 70 then s1
        when k <= 5 and d >= current_date - 45 then s2
        when d >= current_date - 25 then s3
        else s1 end;
      if site = s2 and d < current_date - 45 then site := s1; end if;
      if site = s3 and d < current_date - 25 then site := s1; end if;
      ph := case site
        when s1 then v_ph1[least(5, 1 + ((current_date - d) < 50)::int + ((current_date - d) < 35)::int + ((current_date - d) < 20)::int)]
        when s2 then v_ph2[least(3, 1 + ((current_date - d) < 35)::int + ((current_date - d) < 8)::int)]
        else v_ph3[least(2, 1 + ((current_date - d) < 10)::int)] end;
      continue when random() < 0.06; -- assenze
      insert into public.timesheets(company_id, site_id, phase_id, employee_id, work_date, start_time, end_time, break_minutes, status, created_by)
      values (v_co, site, ph, emp, d, '07:30', case when random() < 0.25 then '18:00'::time else '17:00'::time end, 60,
              case when d < current_date - 3 then 'approved' else 'pending' end, coalesce((select profile_id from public.employees where id = emp), u_fore));
    end loop;

    -- mezzi
    for k in 1..array_length(v_ids, 1) loop
      site := case when k in (1,4) then s1 when k in (2) then s2 else s3 end;
      if site = s2 and d < current_date - 45 then site := s1; end if;
      if site = s3 and d < current_date - 25 then continue; end if;
      continue when random() < 0.2;
      insert into public.equipment_usage(company_id, site_id, vehicle_id, work_date, hours, status, created_by)
      values (v_co, site, v_ids[k], d, round((5 + random() * 4)::numeric, 1),
              case when d < current_date - 3 then 'approved' else 'pending' end, u_fore);
    end loop;

    -- carburante ogni ~3 giorni per cantiere
    if extract(doy from d)::int % 3 = 0 then
      insert into public.expenses(company_id, site_id, kind, category, supplier_id, supplier_name, doc_number, doc_date, amount, liters, vehicle_id, status, created_by)
      select v_co, x.site, 'fuel', 'fuel', sp3, 'Q8 Stazione Arezzo Est', 'SC' || to_char(d, 'MMDD') || x.n, d,
             round((180 + random() * 220)::numeric, 2), round((110 + random() * 130)::numeric, 2), v_ids[x.n],
             case when d < current_date - 3 then 'approved' else 'pending' end, u_work
      from (values (s1, 1), (s2, 2), (s3, 3)) as x(site, n)
      where not (x.site = s2 and d < current_date - 45) and not (x.site = s3 and d < current_date - 25);
    end if;

    -- materiali e DDT ogni ~4 giorni
    if extract(doy from d)::int % 4 = 1 then
      insert into public.expenses(company_id, site_id, phase_id, kind, category, supplier_id, supplier_name, doc_number, doc_date, amount, description, status, created_by)
      values (v_co, s1, v_ph1[2], 'ddt', 'materials', sp2, 'Edil Tubi spa', 'DDT-' || to_char(d, 'MMDD'), d,
              round((1800 + random() * 2600)::numeric, 2), 'Tubi PVC e pezzi speciali', case when d < current_date - 3 then 'approved' else 'pending' end, u_fore);
      if d >= current_date - 45 then
        insert into public.material_usage(company_id, site_id, phase_id, material_id, quantity, unit, work_date, status, created_by)
        values (v_co, s2, v_ph2[2], m3, round((20 + random() * 40)::numeric, 0), 'm', d, case when d < current_date - 3 then 'approved' else 'pending' end, u_fore),
               (v_co, s2, v_ph2[2], m2, round((15 + random() * 25)::numeric, 1), 't', d, case when d < current_date - 3 then 'approved' else 'pending' end, u_fore);
      end if;
      if d >= current_date - 25 then
        insert into public.material_usage(company_id, site_id, phase_id, material_id, quantity, unit, work_date, status, created_by)
        values (v_co, s3, v_ph3[1], m1, round((60 + random() * 80)::numeric, 1), 't', d, case when d < current_date - 3 then 'approved' else 'pending' end, u_fore);
      end if;
    end if;
  end loop;

  -- Materiale stabilizzato su Le Fonti
  insert into public.material_usage(company_id, site_id, phase_id, material_id, quantity, unit, work_date, status, created_by)
  select v_co, s1, v_ph1[4], m1, 120 + gs.n * 5, 't', current_date - 20 + gs.n * 3, 'approved', u_fore from generate_series(1, 5) gs(n);

  -- Noli e subappalti
  insert into public.expenses(company_id, site_id, kind, category, supplier_id, supplier_name, doc_number, doc_date, amount, description, status, created_by) values
    (v_co, s3, 'invoice', 'rentals', sp4, 'Noleggi Centro Italia', 'FT 2026/1184', current_date - 10, 4200, 'Nolo rullo e dumper 3 settimane', 'approved', u_office),
    (v_co, s2, 'invoice', 'subcontract', null, 'Taglio Asfalti snc', 'FT 88/2026', current_date - 30, 6800, 'Fresatura e taglio asfalto via Roma', 'approved', u_office),
    (v_co, s1, 'invoice', 'materials', sp1, 'Cave Riunite srl', 'FT 2026/551', current_date - 15, 9650, 'Stabilizzato e sabbia, mese precedente', 'approved', u_office),
    (v_co, s3, 'ddt', 'materials', sp1, 'Cave Riunite srl', 'DDT 4471', current_date - 1, null, 'Stabilizzato 0/30 - 3 viaggi', 'pending', u_work);

  -- Conferimenti
  insert into public.waste_transfers(company_id, site_id, transfer_date, cer_code, description, quantity_t, trips, destination, fir_number, cost)
  select v_co, s3, current_date - 20 + gs.n * 2, '170504', 'Terre e rocce da scavo', 90 + gs.n * 7, 4 + (gs.n % 3), 'Ecocentro Valdichiana', 'FIR ' || (1200 + gs.n), round((90 + gs.n * 7) * 11.5, 2)
  from generate_series(1, 8) gs(n);
  insert into public.waste_transfers(company_id, site_id, transfer_date, cer_code, description, quantity_t, trips, destination, fir_number, cost)
  select v_co, s2, current_date - 40 + gs.n * 4, '170302', 'Miscele bituminose', 25 + gs.n * 3, 2, 'Ecocentro Valdichiana', 'FIR ' || (900 + gs.n), round((25 + gs.n * 3) * 18, 2)
  from generate_series(1, 6) gs(n);

  -- Varianti
  insert into public.variations(company_id, site_id, title, description, amount, status, requested_by, created_by) values
    (v_co, s1, 'Allaccio aggiuntivo lotto 7', 'Richiesto dalla DL un allaccio fognario supplementare', 6500, 'approved', 'Direzione lavori', u_fore),
    (v_co, s2, 'Rifacimento 3 caditoie', 'Caditoie ammalorate non previste in progetto', 2400, 'proposed', 'Ufficio tecnico comunale', u_fore),
    (v_co, s3, 'Bonifica sottofondo zona nord', 'Terreno argilloso: sostituzione con stabilizzato per 40 cm', 18500, 'proposed', 'Committente', u_fore);

  -- Giornale e segnalazioni
  insert into public.site_events(company_id, site_id, kind, title, body, event_date, created_by, created_at) values
    (v_co, s1, 'milestone', 'Completati scavi generali', 'Fase scavi chiusa, inizio posa fognatura', current_date - 45, u_fore, now() - interval '45 days'),
    (v_co, s1, 'inspection', 'Sopralluogo direzione lavori', 'Verifica pendenze collettore: OK', current_date - 12, u_fore, now() - interval '12 days'),
    (v_co, s2, 'issue', 'Interferenza con condotta gas non segnalata', 'Fermo 1 giorno in attesa ente gestore', current_date - 6, u_fore, now() - interval '6 days'),
    (v_co, s3, 'weather', 'Pioggia intensa', 'Lavori sospesi nel pomeriggio', current_date - 3, u_fore, now() - interval '3 days'),
    (v_co, s3, 'issue', 'Terreno argilloso zona nord', 'Proposta variante di bonifica', current_date - 2, u_work, now() - interval '2 days'),
    (v_co, s3, 'delivery', 'Ritardo consegna tubi corrugati', 'Fornitore annuncia 5 giorni di ritardo', current_date - 1, u_fore, now() - interval '1 day');

  insert into public.deliveries(company_id, site_id, supplier_id, description, expected_date, status) values
    (v_co, s3, sp2, 'Tubi corrugati Ø400 - 240 m', current_date + 4, 'late'),
    (v_co, s1, sp1, 'Binder - 180 t', current_date + 12, 'ordered'),
    (v_co, s2, sp2, 'Chiusini D400 x 6', current_date - 2, 'delivered');

  -- Scadenzario
  insert into public.deadlines(company_id, scope, title, due_date) values
    (v_co, 'company', 'Rinnovo DURC', current_date + 18),
    (v_co, 'company', 'Polizza RCT/RCO', current_date + 64);
  insert into public.deadlines(company_id, scope, vehicle_id, title, due_date)
  select v_co, 'vehicle', id, 'Revisione ' || name, current_date + 9 from public.vehicles where company_id = v_co and kind = 'truck';
  insert into public.deadlines(company_id, scope, vehicle_id, title, due_date)
  select v_co, 'vehicle', id, 'Verifica periodica ' || name, current_date - 3 from public.vehicles where company_id = v_co and name like 'Escavatore%';
  insert into public.deadlines(company_id, scope, employee_id, title, due_date)
  select v_co, 'employee', id, 'Visita medica ' || full_name, current_date + 25 from public.employees where company_id = v_co and job_title like 'Operatore%';
  insert into public.deadlines(company_id, scope, employee_id, title, due_date)
  select v_co, 'employee', id, 'Aggiornamento patentino escavatore ' || full_name, current_date + 40 from public.employees where company_id = v_co and job_title = 'Operatore escavatore';

  -- Planning oggi e domani
  for d in select current_date union select current_date + 1 loop
    insert into public.assignments(company_id, site_id, work_date, employee_id)
    select v_co, case when k2 <= 3 then s1 when k2 <= 5 then s2 else s3 end, d, e_ids[k2]
    from generate_series(1, array_length(e_ids,1)) k2;
    insert into public.assignments(company_id, site_id, work_date, vehicle_id)
    select v_co, case when k2 in (1,4) then s1 when k2 = 2 then s2 else s3 end, d, v_ids[k2]
    from generate_series(1, array_length(v_ids,1)) k2;
  end loop;
end $$;

-- Calibrazione budget demo (un cantiere in linea, uno in attenzione, uno fuori controllo)
with f(code, cost_k, rev_new) as (values ('C-2026-014', 0.68, 300000), ('C-2026-019', 0.50, 92000), ('C-2026-022', 0.70, 230000))
, s as (select s.id, f.* from public.sites s join f on f.code = s.code join public.companies c on c.id = s.company_id and c.slug = 'demo')
, u1 as (update public.site_budget_lines b set amount = round(b.amount * s.cost_k, -2) from s where b.site_id = s.id and b.category <> 'revenue' returning 1)
, u2 as (update public.site_budget_lines b set amount = round(b.amount * s.rev_new / (select sum(amount) from public.site_budget_lines x where x.site_id = s.id and x.category = 'revenue'), -2) from s where b.site_id = s.id and b.category = 'revenue' returning 1)
, u3 as (update public.site_financials sf set contract_value = s.rev_new from s where sf.site_id = s.id returning 1)
select (select count(*) from u1), (select count(*) from u2), (select count(*) from u3);
