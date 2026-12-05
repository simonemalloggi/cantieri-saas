-- =====================================================================
-- Documenti, fatture elettroniche, SAL: solo aggiunte
-- =====================================================================

-- Nessuna fattura registrata due volte (stesso fornitore + numero)
create unique index if not exists expenses_invoice_unique
  on public.expenses(company_id, supplier_id, doc_number)
  where kind = 'invoice' and supplier_id is not null and doc_number is not null;

-- Ricerca dei DDT da collegare alla fattura e dei DDT ancora senza fattura
create index if not exists expenses_ddt_lookup
  on public.expenses(company_id, kind, supplier_id)
  where linked_invoice_id is null;
create index if not exists expenses_linked_invoice on public.expenses(linked_invoice_id) where linked_invoice_id is not null;

-- Categorie dell'archivio documenti
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'documents_category_check') then
    alter table public.documents add constraint documents_category_check
      check (category in ('contratto','pos','permesso','durc','verbale','progetto','altro'));
  end if;
end $$;

create index if not exists sal_reports_site on public.sal_reports(site_id, kind, number);
