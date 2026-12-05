import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FileCheck2, FilePlus2, FileText } from "lucide-react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { SiteKpis } from "@/lib/kpi";
import { Alert, Badge, ButtonLink, Card, CardHeader, EmptyState, Stat, Table, Td, Th } from "@/components/ui";
import { fmtDate, fmtEur, fmtEur2, fmtPct } from "@/lib/format";
import { DeleteSalButton } from "@/components/documenti/sal-form";

export const metadata: Metadata = { title: "SAL e relazione finale" };

type P = Promise<{ id: string }>;

export default function SalPage({ params }: { params: P }) {
  return (
    <Suspense fallback={<p className="text-sm text-ink-500">Caricamento…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: P }) {
  await requireOffice();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: sals, error }, kpiRes] = await Promise.all([
    supabase.from("sal_reports").select("id, number, kind, period_from, period_to, progress_pct, amount, created_at").eq("site_id", id).order("kind").order("number"),
    supabase.rpc("site_kpis", { p_site: id }),
  ]);
  const k = kpiRes.data as unknown as SiteKpis | null;
  const issued = (sals ?? []).filter((x) => x.kind === "sal").reduce((a, x) => a + Number(x.amount ?? 0), 0);
  const executed = k ? (k.revenue * k.progress_pct) / 100 : 0;
  const hasFinal = (sals ?? []).some((x) => x.kind === "final");
  const lastSal = [...(sals ?? [])].filter((x) => x.kind === "sal").pop();
  const lastFinal = [...(sals ?? [])].filter((x) => x.kind === "final").pop();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink-900">Stati di avanzamento lavori</h2>
          <p className="text-sm text-ink-500">Documenti per il committente: non contengono costi interni né margini.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`/api/report/cantiere/${id}`} variant="secondary" prefetch={false} target="_blank"><FileText size={16} />Report interno PDF</ButtonLink>
          <ButtonLink href={`/app/cantieri/${id}/sal/nuovo?tipo=final`} variant="secondary"><FileCheck2 size={16} />Relazione di fine lavori</ButtonLink>
          <ButtonLink href={`/app/cantieri/${id}/sal/nuovo?tipo=sal`}><FilePlus2 size={16} />Nuovo SAL</ButtonLink>
        </div>
      </div>

      {k && (
        <div className="grid gap-4 sm:grid-cols-4">
          <Stat label="Importo lavori" value={fmtEur(k.revenue)} sub={`Contratto ${fmtEur(k.contract_value)} + varianti ${fmtEur(k.variations_approved)}`} />
          <Stat label="Avanzamento" value={fmtPct(k.progress_pct)} />
          <Stat label="Lavori eseguiti" value={fmtEur(executed)} />
          <Stat label="Da contabilizzare" value={fmtEur(Math.max(0, executed - issued))} sub={`Già emessi SAL per ${fmtEur(issued)}`} />
        </div>
      )}
      {kpiRes.error && <Alert tone="red">Impossibile calcolare l&apos;avanzamento del cantiere.</Alert>}
      {hasFinal && <Alert tone="green">La relazione di fine lavori è già stata emessa.</Alert>}

      <Card>
        <CardHeader title="Documenti emessi" />
        {error ? (
          <div className="p-5"><Alert tone="red">Impossibile caricare i SAL.</Alert></div>
        ) : !sals?.length ? (
          <div className="p-5">
            <EmptyState title="Nessun SAL emesso" text="Crea il primo SAL: l'importo è calcolato dall'avanzamento delle fasi meno i SAL precedenti." />
          </div>
        ) : (
          <Table>
            <thead>
              <tr><Th>Documento</Th><Th>Periodo</Th><Th className="text-right">Avanzamento</Th><Th className="text-right">Importo</Th><Th>Emesso il</Th><Th /></tr>
            </thead>
            <tbody>
              {sals.map((x) => (
                <tr key={x.id}>
                  <Td className="font-medium">{x.kind === "final" ? <Badge tone="green">Relazione finale</Badge> : `SAL n. ${x.number}`}</Td>
                  <Td>{x.period_from || x.period_to ? `${fmtDate(x.period_from)} – ${fmtDate(x.period_to)}` : "–"}</Td>
                  <Td className="text-right">{fmtPct(x.progress_pct)}</Td>
                  <Td className="text-right">{fmtEur2(x.amount)}</Td>
                  <Td>{fmtDate(x.created_at)}</Td>
                  <Td>
                    <div className="flex justify-end gap-2">
                      <ButtonLink href={`/api/report/sal/${x.id}`} size="sm" variant="secondary" prefetch={false} target="_blank"><FileText size={14} />PDF</ButtonLink>
                      {(x.id === lastSal?.id || x.id === lastFinal?.id) && <DeleteSalButton id={x.id} siteId={id} />}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
