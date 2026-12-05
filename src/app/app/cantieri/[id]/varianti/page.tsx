import { Suspense } from "react";
import { FilePlus2 } from "lucide-react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { VARIATION_STATUS_LABEL } from "@/lib/labels";
import { fmtDate, fmtEur } from "@/lib/format";
import { Alert, Card, CardHeader, cx, EmptyState, Field, Input, Select, StatusBadge, Textarea } from "@/components/ui";
import { KpiTile, PageSkeleton } from "@/components/cantiere/bits";
import { ActionForm, SubmitButton } from "@/components/cantiere/forms";
import { createVariationAction, updateVariationAction } from "../../actions";

type P = Promise<{ id: string }>;
const STATUSES = ["proposed", "approved", "invoiced", "rejected"];

export default function VariationsPage({ params }: { params: P }) {
  return (
    <Suspense fallback={<PageSkeleton rows={2} />}>
      <Variations params={params} />
    </Suspense>
  );
}

async function Variations({ params }: { params: P }) {
  await requireOffice();
  const { id } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("variations").select("*, author:profiles(full_name)").eq("site_id", id).order("created_at", { ascending: false });
  if (error) return <Alert tone="red">Impossibile caricare le varianti. Riprova.</Alert>;
  const rows = data ?? [];
  const sum = (st: string) => rows.filter((r) => r.status === st).reduce((s, r) => s + Number(r.amount), 0);
  const toInvoice = sum("approved");
  const proposed = sum("proposed");
  const toValue = rows.filter((r) => r.status === "proposed" && Number(r.amount) === 0).length;
  const update = updateVariationAction.bind(null, id);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile label="Lavori extra da fatturare" value={fmtEur(toInvoice)} tone={toInvoice > 0 ? "brand" : undefined} sub="Varianti approvate non ancora fatturate" />
        <KpiTile label="Proposte in attesa" value={fmtEur(proposed)} tone={proposed > 0 || toValue > 0 ? "amber" : undefined}
          sub={toValue > 0 ? `${toValue} ancora da valorizzare` : "Da far approvare al committente"} />
        <KpiTile label="Già fatturate" value={fmtEur(sum("invoiced"))} />
        <KpiTile label="Respinte" value={fmtEur(sum("rejected"))} sub={`${rows.filter((r) => r.status === "rejected").length} varianti`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Varianti e lavori extra" subtitle="Approvate e fatturate si sommano al ricavo del cantiere" />
          {rows.length === 0 ? (
            <div className="p-5"><EmptyState icon={<FilePlus2 size={32} />} title="Nessuna variante" text="Registra qui ogni lavoro extra richiesto dal committente o segnalato dal capocantiere: nulla si perde e tutto arriva in fattura." /></div>
          ) : (
            <ul className="divide-y divide-ink-100">
              {rows.map((v) => (
                <li key={v.id} className={cx("px-5 py-4", v.status === "approved" && "bg-brand-50/40")}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-ink-900">{v.title}</p>
                        <StatusBadge status={v.status} />
                        {v.status === "approved" && <span className="text-xs font-semibold text-brand-700">da fatturare</span>}
                      </div>
                      {v.description && <p className="mt-1 text-sm text-ink-600">{v.description}</p>}
                      <p className="mt-1 text-xs text-ink-500">
                        {fmtDate(v.created_at)}{v.author?.full_name ? ` · inserita da ${v.author.full_name}` : ""}{v.requested_by ? ` · richiesta da ${v.requested_by}` : ""}
                      </p>
                    </div>
                    <p className="tabular text-lg font-bold text-ink-900">{Number(v.amount) > 0 ? fmtEur(v.amount) : <span className="text-sm font-medium text-amber-700">da valorizzare</span>}</p>
                  </div>
                  <ActionForm action={update} showSuccess={false} className="mt-3">
                    <input type="hidden" name="id" value={v.id} />
                    <div className="flex flex-wrap items-end gap-2">
                      <label className="text-xs font-semibold text-ink-600">Stato
                        <Select name="status" defaultValue={v.status} className="mt-1 h-9 w-40">
                          {STATUSES.map((s) => <option key={s} value={s}>{VARIATION_STATUS_LABEL[s]}</option>)}
                        </Select>
                      </label>
                      <label className="text-xs font-semibold text-ink-600">Importo (€)
                        <Input name="amount" inputMode="decimal" defaultValue={String(v.amount).replace(".", ",")} className="mt-1 h-9 w-36 text-right" />
                      </label>
                      <SubmitButton variant="secondary" size="sm" className="h-9">Aggiorna</SubmitButton>
                    </div>
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="h-fit">
          <CardHeader title="Nuova variante" />
          <ActionForm action={createVariationAction.bind(null, id)} resetOnSuccess className="space-y-3 p-5">
            <Field label="Titolo *"><Input name="title" required maxLength={200} placeholder="Es. Allaccio aggiuntivo lotto 7" /></Field>
            <Field label="Descrizione"><Textarea name="description" placeholder="Cosa è stato richiesto, quantità, riferimenti" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Importo (€)"><Input name="amount" inputMode="decimal" placeholder="0,00" className="text-right" /></Field>
              <Field label="Stato">
                <Select name="status" defaultValue="proposed">
                  {STATUSES.map((s) => <option key={s} value={s}>{VARIATION_STATUS_LABEL[s]}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Richiesta da"><Input name="requested_by" maxLength={200} placeholder="Es. DL ing. Rossi" /></Field>
            <div className="flex justify-end"><SubmitButton>Registra variante</SubmitButton></div>
          </ActionForm>
        </Card>
      </div>
    </div>
  );
}
