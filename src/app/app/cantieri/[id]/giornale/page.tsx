import { Suspense } from "react";
import Link from "next/link";
import { AlertTriangle, BookOpen, CheckCircle2, RotateCcw } from "lucide-react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { EVENT_KIND_LABEL } from "@/lib/labels";
import { fmtDate, fmtDateTime, todayISO } from "@/lib/format";
import { Alert, Badge, Card, CardHeader, cx, EmptyState, Field, Input, Select, Textarea } from "@/components/ui";
import { PageSkeleton } from "@/components/cantiere/bits";
import { ActionForm, InlineAction, SubmitButton } from "@/components/cantiere/forms";
import { createEventAction, toggleEventResolvedAction } from "../../actions";

type P = Promise<{ id: string }>;
type SP = Promise<{ tipo?: string; aperte?: string }>;

export default function JournalPage({ params, searchParams }: { params: P; searchParams: SP }) {
  return (
    <Suspense fallback={<PageSkeleton rows={2} />}>
      <Journal params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Journal({ params, searchParams }: { params: P; searchParams: SP }) {
  await requireOffice();
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("site_events").select("*, author:profiles(full_name)").eq("site_id", id)
    .order("event_date", { ascending: false }).order("created_at", { ascending: false }).limit(300);
  if (error) return <Alert tone="red">Impossibile caricare il giornale dei lavori. Riprova.</Alert>;
  const all = data ?? [];
  const openIssues = all.filter((e) => e.kind === "issue" && !e.resolved);
  const rows = all.filter((e) => (!sp.tipo || e.kind === sp.tipo) && (sp.aperte !== "1" || (e.kind === "issue" && !e.resolved)));
  const toggle = toggleEventResolvedAction.bind(null, id);
  const base = `/app/cantieri/${id}/giornale`;
  const kinds = Object.keys(EVENT_KIND_LABEL).filter((k) => all.some((e) => e.kind === k));

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        {openIssues.length > 0 && (
          <Alert tone="red">
            <span className="inline-flex items-center gap-2 font-semibold"><AlertTriangle size={16} /> {openIssues.length} segnalazion{openIssues.length === 1 ? "e aperta" : "i aperte"}</span>
            {sp.aperte !== "1" && <Link href={`${base}?aperte=1`} className="ml-2 underline">mostra solo queste</Link>}
          </Alert>
        )}
        <div className="flex flex-wrap gap-1.5">
          <Chip href={base} active={!sp.tipo && sp.aperte !== "1"} label="Tutto" />
          {kinds.map((k) => <Chip key={k} href={`${base}?tipo=${k}`} active={sp.tipo === k} label={EVENT_KIND_LABEL[k]} />)}
        </div>
        {rows.length === 0 ? (
          <EmptyState icon={<BookOpen size={32} />} title={all.length ? "Nessuna voce con questi filtri" : "Giornale dei lavori vuoto"}
            text="Note, problemi, meteo, sopralluoghi e traguardi del cantiere. Il capocantiere li inserisce dal telefono, tu anche da qui." />
        ) : (
          <Card>
            <ul className="divide-y divide-ink-100">
              {rows.map((e) => {
                const issue = e.kind === "issue";
                return (
                  <li key={e.id} className={cx("px-5 py-4", issue && !e.resolved && "bg-red-50/50")}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={issue ? (e.resolved ? "green" : "red") : e.kind === "milestone" ? "brand" : "neutral"}>{EVENT_KIND_LABEL[e.kind] ?? e.kind}</Badge>
                          <p className="font-semibold text-ink-900">{e.title}</p>
                          {issue && e.resolved && <span className="inline-flex items-center gap-1 text-xs font-medium text-ok"><CheckCircle2 size={13} /> Risolto</span>}
                        </div>
                        {e.body && <p className="mt-1 whitespace-pre-line text-sm text-ink-700">{e.body}</p>}
                        <p className="mt-1 text-xs text-ink-500">{fmtDate(e.event_date)} · {e.author?.full_name ?? "—"} · inserito {fmtDateTime(e.created_at)}</p>
                      </div>
                      {issue && (
                        <InlineAction action={toggle} fields={{ id: e.id, resolved: e.resolved ? "false" : "true" }} variant={e.resolved ? "ghost" : "secondary"}>
                          {e.resolved ? <><RotateCcw size={14} /> Riapri</> : <><CheckCircle2 size={14} /> Segna risolto</>}
                        </InlineAction>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </div>

      <Card className="h-fit">
        <CardHeader title="Nuova voce di giornale" />
        <ActionForm action={createEventAction.bind(null, id)} resetOnSuccess className="space-y-3 p-5">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tipo">
              <Select name="kind" defaultValue="note">
                {Object.entries(EVENT_KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </Select>
            </Field>
            <Field label="Data"><Input type="date" name="event_date" defaultValue={todayISO()} /></Field>
          </div>
          <Field label="Titolo *"><Input name="title" required maxLength={200} placeholder="Es. Sopralluogo DL, pioggia, interferenza Enel" /></Field>
          <Field label="Dettagli"><Textarea name="body" rows={4} /></Field>
          <div className="flex justify-end"><SubmitButton>Aggiungi</SubmitButton></div>
        </ActionForm>
      </Card>
    </div>
  );
}

function Chip({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link href={href} className={cx("rounded-full px-3 py-1 text-xs font-medium ring-1",
      active ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-700 ring-ink-200 hover:bg-ink-50")}>{label}</Link>
  );
}
