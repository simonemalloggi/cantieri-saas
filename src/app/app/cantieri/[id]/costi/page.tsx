import { Suspense } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { COST_CATEGORY_LABEL, EXPENSE_KIND_LABEL } from "@/lib/labels";
import { addDaysISO, fmtDate, fmtEur, fmtEur2, fmtHours, fmtNum, todayISO } from "@/lib/format";
import { Alert, Button, Card, cx, EmptyState, Input, StatusBadge, Table, Td, Th } from "@/components/ui";
import { PageSkeleton } from "@/components/cantiere/bits";
import { signedUrls } from "@/components/cantiere/data";
import { isISODate, makeRateLookup, type Rate } from "@/components/cantiere/util";

type P = Promise<{ id: string }>;
type SP = Promise<{ dal?: string; al?: string; sez?: string }>;
const SECTIONS = [
  { id: "ore", label: "Ore" },
  { id: "mezzi", label: "Mezzi" },
  { id: "materiali", label: "Materiali" },
  { id: "spese", label: "Spese e documenti" },
  { id: "conferimenti", label: "Conferimenti" },
] as const;
type Sec = (typeof SECTIONS)[number]["id"];

export default function CostsPage({ params, searchParams }: { params: P; searchParams: SP }) {
  return (
    <Suspense fallback={<PageSkeleton rows={2} />}>
      <Costs params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Costs({ params, searchParams }: { params: P; searchParams: SP }) {
  await requireOffice();
  const { id } = await params;
  const sp = await searchParams;
  const today = todayISO();
  const from = isISODate(sp.dal) ? sp.dal : null;
  const to = isISODate(sp.al) ? sp.al : null;
  const sec: Sec = (SECTIONS.find((s) => s.id === sp.sez)?.id ?? "ore") as Sec;
  const supabase = await createClient();

  const range = <T extends { gte: (c: string, v: string) => T; lte: (c: string, v: string) => T }>(q: T, col: string) => {
    let r = q;
    if (from) r = r.gte(col, from);
    if (to) r = r.lte(col, to);
    return r;
  };

  const [ts, eq, mu, ex, wt, rates] = await Promise.all([
    range(supabase.from("timesheets").select("id, work_date, start_time, end_time, break_minutes, hours, status, notes, employee_id, employee:employees(full_name), phase:site_phases(name)").eq("site_id", id), "work_date").order("work_date", { ascending: false }).limit(1000),
    range(supabase.from("equipment_usage").select("id, work_date, hours, status, vehicle_id, vehicle:vehicles(name, plate), employee:employees(full_name), phase:site_phases(name)").eq("site_id", id), "work_date").order("work_date", { ascending: false }).limit(1000),
    range(supabase.from("material_usage").select("id, work_date, quantity, unit, unit_price, description, status, material:materials(name, unit, default_price), phase:site_phases(name)").eq("site_id", id), "work_date").order("work_date", { ascending: false }).limit(1000),
    range(supabase.from("expenses").select("id, kind, category, supplier_name, doc_number, doc_date, amount, liters, description, photo_path, status, linked_invoice_id, created_at, phase:site_phases(name)").eq("site_id", id), "doc_date").order("doc_date", { ascending: false, nullsFirst: true }).limit(1000),
    range(supabase.from("waste_transfers").select("id, transfer_date, cer_code, description, quantity_t, trips, destination, fir_number, cost").eq("site_id", id), "transfer_date").order("transfer_date", { ascending: false }).limit(1000),
    supabase.from("cost_rates").select("employee_id, vehicle_id, hourly_cost, valid_from"),
  ]);
  const failed = [ts, eq, mu, ex, wt].some((r) => r.error);
  const truncated = [ts, eq, mu, ex, wt].some((r) => (r.data?.length ?? 0) >= 1000);
  const rate = makeRateLookup((rates.data ?? []) as Rate[]);
  const ok = (s: string) => s !== "rejected";

  const ore = (ts.data ?? []).map((r) => ({ ...r, cost: Number(r.hours) * rate("e", r.employee_id, r.work_date) }));
  const mezzi = (eq.data ?? []).map((r) => ({ ...r, cost: Number(r.hours) * rate("v", r.vehicle_id, r.work_date) }));
  const materiali = (mu.data ?? []).map((r) => ({ ...r, price: Number(r.unit_price ?? r.material?.default_price ?? 0), cost: Number(r.quantity) * Number(r.unit_price ?? r.material?.default_price ?? 0) }));
  const spese = ex.data ?? [];
  const conf = wt.data ?? [];

  const totals: Record<Sec, { amount: number; pending: number; n: number }> = {
    ore: { amount: ore.filter((r) => ok(r.status)).reduce((s, r) => s + r.cost, 0), pending: ore.filter((r) => r.status === "pending").length, n: ore.length },
    mezzi: { amount: mezzi.filter((r) => ok(r.status)).reduce((s, r) => s + r.cost, 0), pending: mezzi.filter((r) => r.status === "pending").length, n: mezzi.length },
    materiali: { amount: materiali.filter((r) => ok(r.status)).reduce((s, r) => s + r.cost, 0), pending: materiali.filter((r) => r.status === "pending").length, n: materiali.length },
    spese: { amount: spese.filter((r) => ok(r.status) && !r.linked_invoice_id).reduce((s, r) => s + Number(r.amount ?? 0), 0), pending: spese.filter((r) => r.status === "pending").length, n: spese.length },
    conferimenti: { amount: conf.reduce((s, r) => s + Number(r.cost ?? 0), 0), pending: 0, n: conf.length },
  };
  const grand = Object.values(totals).reduce((s, t) => s + t.amount, 0);
  const pendingAll = Object.values(totals).reduce((s, t) => s + t.pending, 0);

  const base = `/app/cantieri/${id}/costi`;
  const qs = (patch: Record<string, string | null | undefined>) => {
    const p = new URLSearchParams();
    const m = { dal: from, al: to, sez: sec, ...patch };
    for (const [k, v] of Object.entries(m)) if (v) p.set(k, v);
    return `${base}?${p}`;
  };
  const monthStart = today.slice(0, 8) + "01";
  const prevMonthEnd = addDaysISO(monthStart, -1);
  const prevMonthStart = prevMonthEnd.slice(0, 8) + "01";
  const presets = [
    { label: "Tutto", dal: null, al: null },
    { label: "Ultimi 7 giorni", dal: addDaysISO(today, -6), al: today },
    { label: "Questo mese", dal: monthStart, al: today },
    { label: "Mese scorso", dal: prevMonthStart, al: prevMonthEnd },
  ];

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <form action={base} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="sez" value={sec} />
            <label className="text-xs font-semibold text-ink-700">Dal<Input type="date" name="dal" defaultValue={from ?? ""} className="mt-1 w-40" /></label>
            <label className="text-xs font-semibold text-ink-700">Al<Input type="date" name="al" defaultValue={to ?? ""} className="mt-1 w-40" /></label>
            <Button type="submit" variant="secondary">Applica</Button>
          </form>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => {
              const active = (p.dal ?? null) === from && (p.al ?? null) === to;
              return (
                <Link key={p.label} href={qs({ dal: p.dal, al: p.al })}
                  className={cx("rounded-full px-3 py-1 text-xs font-medium ring-1", active ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-700 ring-ink-200 hover:bg-ink-50")}>
                  {p.label}
                </Link>
              );
            })}
          </div>
        </div>
      </Card>

      {failed && <Alert tone="red">Alcuni dati non sono stati caricati. Riprova.</Alert>}
      {truncated && <Alert tone="amber">Sono mostrate solo le 1000 registrazioni più recenti per sezione: i totali potrebbero essere parziali. Restringi il periodo con i filtri.</Alert>}
      {pendingAll > 0 && (
        <Alert tone="amber">
          {pendingAll} registrazioni del periodo sono ancora da validare e sono già incluse nei totali.{" "}
          <Link href={`/app/validazioni?cantiere=${id}`} className="font-semibold underline">Vai alle validazioni →</Link>
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {SECTIONS.map((s) => (
          <Link key={s.id} href={qs({ sez: s.id })}
            className={cx("rounded-xl p-3 ring-1 transition-colors", sec === s.id ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-900 ring-ink-200 hover:bg-ink-50")}>
            <p className={cx("text-xs font-medium", sec === s.id ? "text-ink-300" : "text-ink-500")}>{s.label}</p>
            <p className="tabular mt-1 text-lg font-bold">{fmtEur(totals[s.id].amount)}</p>
            <p className={cx("text-[11px]", sec === s.id ? "text-ink-300" : "text-ink-500")}>
              {totals[s.id].n} righe{totals[s.id].pending > 0 && <> · <span className={sec === s.id ? "text-brand-300" : "text-amber-700"}>{totals[s.id].pending} da validare</span></>}
            </p>
          </Link>
        ))}
        <div className="rounded-xl bg-brand-50 p-3 ring-1 ring-brand-200">
          <p className="text-xs font-medium text-brand-800">Totale periodo</p>
          <p className="tabular mt-1 text-lg font-bold text-brand-900">{fmtEur(grand)}</p>
          <p className="text-[11px] text-brand-800">esclusi i respinti</p>
        </div>
      </div>

      <Card>
        {sec === "ore" && (ore.length === 0 ? <Empty what="ore registrate" /> : (
          <Table>
            <thead><tr><Th>Data</Th><Th>Dipendente</Th><Th>Fase</Th><Th>Orario</Th><Th className="text-right">Ore</Th><Th className="text-right">Costo</Th><Th>Stato</Th></tr></thead>
            <tbody>
              {ore.map((r) => (
                <tr key={r.id} className={cx(r.status === "rejected" && "opacity-50")}>
                  <Td className="whitespace-nowrap">{fmtDate(r.work_date)}</Td>
                  <Td className="font-medium">{r.employee?.full_name ?? "—"}{r.notes && <p className="text-xs font-normal text-ink-500">{r.notes}</p>}</Td>
                  <Td className="text-ink-600">{r.phase?.name ?? "—"}</Td>
                  <Td className="whitespace-nowrap text-ink-600">{r.start_time.slice(0, 5)}–{r.end_time.slice(0, 5)}{r.break_minutes ? ` (pausa ${r.break_minutes}′)` : ""}</Td>
                  <Td className="text-right">{fmtHours(r.hours)}</Td>
                  <Td className="text-right">{r.cost ? fmtEur2(r.cost) : <span className="text-xs text-amber-700">costo orario mancante</span>}</Td>
                  <Td><StatusBadge status={r.status} /></Td>
                </tr>
              ))}
              <TotalRow cols={4} label="Totale ore" extra={fmtHours(ore.filter((r) => ok(r.status)).reduce((s, r) => s + Number(r.hours), 0))} amount={totals.ore.amount} />
            </tbody>
          </Table>
        ))}

        {sec === "mezzi" && (mezzi.length === 0 ? <Empty what="ore macchina registrate" /> : (
          <Table>
            <thead><tr><Th>Data</Th><Th>Mezzo</Th><Th>Operatore</Th><Th>Fase</Th><Th className="text-right">Ore</Th><Th className="text-right">Costo</Th><Th>Stato</Th></tr></thead>
            <tbody>
              {mezzi.map((r) => (
                <tr key={r.id} className={cx(r.status === "rejected" && "opacity-50")}>
                  <Td className="whitespace-nowrap">{fmtDate(r.work_date)}</Td>
                  <Td className="font-medium">{r.vehicle?.name ?? "—"}{r.vehicle?.plate && <span className="ml-1 text-xs font-normal text-ink-500">{r.vehicle.plate}</span>}</Td>
                  <Td className="text-ink-600">{r.employee?.full_name ?? "—"}</Td>
                  <Td className="text-ink-600">{r.phase?.name ?? "—"}</Td>
                  <Td className="text-right">{fmtHours(r.hours)}</Td>
                  <Td className="text-right">{r.cost ? fmtEur2(r.cost) : <span className="text-xs text-amber-700">costo orario mancante</span>}</Td>
                  <Td><StatusBadge status={r.status} /></Td>
                </tr>
              ))}
              <TotalRow cols={4} label="Totale ore macchina" extra={fmtHours(mezzi.filter((r) => ok(r.status)).reduce((s, r) => s + Number(r.hours), 0))} amount={totals.mezzi.amount} />
            </tbody>
          </Table>
        ))}

        {sec === "materiali" && (materiali.length === 0 ? <Empty what="materiali registrati" /> : (
          <Table>
            <thead><tr><Th>Data</Th><Th>Materiale</Th><Th>Fase</Th><Th className="text-right">Quantità</Th><Th className="text-right">Prezzo</Th><Th className="text-right">Importo</Th><Th>Stato</Th></tr></thead>
            <tbody>
              {materiali.map((r) => (
                <tr key={r.id} className={cx(r.status === "rejected" && "opacity-50")}>
                  <Td className="whitespace-nowrap">{fmtDate(r.work_date)}</Td>
                  <Td className="font-medium">{r.material?.name ?? r.description ?? "—"}</Td>
                  <Td className="text-ink-600">{r.phase?.name ?? "—"}</Td>
                  <Td className="text-right">{fmtNum(r.quantity)} {r.unit ?? r.material?.unit ?? ""}</Td>
                  <Td className="text-right text-ink-600">{r.price ? fmtEur2(r.price) : <span className="text-xs text-amber-700">senza prezzo</span>}</Td>
                  <Td className="text-right">{fmtEur2(r.cost)}</Td>
                  <Td><StatusBadge status={r.status} /></Td>
                </tr>
              ))}
              <TotalRow cols={5} label="Totale materiali" amount={totals.materiali.amount} />
            </tbody>
          </Table>
        ))}

        {sec === "spese" && (spese.length === 0 ? <Empty what="documenti o spese" /> : <ExpensesTable rows={spese} total={totals.spese.amount} />)}

        {sec === "conferimenti" && (conf.length === 0 ? <Empty what="conferimenti" link={`/app/cantieri/${id}/conferimenti`} /> : (
          <Table>
            <thead><tr><Th>Data</Th><Th>CER</Th><Th>Descrizione</Th><Th className="text-right">Tonnellate</Th><Th className="text-right">Viaggi</Th><Th>Destinazione</Th><Th>FIR</Th><Th className="text-right">Costo</Th></tr></thead>
            <tbody>
              {conf.map((r) => (
                <tr key={r.id}>
                  <Td className="whitespace-nowrap">{fmtDate(r.transfer_date)}</Td>
                  <Td className="whitespace-nowrap font-mono text-xs">{r.cer_code ?? "—"}</Td>
                  <Td>{r.description ?? "—"}</Td>
                  <Td className="text-right">{fmtNum(r.quantity_t)}</Td>
                  <Td className="text-right">{r.trips ?? "–"}</Td>
                  <Td className="text-ink-600">{r.destination ?? "—"}</Td>
                  <Td className="text-ink-600">{r.fir_number ?? "—"}</Td>
                  <Td className="text-right">{fmtEur2(r.cost)}</Td>
                </tr>
              ))}
              <TotalRow cols={7} label="Totale conferimenti" amount={totals.conferimenti.amount} trailing={false} />
            </tbody>
          </Table>
        ))}
      </Card>
      <p className="text-xs text-ink-500">I costi di ore e mezzi usano i costi orari validi alla data della registrazione. Le categorie di costo seguono la classificazione del documento ({Object.values(COST_CATEGORY_LABEL).slice(1).join(", ").toLowerCase()}).</p>
    </div>
  );
}

type ExpenseRow = {
  id: string; kind: string; category: string; supplier_name: string | null; doc_number: string | null; doc_date: string | null;
  amount: number | null; liters: number | null; description: string | null; photo_path: string | null; status: string;
  linked_invoice_id: string | null; created_at: string; phase: { name: string } | null;
};

async function ExpensesTable({ rows, total }: { rows: ExpenseRow[]; total: number }) {
  const urls = await signedUrls(rows.map((r) => r.photo_path));
  return (
    <Table>
      <thead><tr><Th>Documento</Th><Th>Data</Th><Th>Tipo</Th><Th>Fornitore</Th><Th>Categoria</Th><Th className="text-right">Importo</Th><Th>Stato</Th></tr></thead>
      <tbody>
        {rows.map((r) => {
          const url = r.photo_path ? urls.get(r.photo_path) : undefined;
          const isPdf = r.photo_path?.toLowerCase().endsWith(".pdf");
          return (
            <tr key={r.id} className={cx(r.status === "rejected" && "opacity-50")}>
              <Td>
                {url ? (
                  <a href={url} target="_blank" rel="noopener noreferrer" className="block h-12 w-12 overflow-hidden rounded-md bg-ink-100 ring-1 ring-ink-200 hover:ring-brand-500" title="Apri il documento">
                    {isPdf ? <span className="flex h-full items-center justify-center text-ink-500"><FileText size={20} /></span> : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={url} alt="Documento" className="h-full w-full object-cover" loading="lazy" />
                    )}
                  </a>
                ) : <span className="flex h-12 w-12 items-center justify-center rounded-md bg-ink-50 text-[10px] text-ink-400">nessuna foto</span>}
              </Td>
              <Td className="whitespace-nowrap">{fmtDate(r.doc_date ?? r.created_at)}</Td>
              <Td>
                <span className="font-medium">{EXPENSE_KIND_LABEL[r.kind] ?? r.kind}</span>
                {r.doc_number && <span className="text-ink-500"> n. {r.doc_number}</span>}
                {r.description && <p className="max-w-xs truncate text-xs text-ink-500">{r.description}</p>}
              </Td>
              <Td className="text-ink-700">{r.supplier_name ?? "—"}</Td>
              <Td className="text-ink-600">{COST_CATEGORY_LABEL[r.category] ?? r.category}{r.phase?.name && <p className="text-xs text-ink-400">{r.phase.name}</p>}</Td>
              <Td className="text-right">
                {r.amount != null ? fmtEur2(r.amount) : <span className="text-xs text-ink-400">senza importo</span>}
                {r.liters != null && <p className="text-xs text-ink-500">{fmtNum(r.liters)} l</p>}
                {r.linked_invoice_id && <p className="text-[11px] text-ink-400">in fattura, non conteggiato</p>}
              </Td>
              <Td><StatusBadge status={r.status} /></Td>
            </tr>
          );
        })}
        <TotalRow cols={5} label="Totale spese" amount={total} />
      </tbody>
    </Table>
  );
}

function TotalRow({ cols, label, extra, amount, trailing = true }: { cols: number; label: string; extra?: string; amount: number; trailing?: boolean }) {
  return (
    <tr className="bg-ink-50/60 font-semibold">
      <Td colSpan={cols}>{label}</Td>
      {extra && <Td className="text-right">{extra}</Td>}
      <Td className="text-right">{fmtEur2(amount)}</Td>
      {trailing && <Td />}
    </tr>
  );
}

function Empty({ what, link }: { what: string; link?: string }) {
  return (
    <div className="p-5">
      <EmptyState title={`Nessun dato: ${what}`} text="Nel periodo selezionato non ci sono registrazioni di questo tipo. Prova ad allargare il periodo."
        action={link ? <Link href={link} className="text-sm font-semibold text-brand-700 hover:underline">Registra un conferimento →</Link> : undefined} />
    </div>
  );
}
