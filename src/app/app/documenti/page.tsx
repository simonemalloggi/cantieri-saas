import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FileText } from "lucide-react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Alert, Badge, Card, CardHeader, EmptyState, PageHeader, StatusBadge, Table, Td, Th, cx } from "@/components/ui";
import { InvoiceImport } from "@/components/documenti/invoice-import";
import { DocumentActions, DocumentUpload } from "@/components/documenti/document-upload";
import { DOCUMENT_CATEGORY_LABEL } from "@/components/documenti/labels";
import { COST_CATEGORY_LABEL } from "@/lib/labels";
import { fmtDate, fmtEur2, todayISO } from "@/lib/format";

export const metadata: Metadata = { title: "Documenti e fatture" };

const TABS = [
  { id: "fatture", label: "Fatture fornitori" },
  { id: "archivio", label: "Archivio documenti" },
  { id: "ddt", label: "DDT da abbinare" },
] as const;
type TabId = (typeof TABS)[number]["id"];

type SP = Promise<{ tab?: string }>;

export default function DocumentiPage({ searchParams }: { searchParams: SP }) {
  return (
    <>
      <PageHeader title="Documenti e fatture" subtitle="Fatture elettroniche dei fornitori, archivio documenti e DDT ancora senza fattura" />
      <Suspense fallback={<p className="text-sm text-ink-500">Caricamento…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: { searchParams: SP }) {
  const s = await requireOffice();
  const sp = await searchParams;
  const tab: TabId = TABS.some((t) => t.id === sp.tab) ? (sp.tab as TabId) : "fatture";
  const supabase = await createClient();
  const { data: sites } = await supabase.from("sites").select("id, name, status").order("name");
  const siteList = (sites ?? []).map((x) => ({ id: x.id, name: x.status === "closed" ? `${x.name} (chiuso)` : x.name }));
  const siteName = new Map(siteList.map((x) => [x.id, x.name]));

  return (
    <div className="space-y-6">
      <nav className="flex gap-1 border-b border-ink-200" aria-label="Sezioni">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/app/documenti?tab=${t.id}`}
            className={cx(
              "-mb-px border-b-2 px-4 py-2 text-sm font-semibold",
              t.id === tab ? "border-brand-500 text-ink-900" : "border-transparent text-ink-500 hover:text-ink-800",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {tab === "fatture" && <InvoicesTab companyId={s.company.id} sites={siteList} siteName={siteName} />}
      {tab === "archivio" && <ArchiveTab companyId={s.company.id} sites={siteList} siteName={siteName} />}
      {tab === "ddt" && <DdtTab siteName={siteName} />}
    </div>
  );
}

type SiteProps = { sites: { id: string; name: string }[]; siteName: Map<string, string> };

async function InvoicesTab({ companyId, sites, siteName }: SiteProps & { companyId: string }) {
  const supabase = await createClient();
  const [{ data: phases }, { data: invoices, error }] = await Promise.all([
    supabase.from("site_phases").select("id, site_id, name").order("sort"),
    supabase
      .from("expenses")
      .select("id, supplier_name, doc_number, doc_date, amount, category, site_id, status, ocr_status")
      .eq("kind", "invoice")
      .order("doc_date", { ascending: false, nullsFirst: false })
      .limit(50),
  ]);
  const ids = (invoices ?? []).map((i) => i.id);
  const { data: linked } = ids.length
    ? await supabase.from("expenses").select("linked_invoice_id").in("linked_invoice_id", ids)
    : { data: [] as { linked_invoice_id: string | null }[] };
  const linkedCount = new Map<string, number>();
  for (const l of linked ?? []) if (l.linked_invoice_id) linkedCount.set(l.linked_invoice_id, (linkedCount.get(l.linked_invoice_id) ?? 0) + 1);

  return (
    <>
      <InvoiceImport companyId={companyId} sites={sites} phases={phases ?? []} />
      <Card>
        <CardHeader title="Ultime fatture registrate" subtitle="Le fatture registrate sono costi validati del cantiere" />
        {error ? (
          <div className="p-5"><Alert tone="red">Impossibile caricare le fatture.</Alert></div>
        ) : !invoices?.length ? (
          <div className="p-5"><EmptyState title="Nessuna fattura registrata" text="Carica il primo file XML qui sopra." /></div>
        ) : (
          <Table>
            <thead>
              <tr><Th>Data</Th><Th>Fornitore</Th><Th>Numero</Th><Th>Cantiere</Th><Th>Categoria</Th><Th className="text-right">Imponibile</Th><Th>DDT collegati</Th><Th>Stato</Th></tr>
            </thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.id}>
                  <Td>{fmtDate(i.doc_date)}</Td>
                  <Td className="font-medium">{i.supplier_name ?? "–"}</Td>
                  <Td>{i.doc_number ?? "–"}</Td>
                  <Td>{i.site_id ? siteName.get(i.site_id) ?? "–" : "–"}</Td>
                  <Td>{COST_CATEGORY_LABEL[i.category] ?? i.category}</Td>
                  <Td className="text-right">{fmtEur2(i.amount)}</Td>
                  <Td>{linkedCount.get(i.id) ? <Badge tone="blue">{linkedCount.get(i.id)}</Badge> : "–"}</Td>
                  <Td><StatusBadge status={i.status} /></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}

async function ArchiveTab({ companyId, sites, siteName }: SiteProps & { companyId: string }) {
  const supabase = await createClient();
  const { data: docs, error } = await supabase
    .from("documents")
    .select("id, name, category, site_id, created_at")
    .order("created_at", { ascending: false })
    .limit(500);
  return (
    <>
      <DocumentUpload companyId={companyId} sites={sites} />
      <Card>
        <CardHeader title="Archivio" subtitle="Contratti, POS, permessi, DURC, verbali e progetti" />
        {error ? (
          <div className="p-5"><Alert tone="red">Impossibile caricare l&apos;archivio.</Alert></div>
        ) : !docs?.length ? (
          <div className="p-5"><EmptyState icon={<FileText className="h-8 w-8" />} title="Archivio vuoto" text="Carica qui i documenti dell'impresa e dei cantieri: li ritrovi in un clic." /></div>
        ) : (
          <Table>
            <thead><tr><Th>Nome</Th><Th>Categoria</Th><Th>Riferito a</Th><Th>Caricato il</Th><Th /></tr></thead>
            <tbody>
              {docs.map((d) => (
                <tr key={d.id}>
                  <Td className="font-medium">{d.name}</Td>
                  <Td><Badge>{DOCUMENT_CATEGORY_LABEL[d.category ?? "altro"] ?? d.category}</Badge></Td>
                  <Td>{d.site_id ? siteName.get(d.site_id) ?? "Cantiere" : "Azienda"}</Td>
                  <Td>{fmtDate(d.created_at)}</Td>
                  <Td><DocumentActions id={d.id} name={d.name} /></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}

async function DdtTab({ siteName }: { siteName: Map<string, string> }) {
  const supabase = await createClient();
  const { data: ddts, error } = await supabase
    .from("expenses")
    .select("id, supplier_name, doc_number, doc_date, created_at, site_id, status, description")
    .eq("kind", "ddt")
    .is("linked_invoice_id", null)
    .is("amount", null)
    .neq("status", "rejected")
    .order("doc_date", { ascending: true, nullsFirst: true })
    .limit(1000);
  if (error) return <Alert tone="red">Impossibile caricare i DDT.</Alert>;
  if (!ddts?.length)
    return <EmptyState title="Nessun DDT in sospeso" text="Tutti i DDT hanno un importo o sono collegati a una fattura." />;

  const today = new Date(todayISO() + "T12:00:00").getTime();
  const age = (d: { doc_date: string | null; created_at: string }) =>
    Math.max(0, Math.floor((today - new Date(d.doc_date ? d.doc_date + "T12:00:00" : d.created_at).getTime()) / 86400000));
  const groups = new Map<string, typeof ddts>();
  for (const d of ddts) {
    const k = d.supplier_name?.trim() || "Fornitore non indicato";
    groups.set(k, [...(groups.get(k) ?? []), d]);
  }
  const sorted = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);

  return (
    <div className="space-y-4">
      <Alert tone="amber">
        {ddts.length} DDT senza importo e senza fattura: il loro costo non è ancora nei cantieri. Importa la fattura del fornitore per abbinarli.
      </Alert>
      {sorted.map(([supplier, rows]) => (
        <Card key={supplier}>
          <CardHeader title={supplier} subtitle={`${rows.length} DDT · il più vecchio ha ${Math.max(...rows.map(age))} giorni`} />
          <Table>
            <thead><tr><Th>Numero</Th><Th>Data</Th><Th>Cantiere</Th><Th>Descrizione</Th><Th>Età</Th><Th>Stato</Th></tr></thead>
            <tbody>
              {rows.map((d) => {
                const a = age(d);
                return (
                  <tr key={d.id}>
                    <Td className="font-medium">{d.doc_number ?? "–"}</Td>
                    <Td>{fmtDate(d.doc_date)}</Td>
                    <Td>{d.site_id ? siteName.get(d.site_id) ?? "–" : "–"}</Td>
                    <Td className="max-w-xs truncate">{d.description ?? ""}</Td>
                    <Td><Badge tone={a > 60 ? "red" : a > 30 ? "amber" : "neutral"}>{a} gg</Badge></Td>
                    <Td><StatusBadge status={d.status} /></Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
      ))}
    </div>
  );
}
