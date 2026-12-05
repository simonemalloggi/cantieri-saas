"use client";
import { useState } from "react";
import { Calculator, Fuel, Info, Plus, Trash2, Truck } from "lucide-react";
import { Alert, Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, Table, Td, Th } from "@/components/ui";
import { fmtDate, fmtEur, fmtEur2, fmtHours, fmtNum } from "@/lib/format";
import { OWNERSHIP_LABEL, VEHICLE_KIND_LABEL } from "@/lib/labels";
import { saveVehicle } from "@/app/app/mezzi/actions";
import { addCostRate, deleteCostRate } from "@/app/app/personale/actions";
import { ActionForm } from "./action-form";
import { ConfirmAction } from "./confirm-action";
import { Modal } from "./modal";
import { DeadlineForm, DoneButton } from "./deadlines";

export type FleetRow = {
  id: string; name: string; plate: string | null; kind: string; ownership: string; fuel: string | null; active: boolean;
  rates: { id: string; hourly_cost: number; valid_from: string }[];
  currentCost: number | null;
  monthHours: { site: string; hours: number }[];
  fuelLiters: number; fuelAmount: number; fuelCount: number;
  deadlines: { id: string; title: string; due_date: string }[];
};

const FUELS: Record<string, string> = { diesel: "Gasolio", petrol: "Benzina", lpg: "GPL", electric: "Elettrico", none: "Nessuno" };

