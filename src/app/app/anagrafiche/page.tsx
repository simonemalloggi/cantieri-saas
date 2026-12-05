import { Suspense } from "react";
import type { Metadata } from "next";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/format";
import { Alert, PageHeader } from "@/components/ui";
import { LinkTabs } from "@/components/ufficio/tabs";
import { PageSkeleton } from "@/components/ufficio/skeleton";
import { ClientsRegistry, MaterialsRegistry, SuppliersRegistry } from "@/components/ufficio/registry";

export const metadata: Metadata = { title: "Fornitori e materiali" };

const TABS = [
  { key: "fornitori", label: "Fornitori" },
  { key: "clienti", label: "Clienti" },
  { key: "materiali", label: "Materiali" },
];

export default function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton title="Anagrafiche" />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireOffice();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.tab)?.key ?? "fornitori";
  const supabase = await createClient();
  const year = todayISO().slice(0, 4);

  let body: React.ReactNode = null;
  if (tab === "fornitori") {
    const [sup, exp] = await Promise.all([
      supabase.from("suppliers").select("*").order("name"),
      supabase.from("expenses").select("supplier_id, amount").not("supplier_id", "is", null).is("linked_invoice_id", null).neq("status", "rejected").gte("doc_date", `${year}-01-01`).lte("doc_date", `${year}-12-31`),
    ]);
    if (sup.error) return <Alert tone="red">Impossibile caricare i fornitori.</Alert>;
    const tot = new Map<string, number>();
    for (const e of exp.data ?? []) tot.set(e.supplier_id!, (tot.get(e.supplier_id!) ?? 0) + Number(e.amount ?? 0));
    body = <SuppliersRegistry year={year} rows={(sup.data ?? []).map((x) => ({ ...x, total: tot.get(x.id) ?? 0 }))} />;
  } else if (tab === "clienti") {
    const [cli, sites] = await Promise.all([supabase.from("clients").select("*").order("name"), supabase.from("sites").select("client_id, status")]);
    if (cli.error) return <Alert tone="red">Impossibile caricare i clienti.</Alert>;
    const n = new Map<string, number>();
    for (const x of sites.data ?? []) if (x.client_id) n.set(x.client_id, (n.get(x.client_id) ?? 0) + 1);
    body = <ClientsRegistry rows={(cli.data ?? []).map((x) => ({ ...x, sites: n.get(x.id) ?? 0 }))} />;
  } else {
    const mat = await supabase.from("materials").select("*").order("favorite", { ascending: false }).order("name");
    if (mat.error) return <Alert tone="red">Impossibile caricare i materiali.</Alert>;
    body = <MaterialsRegistry rows={mat.data ?? []} />;
  }

  return (
    <>
      <PageHeader title="Anagrafiche" subtitle="Fornitori, clienti e listino materiali usati da ufficio e cantiere." />
      <LinkTabs active={tab} tabs={TABS.map((t) => ({ ...t, href: `/app/anagrafiche?tab=${t.key}` }))} />
      {body}
    </>
  );
}
