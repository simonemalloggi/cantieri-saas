import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Download, FileText } from "lucide-react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Alert, Button, ButtonLink, Card, CardHeader, EmptyState, Field, Input, PageHeader, Select, Table, Td, Th } from "@/components/ui";
import { COST_CATEGORIES, COST_CATEGORY_LABEL } from "@/lib/labels";
import { addDaysISO, fmtDate, fmtEur, fmtEur2, fmtNum, todayISO } from "@/lib/format";
import {
  costsBySite, filtersQuery, hoursDaily, hoursMonthly, parseFilters, vehiclesReport, wasteReport, type ReportFilters,
} from "@/app/api/report/_lib/data";

export const metadata: Metadata = { title: "Report ed export" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default function ReportPage({ searchParams }: { searchParams: SP }) {
  return (
    <>
      <PageHeader title="Report ed export" subtitle="Riepiloghi del periodo ed export CSV per consulente del lavoro, contabilità e registro rifiuti" />
      <Suspense fallback={<p className="text-sm text-ink-500">Caricamento…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function monthRange(offset: number) {
  const t = todayISO();
  const d = new Date(Number(t.slice(0, 4)), Number(t.slice(5, 7)) - 1 + offset, 1, 12);
  const from = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  const n = new Date(d.getFullYear(), d.getMonth() + 1, 1, 12);
  const to = addDaysISO(`${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-01`, -1);
  return { from, to };
}

function CsvLink({ kind, f, label }: { kind: string; f: ReportFilters; label: string }) {
  return (
    <a href={`/api/report/csv/${kind}?${filtersQuery(f)}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-sm font-semibold text-ink-900 ring-1 ring-inset ring-ink-200 hover:bg-ink-50">
      <Download className="h-4 w-4" aria-hidden /> {label}
    </a>
  );
}

async function Content({ searchParams }: { searchParams: SP }) {
  await requireOffice();
  const f = parseFilters(await searchParams);
  const supabase = await createClient();
  const { data: sites } = await supabase.from("sites").select("id, name, status").order("name");

  const [hours, costs, vehicles, waste] = await Promise.allSettled([
    hoursDaily(supabase, f).then((d) => hoursMonthly(d)),
    costsBySite(supabase, f),
    vehiclesReport(supabase, f),
    wasteReport(supabase, f),
  ]);
  const cur = monthRange(0);
  const prev = monthRange(-1);
  const withPeriod = (r: { from: string; to: string }) => filtersQuery({ ...f, ...r });

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <form method="get" className="grid gap-3 md:grid-cols-6 md:items-end">
          <Field label="Dal"><Input type="date" name="from" defaultValue={f.from} required /></Field>
          <Field label="Al"><Input type="date" name="to" defaultValue={f.to} required /></Field>
          <Field label="Cantiere" className="md:col-span-2">
            <Select name="site" defaultValue={f.siteId ?? ""}>
              <option value="">Tutti i cantieri</option>
              {(sites ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}{s.status === "closed" ? " (chiuso)" : ""}</option>)}
            </Select>
          </Field>
          <label className="flex h-10 items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" name="pending" value="1" defaultChecked={f.includePending} className="h-4 w-4 rounded border-ink-300" />
            Includi da validare
          </label>
          <Button type="submit">Aggiorna</Button>
        </form>
        <div className="mt-3 flex flex-wrap gap-3 text-xs">
          <Link className="font-medium text-brand-700 hover:underline" href={`/app/report?${withPeriod(cur)}`}>Mese corrente</Link>
          <Link className="font-medium text-brand-700 hover:underline" href={`/app/report?${withPeriod(prev)}`}>Mese precedente</Link>
          <span className="text-ink-500">Periodo: {fmtDate(f.from)} – {fmtDate(f.to)}{f.includePending ? " · comprese registrazioni da validare" : " · solo registrazioni validate"}</span>
        </div>
      </Card>

      {f.siteId && (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <p className="font-semibold text-ink-900">Report interno di cantiere</p>
            <p className="text-sm text-ink-500">PDF per la direzione: indicatori economici, categorie di costo e fasi (contiene dati riservati).</p>
          </div>
          <ButtonLink href={`/api/report/cantiere/${f.siteId}`} variant="dark" prefetch={false} target="_blank"><FileText className="h-4 w-4" aria-hidden />Scarica PDF</ButtonLink>
        </Card>
      )}

      {/* Ore */}
      <Card>
        <CardHeader
          title="Ore per dipendente"
          subtitle="Ordinarie fino a 8 ore al giorno, oltre = straordinario"
          action={<div className="flex flex-wrap gap-2"><CsvLink kind="ore-giornaliere" f={f} label="Dettaglio giornaliero" /><CsvLink kind="ore-mensili" f={f} label="Riepilogo mensile" /></div>}
        />
        {hours.status === "rejected" ? <ErrorBox /> : hours.value.length === 0 ? <Empty /> : (
          <Table>
            <thead><tr><Th>Dipendente</Th><Th>Mese</Th><Th className="text-right">Giorni</Th><Th className="text-right">Ore totali</Th><Th className="text-right">Ordinarie</Th><Th className="text-right">Straordinario</Th><Th className="text-right">Sab/Dom</Th>{f.includePending && <Th className="text-right">Da validare</Th>}</tr></thead>
            <tbody>
              {hours.value.map((r) => (
                <tr key={r.employee + r.month}>
                  <Td className="font-medium">{r.employee}</Td><Td>{r.month.split("-").reverse().join("/")}</Td>
                  <Td className="text-right">{r.days}</Td><Td className="text-right">{fmtNum(r.hours)}</Td><Td className="text-right">{fmtNum(r.ordinary)}</Td>
                  <Td className="text-right">{fmtNum(r.overtime)}</Td><Td className="text-right">{fmtNum(r.weekend)}</Td>
                  {f.includePending && <Td className="text-right">{fmtNum(r.pending)}</Td>}
                </tr>
              ))}
              <tr className="bg-ink-50 font-semibold">
                <Td>Totale</Td><Td /><Td className="text-right">{sum(hours.value, "days")}</Td><Td className="text-right">{fmtNum(sum(hours.value, "hours"))}</Td>
                <Td className="text-right">{fmtNum(sum(hours.value, "ordinary"))}</Td><Td className="text-right">{fmtNum(sum(hours.value, "overtime"))}</Td>
                <Td className="text-right">{fmtNum(sum(hours.value, "weekend"))}</Td>{f.includePending && <Td className="text-right">{fmtNum(sum(hours.value, "pending"))}</Td>}
              </tr>
            </tbody>
          </Table>
        )}
      </Card>

      {/* Costi */}
      <Card>
        <CardHeader title="Costi per cantiere e categoria" subtitle="Manodopera e mezzi ai costi orari, materiali, spese e conferimenti del periodo (esclusi i respinti)" action={<CsvLink kind="costi" f={f} label="CSV" />} />
        {costs.status === "rejected" ? <ErrorBox /> : costs.value.length === 0 ? <Empty /> : (() => {
          const cats = COST_CATEGORIES.filter((c) => costs.value.some((r) => r.category === c));
          const bySite = new Map<string, Map<string, number>>();
          for (const r of costs.value) {
            const m = bySite.get(r.site) ?? new Map<string, number>();
            m.set(r.category, (m.get(r.category) ?? 0) + r.amount);
            bySite.set(r.site, m);
          }
          const colTotal = (c: string) => costs.value.filter((r) => r.category === c).reduce((s, r) => s + r.amount, 0);
          return (
            <Table>
              <thead><tr><Th>Cantiere</Th>{cats.map((c) => <Th key={c} className="text-right">{COST_CATEGORY_LABEL[c]}</Th>)}<Th className="text-right">Totale</Th></tr></thead>
              <tbody>
                {[...bySite.entries()].map(([site, m]) => (
                  <tr key={site}>
                    <Td className="font-medium">{site}</Td>
                    {cats.map((c) => <Td key={c} className="text-right">{m.get(c) ? fmtEur(m.get(c)) : "–"}</Td>)}
                    <Td className="text-right font-semibold">{fmtEur([...m.values()].reduce((a, b) => a + b, 0))}</Td>
                  </tr>
                ))}
                <tr className="bg-ink-50 font-semibold">
                  <Td>Totale</Td>{cats.map((c) => <Td key={c} className="text-right">{fmtEur(colTotal(c))}</Td>)}
                  <Td className="text-right">{fmtEur(costs.value.reduce((s, r) => s + r.amount, 0))}</Td>
                </tr>
              </tbody>
            </Table>
          );
        })()}
      </Card>

      {/* Mezzi */}
      <Card>
        <CardHeader title="Ore mezzi e carburante" subtitle="Carburante: solo rifornimenti con mezzo indicato" action={<CsvLink kind="mezzi" f={f} label="CSV" />} />
        {vehicles.status === "rejected" ? <ErrorBox /> : vehicles.value.length === 0 ? <Empty /> : (
          <Table>
            <thead><tr><Th>Mezzo</Th><Th>Targa</Th><Th className="text-right">Ore</Th><Th className="text-right">Litri</Th><Th className="text-right">Costo carburante</Th><Th className="text-right">Litri/ora</Th></tr></thead>
            <tbody>
              {vehicles.value.map((v) => (
                <tr key={v.vehicle + v.plate}>
                  <Td className="font-medium">{v.vehicle}</Td><Td>{v.plate || "–"}</Td><Td className="text-right">{fmtNum(v.hours)}</Td>
                  <Td className="text-right">{fmtNum(v.liters)}</Td><Td className="text-right">{fmtEur2(v.fuelCost)}</Td><Td className="text-right">{fmtNum(v.litersPerHour)}</Td>
                </tr>
              ))}
              <tr className="bg-ink-50 font-semibold">
                <Td>Totale</Td><Td /><Td className="text-right">{fmtNum(sum(vehicles.value, "hours"))}</Td><Td className="text-right">{fmtNum(sum(vehicles.value, "liters"))}</Td>
                <Td className="text-right">{fmtEur2(sum(vehicles.value, "fuelCost"))}</Td><Td />
              </tr>
            </tbody>
          </Table>
        )}
      </Card>

      {/* Conferimenti */}
      <Card>
        <CardHeader title="Conferimenti terre e rifiuti" subtitle="Riepilogo per codice CER; il CSV contiene ogni movimento con FIR" action={<CsvLink kind="conferimenti" f={f} label="CSV registro" />} />
        {waste.status === "rejected" ? <ErrorBox /> : waste.value.length === 0 ? <Empty /> : (() => {
          const byCer = new Map<string, { description: string; n: number; tons: number; trips: number; cost: number }>();
          for (const w of waste.value) {
            const k = w.cer || "Senza CER";
            const g = byCer.get(k) ?? { description: w.description, n: 0, tons: 0, trips: 0, cost: 0 };
            g.n += 1; g.tons += w.tons ?? 0; g.trips += w.trips ?? 0; g.cost += w.cost ?? 0;
            byCer.set(k, g);
          }
          const rows = [...byCer.entries()];
          return (
            <Table>
              <thead><tr><Th>CER</Th><Th>Descrizione</Th><Th className="text-right">Movimenti</Th><Th className="text-right">Tonnellate</Th><Th className="text-right">Viaggi</Th><Th className="text-right">Costo</Th></tr></thead>
              <tbody>
                {rows.map(([cer, g]) => (
                  <tr key={cer}>
                    <Td className="font-medium">{cer}</Td><Td>{g.description}</Td><Td className="text-right">{g.n}</Td>
                    <Td className="text-right">{fmtNum(g.tons)}</Td><Td className="text-right">{g.trips}</Td><Td className="text-right">{fmtEur2(g.cost)}</Td>
                  </tr>
                ))}
                <tr className="bg-ink-50 font-semibold">
                  <Td>Totale</Td><Td /><Td className="text-right">{waste.value.length}</Td>
                  <Td className="text-right">{fmtNum(rows.reduce((s, [, g]) => s + g.tons, 0))}</Td>
                  <Td className="text-right">{rows.reduce((s, [, g]) => s + g.trips, 0)}</Td>
                  <Td className="text-right">{fmtEur2(rows.reduce((s, [, g]) => s + g.cost, 0))}</Td>
                </tr>
              </tbody>
            </Table>
          );
        })()}
      </Card>
    </div>
  );
}

function sum<T>(rows: T[], key: { [K in keyof T]: T[K] extends number | null ? K : never }[keyof T]) {
  return rows.reduce((s, r) => s + Number(r[key] ?? 0), 0);
}
function ErrorBox() {
  return <div className="p-5"><Alert tone="red">Impossibile calcolare questo riepilogo. Riprova.</Alert></div>;
}
function Empty() {
  return <div className="p-5"><EmptyState title="Nessun dato nel periodo" text="Cambia periodo o cantiere." /></div>;
}