export function FleetManager({ rows, today, monthLabel, openId }: { rows: FleetRow[]; today: string; monthLabel: string; openId: string | null }) {
  const [selId, setSelId] = useState<string | null>(openId);
  const [creating, setCreating] = useState(false);
  const [showInactive, setShowInactive] = useState(false);
  const sel = rows.find((r) => r.id === selId) ?? null;
  const visible = rows.filter((r) => showInactive || r.active);
  const inactive = rows.length - rows.filter((r) => r.active).length;
  const noCost = rows.filter((r) => r.active && r.currentCost == null).length;

  return (
    <>
      <PageHeader
        title="Mezzi e attrezzature"
        subtitle={`Parco mezzi, costo orario e utilizzo di ${monthLabel}.`}
        actions={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> Nuovo mezzo</Button>}
      />
      {noCost > 0 && <div className="mb-4"><Alert tone="amber">{noCost} {noCost === 1 ? "mezzo attivo non ha" : "mezzi attivi non hanno"} un costo orario: le ore macchina non pesano sui costi dei cantieri.</Alert></div>}
      {rows.length === 0 ? (
        <EmptyState icon={<Truck className="h-8 w-8" />} title="Nessun mezzo" text="Inserisci escavatori, camion, furgoni e attrezzature con il costo orario: servono per il costo mezzi di ogni cantiere." action={<Button onClick={() => setCreating(true)}>Aggiungi il primo mezzo</Button>} />
      ) : (
        <Card>
          <Table>
            <thead>
              <tr><Th>Mezzo</Th><Th>Tipo</Th><Th>Proprietà</Th><Th className="text-right">Costo orario</Th><Th className="text-right">Ore mese</Th><Th className="text-right">Carburante mese</Th><Th>Scadenze</Th></tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const h = r.monthHours.reduce((a, b) => a + b.hours, 0);
                const next = r.deadlines[0];
                return (
                  <tr key={r.id} className="cursor-pointer hover:bg-ink-50" onClick={() => setSelId(r.id)}>
                    <Td>
                      <span className="font-medium text-ink-900">{r.name}</span>
                      <span className="block text-xs text-ink-500">{r.plate ?? "senza targa"}{!r.active && " · non attivo"}</span>
                    </Td>
                    <Td className="text-ink-600">{VEHICLE_KIND_LABEL[r.kind] ?? r.kind}</Td>
                    <Td className="text-ink-600">{OWNERSHIP_LABEL[r.ownership] ?? r.ownership}</Td>
                    <Td className="text-right">{r.currentCost != null ? fmtEur2(r.currentCost) : <Badge tone="amber">da inserire</Badge>}</Td>
                    <Td className="text-right">{h ? fmtHours(h) : "–"}</Td>
                    <Td className="text-right">{r.fuelCount ? <>{fmtNum(r.fuelLiters)} l<span className="block text-xs text-ink-500">{fmtEur(r.fuelAmount)}</span></> : "–"}</Td>
                    <Td>
                      {next ? (
                        <Badge tone={next.due_date < today ? "red" : next.due_date <= addDays(today, 30) ? "amber" : "neutral"}>
                          {next.title.replace(r.name, "").trim() || next.title} · {fmtDate(next.due_date)}
                        </Badge>
                      ) : <span className="text-xs text-ink-400">–</span>}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          {inactive > 0 && (
            <div className="px-4 py-3 text-sm">
              <button className="text-ink-500 underline hover:text-ink-900" onClick={() => setShowInactive(!showInactive)}>{showInactive ? "Nascondi" : "Mostra"} {inactive} non attivi</button>
            </div>
          )}
        </Card>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="Nuovo mezzo" wide>
        <ActionForm action={saveVehicle} submitLabel="Aggiungi" onDone={(r) => { setCreating(false); if (r?.data?.id) setSelId(String(r.data.id)); }}>
          <VehicleFields />
          <CostWithCalculator today={today} />
        </ActionForm>
      </Modal>

      {sel && (
        <Modal open side title={sel.name} subtitle={sel.plate ?? undefined} onClose={() => setSelId(null)}>
          <VehiclePanel key={sel.id} r={sel} today={today} monthLabel={monthLabel} />
        </Modal>
      )}
    </>
  );
}

function addDays(iso: string, n: number) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function VehicleFields({ r }: { r?: FleetRow }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {r && <input type="hidden" name="id" value={r.id} />}
      <Field label="Nome" hint="Es. Escavatore CAT 320"><Input name="name" defaultValue={r?.name} required /></Field>
      <Field label="Targa o matricola"><Input name="plate" defaultValue={r?.plate ?? ""} /></Field>
      <Field label="Tipo">
        <Select name="kind" defaultValue={r?.kind ?? "machine"}>
          {Object.entries(VEHICLE_KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </Field>
      <Field label="Proprietà">
        <Select name="ownership" defaultValue={r?.ownership ?? "owned"}>
          {Object.entries(OWNERSHIP_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </Field>
      <Field label="Alimentazione">
        <Select name="fuel" defaultValue={r?.fuel ?? "diesel"}>
          {Object.entries(FUELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </Field>
      {r && (
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-ink-700">
          <input type="checkbox" name="active" defaultChecked={r.active} className="h-4 w-4 accent-brand-500" /> Attivo
        </label>
      )}
    </div>
  );
}

/** Campo costo orario con calcolatore: (ammortamento + manutenzione + assicurazione) / ore annue. */
function CostWithCalculator({ today, required = false }: { today: string; required?: boolean }) {
  const [cost, setCost] = useState("");
  const [calc, setCalc] = useState(false);
  const [v, setV] = useState({ value: "", years: "8", maint: "", insurance: "", rent: "", hours: "1200" });
  const n = (x: string) => Number(x.replace(",", ".")) || 0;
  const annual = (n(v.value) && n(v.years) ? n(v.value) / n(v.years) : 0) + n(v.maint) + n(v.insurance) + n(v.rent) * 12;
  const result = n(v.hours) ? annual / n(v.hours) : 0;
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Costo orario €"><Input name="hourly_cost" type="number" step="0.01" min="0" value={cost} onChange={(e) => setCost(e.target.value)} required={required} /></Field>
        <Field label="Valido dal"><Input name="valid_from" type="date" defaultValue={today} required={required} /></Field>
      </div>
      <button type="button" className="flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline" onClick={() => setCalc(!calc)}>
        <Calculator className="h-4 w-4" /> {calc ? "Nascondi il calcolo" : "Aiutami a calcolarlo"}
      </button>
      {calc && (
        <div className="space-y-3 rounded-lg bg-ink-50 p-3">
          <p className="text-xs text-ink-600">Costo orario = (ammortamento annuo + manutenzione + assicurazione e bollo + canoni) ÷ ore di lavoro all&apos;anno. Il carburante non va incluso: si registra a parte con i rifornimenti.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Field label="Valore d'acquisto €"><Input type="number" min="0" value={v.value} onChange={set("value")} /></Field>
            <Field label="Anni di ammortamento"><Input type="number" min="1" value={v.years} onChange={set("years")} /></Field>
            <Field label="Manutenzione annua €"><Input type="number" min="0" value={v.maint} onChange={set("maint")} /></Field>
            <Field label="Assicurazione e bollo €/anno"><Input type="number" min="0" value={v.insurance} onChange={set("insurance")} /></Field>
            <Field label="Noleggio o leasing €/mese"><Input type="number" min="0" value={v.rent} onChange={set("rent")} /></Field>
            <Field label="Ore lavorate all'anno"><Input type="number" min="1" value={v.hours} onChange={set("hours")} /></Field>
          </div>
          <div className="flex items-center justify-between">
            <p className="text-sm">Costo annuo {fmtEur(annual)} → <strong>{fmtEur2(result)}/h</strong></p>
            <Button type="button" size="sm" variant="secondary" disabled={!result} onClick={() => setCost(result.toFixed(2))}>Usa questo valore</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function VehiclePanel({ r, today, monthLabel }: { r: FleetRow; today: string; monthLabel: string }) {
  const [addRate, setAddRate] = useState(false);
  const [addDl, setAddDl] = useState(false);
  const totH = r.monthHours.reduce((a, b) => a + b.hours, 0);
  const sec = "border-b border-ink-100 pb-5";
  return (
    <div className="space-y-5">
      <section className={sec}>
        <h3 className="mb-3 text-sm font-semibold">Dati</h3>
        <ActionForm action={saveVehicle} submitLabel="Salva" showSuccess><VehicleFields r={r} /></ActionForm>
      </section>

      <section className={sec}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Costo orario</h3>
          {!addRate && <Button size="sm" variant="secondary" onClick={() => setAddRate(true)}><Plus className="h-4 w-4" /> Nuovo costo</Button>}
        </div>
        {addRate && (
          <Card className="mb-3 p-3">
            <ActionForm action={addCostRate} submitLabel="Registra" onDone={() => setAddRate(false)} footer={<Button type="button" variant="ghost" onClick={() => setAddRate(false)}>Annulla</Button>}>
              <input type="hidden" name="vehicle_id" value={r.id} />
              <CostWithCalculator today={today} required />
            </ActionForm>
          </Card>
        )}
        {r.rates.length ? (
          <ul className="divide-y divide-ink-100 rounded-lg ring-1 ring-ink-100">
            {r.rates.map((x) => (
              <li key={x.id} className="flex items-center justify-between px-3 py-2 text-sm">
                <span>
                  <span className="font-semibold">{fmtEur2(x.hourly_cost)}/h</span> <span className="text-ink-500">dal {fmtDate(x.valid_from)}</span>
                  {x === r.rates.find((y) => y.valid_from <= today) && <Badge tone="green" className="ml-2">in vigore</Badge>}
                  {x.valid_from > today && <Badge tone="blue" className="ml-2">futuro</Badge>}
                </span>
                <ConfirmAction action={() => deleteCostRate(x.id)} confirm="Eliminare questo costo? I costi dei cantieri verranno ricalcolati." title="Elimina"><Trash2 className="h-4 w-4 text-ink-400" /></ConfirmAction>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-ink-500">Nessun costo inserito.</p>}
        <p className="mt-2 flex gap-1.5 text-xs text-ink-500"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Un nuovo costo vale dalla data indicata: le ore precedenti restano al costo vecchio.</p>
      </section>

      <section className={sec}>
        <h3 className="mb-3 text-sm font-semibold">Utilizzo di {monthLabel}</h3>
        {r.monthHours.length ? (
          <table className="tabular w-full text-sm">
            <tbody>
              {r.monthHours.map((m) => (
                <tr key={m.site} className="border-b border-ink-100">
                  <td className="py-1.5">{m.site}</td>
                  <td className="py-1.5 text-right">{fmtHours(m.hours)}</td>
                  <td className="py-1.5 text-right text-xs text-ink-500">{r.currentCost != null ? fmtEur(m.hours * r.currentCost) : ""}</td>
                </tr>
              ))}
              <tr><td className="py-1.5 font-semibold">Totale</td><td className="py-1.5 text-right font-semibold">{fmtHours(totH)}</td><td /></tr>
            </tbody>
          </table>
        ) : <p className="text-sm text-ink-500">Nessuna ora macchina registrata questo mese.</p>}
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-ink-50 px-3 py-2 text-sm">
          <Fuel className="h-4 w-4 text-ink-500" />
          {r.fuelCount ? (
            <span>{r.fuelCount} rifornimenti · <strong>{fmtNum(r.fuelLiters)} l</strong> · {fmtEur2(r.fuelAmount)}{totH > 0 && r.fuelLiters > 0 && <span className="text-ink-500"> · {fmtNum(r.fuelLiters / totH)} l/h</span>}</span>
          ) : <span className="text-ink-500">Nessun rifornimento registrato questo mese.</span>}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Scadenze del mezzo</h3>
          {!addDl && <Button size="sm" variant="secondary" onClick={() => setAddDl(true)}><Plus className="h-4 w-4" /> Aggiungi</Button>}
        </div>
        {addDl && (
          <Card className="mb-3 p-3">
            <DeadlineForm today={today} employees={[]} vehicles={[]} sites={[]} fixed={{ scope: "vehicle", refId: r.id }} onDone={() => setAddDl(false)} />
          </Card>
        )}
        {r.deadlines.length ? (
          <ul className="divide-y divide-ink-100 rounded-lg ring-1 ring-ink-100">
            {r.deadlines.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                <span>
                  <span className="font-medium">{d.title}</span>
                  <span className={d.due_date < today ? "ml-2 font-semibold text-bad" : "ml-2 text-ink-500"}>{fmtDate(d.due_date)}</span>
                </span>
                <DoneButton id={d.id} title={d.title} due={d.due_date} />
              </li>
            ))}
          </ul>
        ) : !addDl && <p className="text-sm text-ink-500">Nessuna scadenza aperta. Aggiungi revisione, assicurazione, verifiche periodiche.</p>}
      </section>
    </div>
  );
}
