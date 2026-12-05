import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDaysISO, todayISO } from "@/lib/format";
import { SalForm } from "@/components/documenti/sal-form";

export const metadata: Metadata = { title: "Nuovo SAL" };

type P = Promise<{ id: string }>;
type SP = Promise<{ tipo?: string }>;

export default function NewSalPage({ params, searchParams }: { params: P; searchParams: SP }) {
  return (
    <Suspense fallback={<p className="text-sm text-ink-500">Caricamento…</p>}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: { params: P; searchParams: SP }) {
  await requireOffice();
  const { id } = await params;
  const { tipo } = await searchParams;
  const kind = tipo === "final" ? "final" : "sal";
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();

  const [{ data: site }, { data: prev }, { data: photos }] = await Promise.all([
    supabase.from("sites").select("id, name, start_date, actual_end_date").eq("id", id).maybeSingle(),
    supabase.from("sal_reports").select("number, period_to").eq("site_id", id).eq("kind", kind).order("number", { ascending: false }).limit(1),
    supabase.from("photos").select("id, path, caption, taken_at").eq("site_id", id).eq("include_in_report", true).order("taken_at", { ascending: false }).limit(60),
  ]);
  if (!site) notFound();

  const today = todayISO();
  const last = prev?.[0];
  const periodFrom = kind === "final" ? site.start_date : last?.period_to ? addDaysISO(last.period_to, 1) : site.start_date;
  const periodTo = kind === "final" ? site.actual_end_date ?? today : today;

  const list = photos ?? [];
  const { data: signed } = list.length ? await supabase.storage.from("files").createSignedUrls(list.map((p) => p.path), 3600) : { data: [] };
  const urls = new Map((signed ?? []).map((x) => [x.path, x.signedUrl]));
  const photoOpts = list.map((p) => ({ id: p.id, caption: p.caption, taken_at: p.taken_at, url: urls.get(p.path) ?? null }));

  return (
    <SalForm
      siteId={id}
      kind={kind}
      defaultNumber={(last?.number ?? 0) + 1}
      defaultFrom={periodFrom ?? ""}
      defaultTo={periodTo}
      photos={photoOpts}
    />
  );
}
