import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { BellRing, CalendarPlus, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDaysISO, fmtDate, todayISO } from "@/lib/format";
import { Alert, Badge, ButtonLink, Card, EmptyState, PageHeader, Table, Td, Th, cx } from "@/components/ui";
import { PageSkeleton } from "@/components/ufficio/skeleton";
import { ConfirmAction } from "@/components/ufficio/confirm-action";
import { DeadlineModalButton, DoneButton, SCOPE_LABEL, type DeadlineScope } from "@/components/ufficio/deadlines";
import { deleteDeadline, reopenDeadline } from "./actions";

export const metadata: Metadata = { title: "Scadenze" };

type SP = { ambito?: string; stato?: string };
const STATI = [
  { key: "aperte", label: "Da fare" },
  { key: "scadute", label: "Scadute" },
  { key: "30", label: "Entro 30 giorni" },
  { key: "future", label: "Future" },
  { key: "completate", label: "Completate" },
] as const;

export default function Page({ searchParams }: { searchParams: Promise<SP> }) {
  return (
    <Suspense fallback={<PageSkeleton title="Scadenze" />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

const daysBetween = (a: string, b: string) => Math.round((new Date(b + "T12:00:00").getTime() - new Date(a + "T12:00:00").getTime()) / 86400000);

async function Content({ searchParams }: { searchParams: Promise<SP> }) {
  await requireOffice();
  const sp = await searchParams;
  const ambito = (["company", "employee", "vehicle", "site"].includes(sp.ambito ?? "") ? sp.ambito : "tutti") as DeadlineScope | "tutti";
  const stato = (STATI.find((s) => s.key === sp.stato)?.key ?? "aperte") as (typeof STATI)[number]["key"];
  const today = todayISO();
  const in30 = addDaysISO(today, 30);
  const supabase = await createClient();
  const [dl, emps, vehs, sites] = await Promise.all([
    supabase.from("deadlines").select("*").order("due_date"),
    supabase.from("employees").select("id, full_name, active").order("full_name"),
    supabase.from("vehicles").select("id, name, plate, active").order("name"),
    supabase.from("sites").select("id, name, code, status").order("name"),
  ]);
  if (dl.error) return <Alert tone="red">Impossibile caricare le scadenze. Ricarica la pagina.</Alert>;

  const empOpts = (emps.data ?? []).filter((e) => e.active).map((e) => ({ id: e.id, name: e.full_name }));
  const vehOpts = (vehs.data ?? []).filter((v) => v.active).map((v) => ({ id: v.id, name: v.plate ? `${v.name} (${v.plate})` : v.name }));
  const siteOpts = (sites.data ?? []).filter((x) => x.status !== "closed").map((x) => ({ id: x.id, name: x.code ? `${x.code} · ${x.name}` : x.name }));
  const refName = new Map<string, string>([
    ...(emps.data ?? []).map((e) => [e.id, e.full_name] as [string, string]),
    ...(vehs.data ?? []).map((v) => [v.id, v.plate ? `${v.name} (${v.plate})` : v.name] as [string, string]),
    ...(sites.data ?? []).map((x) => [x.id, x.name] as [string, string]),
  ]);

  const all = (dl.data ?? []).filter((d) => ambito === "tutti" || d.scope === ambito);
  const match = (d: (typeof all)[number], k: string) =>
    k === "completate" ? d.done
    : d.done ? false
    : k === "scadute" ? d.due_date < today
    : k === "30" ? d.due_date >= today && d.due_date <= in30
    : k === "future" ? d.due_date > in30
    : true;
  const rows = all.filter((d) => match(d, stato));
  if (stato === "completate") rows.reverse();
  const count = (k: string) => all.filter((d) => match(d, k)).length;
  const href = (p: Partial<SP>) => {
    const q = new URLSearchParams({ ambito: p.ambito ?? ambito, stato: p.stato ?? stato });
    return `/app/scadenze?${q}`;
  };
  const formProps = { today, employees: empOpts, vehicles: vehOpts, sites: siteOpts };

  return (
    <>
      <PageHeader
        title="Scadenze"
        subtitle="DURC, polizze, visite mediche, patentini, revisioni: tutto in un posto, con avviso nel menu 15 giorni prima."
        actions={
          <>
            <ButtonLink variant="secondary" href="/app/scadenze/ics" prefetch={false}><CalendarPlus className="h-4 w-4" /> Esporta nel calendario</ButtonLink>
            <DeadlineModalButton label="Nuova scadenza" icon={<Plus className="h-4 w-4" />} {...formProps} />
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {STATI.map((s) => {
          const n = count(s.key);
          return (
            <Link key={s.key} href={href({ stato: s.key })} className={cx("rounded-full px-3 py-1 text-sm font-medium ring-1", stato === s.key ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-700 ring-ink-200 hover:bg-ink-50")}>
              {s.label} <span className={cx("ml-1 text-xs", s.key === "scadute" && n > 0 && stato !== s.key && "font-bold text-bad")}>{n}</span>
            </Link>
          );
        })}
        <span className="mx-2 hidden h-5 w-px bg-ink-200 sm:block" />
        {(["tutti", "company", "employee", "vehicle", "site"] as const).map((a) => (
          <Link key={a} href={href({ ambito: a })} className={cx("rounded-lg px-2.5 py-1 text-sm", ambito === a ? "bg-brand-100 font-semibold text-brand-800" : "text-ink-600 hover:bg-ink-100")}>
            {a === "tutti" ? "Tutti" : SCOPE_LABEL[a]}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<BellRing className="h-8 w-8" />}
          title={stato === "scadute" ? "Nessuna scadenza scaduta" : "Nessuna scadenza in questa vista"}
          text="Aggiungi le scadenze di azienda, dipendenti, mezzi e cantieri: usa i modelli rapidi (DURC, revisione, visita medica…) per fare prima."
          action={<DeadlineModalButton label="Aggiungi scadenza" {...formProps} />}
        />
      ) : (
        <Card>
          <Table>
            <thead>
              <tr><Th>Stato</Th><Th>Scadenza</Th><Th>Riguarda</Th><Th>Data</Th><Th>Note</Th><Th className="text-right">Azioni</Th></tr>
            </thead>
            <tbody>
              {rows.map((d) => {
                const diff = daysBetween(today, d.due_date);
                const ref = d.employee_id ?? d.vehicle_id ?? d.site_id;
                return (
                  <tr key={d.id} className={cx(!d.done && diff < 0 && "bg-red-50/40")}>
                    <Td>
                      {d.done ? <Badge tone="green">Fatta</Badge>
                        : diff < 0 ? <Badge tone="red">Scaduta da {-diff} {-diff === 1 ? "giorno" : "giorni"}</Badge>
                        : diff === 0 ? <Badge tone="red">Scade oggi</Badge>
                        : diff <= 30 ? <Badge tone="amber">Tra {diff} {diff === 1 ? "giorno" : "giorni"}</Badge>
                        : <Badge>Tra {diff} giorni</Badge>}
                    </Td>
                    <Td className="font-medium text-ink-900">{d.title}</Td>
                    <Td className="text-ink-600">
                      <span className="text-xs text-ink-400">{SCOPE_LABEL[d.scope as DeadlineScope]}</span>
                      {ref && <span className="block">{refName.get(ref) ?? "–"}</span>}
                    </Td>
                    <Td className="whitespace-nowrap">{fmtDate(d.due_date)}</Td>
                    <Td className="max-w-xs truncate text-ink-600" title={d.notes ?? undefined}>{d.notes ?? ""}</Td>
                    <Td className="whitespace-nowrap text-right">
                      <div className="flex justify-end gap-1">
                        {d.done ? (
                          <ConfirmAction action={reopenDeadline.bind(null, d.id)} title="Riapri"><RotateCcw className="h-4 w-4" /> Riapri</ConfirmAction>
                        ) : (
                          <DoneButton id={d.id} title={d.title} due={d.due_date} />
                        )}
                        <DeadlineModalButton
                          label={<Pencil className="h-4 w-4" />}
                          variant="ghost"
                          size="sm"
                          {...formProps}
                          initial={{ id: d.id, scope: d.scope as DeadlineScope, title: d.title, due_date: d.due_date, notes: d.notes, employee_id: d.employee_id, vehicle_id: d.vehicle_id, site_id: d.site_id }}
                        />
                        <ConfirmAction action={deleteDeadline.bind(null, d.id)} confirm={`Eliminare la scadenza "${d.title}"?`} title="Elimina">
                          <Trash2 className="h-4 w-4 text-ink-400" />
                        </ConfirmAction>
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
      )}
      <p className="mt-4 text-xs text-ink-500">
        &quot;Esporta nel calendario&quot; scarica un file .ics con tutte le scadenze da fare: aprilo con Google Calendar, Outlook o il calendario del telefono. Ogni scadenza ha un promemoria 7 giorni prima.
      </p>
    </>
  );
}
