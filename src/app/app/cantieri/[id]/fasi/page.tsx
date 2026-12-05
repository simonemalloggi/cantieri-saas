import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { COST_CATEGORY_LABEL } from "@/lib/labels";
import { fmtEur } from "@/lib/format";
import { Alert } from "@/components/ui";
import { PageSkeleton } from "@/components/cantiere/bits";
import { getSite } from "@/components/cantiere/data";
import { emptyLines, type PlanCat, type PlanPhase } from "@/components/cantiere/plan";
import { PlanScreen } from "@/components/cantiere/plan-screen";

type P = Promise<{ id: string }>;

export default function PhasesPage({ params }: { params: P }) {
  return (
    <Suspense fallback={<PageSkeleton rows={1} />}>
      <Phases params={params} />
    </Suspense>
  );
}

async function Phases({ params }: { params: P }) {
  await requireOffice();
  const { id } = await params;
  const site = await getSite(id);
  if (!site) notFound();
  const supabase = await createClient();
  const [fin, ph, bl] = await Promise.all([
    supabase.from("site_financials").select("contract_value").eq("site_id", id).maybeSingle(),
    supabase.from("site_phases").select("*").eq("site_id", id).order("sort").order("name"),
    supabase.from("site_budget_lines").select("phase_id, category, amount").eq("site_id", id),
  ]);
  if (ph.error || bl.error) return <Alert tone="red">Impossibile caricare fasi e budget. Riprova.</Alert>;

  const phases: PlanPhase[] = (ph.data ?? []).map((p) => {
    const lines = emptyLines();
    for (const l of bl.data ?? []) if (l.phase_id === p.id) lines[l.category as PlanCat] += Number(l.amount);
    return {
      key: p.id, id: p.id, name: p.name, planned_start: p.planned_start ?? "", planned_end: p.planned_end ?? "",
      progress_pct: Number(p.progress_pct), lines,
    };
  });
  const loose = (bl.data ?? []).filter((l) => !l.phase_id);
  const last = (ph.data ?? []).map((p) => p.progress_updated_at).filter(Boolean).sort().at(-1) ?? null;

  return (
    <div className="space-y-4">
      {loose.length > 0 && (
        <Alert tone="neutral">
          Ci sono righe di budget non collegate a una fase ({loose.map((l) => `${COST_CATEGORY_LABEL[l.category] ?? l.category} ${fmtEur(l.amount)}`).join(", ")}):
          restano conteggiate nel cantiere e non vengono modificate da questa pagina.
        </Alert>
      )}
      <PlanScreen
        key={phases.map((p) => p.id).join(",")}
        siteId={id} initialContract={Number(fin.data?.contract_value ?? 0)} initialPhases={phases} lastProgressUpdate={last} />
    </div>
  );
}
