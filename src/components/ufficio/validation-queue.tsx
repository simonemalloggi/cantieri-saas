"use client";
import { Fragment, useMemo, useState, useTransition, type ReactNode } from "react";
import { AlertTriangle, Check, FileText, Info, Pencil, X } from "lucide-react";
import { Alert, Badge, Button, Card, Field, Input, Select, Td, Th, Textarea, cx } from "@/components/ui";
import { fmtDate, fmtEur2, fmtHours, fmtNum } from "@/lib/format";
import { COST_CATEGORIES, COST_CATEGORY_LABEL, EXPENSE_KIND_LABEL } from "@/lib/labels";
import { setEntriesStatus, updateEquipment, updateExpense, updateMaterial, updateTimesheet } from "@/app/app/validazioni/actions";
import { OcrButton } from "@/components/documenti/ocr-button";
import { ActionForm, SubmitButton } from "./action-form";
import { Modal } from "./modal";

export type QueueKind = "ore" | "mezzi" | "materiali" | "spese";
export type Anomaly = { tone: "amber" | "red" | "blue"; text: string; tip?: string };

type TsRow = { id: string; site_id: string; phase_id: string | null; employee_id: string; work_date: string; start_time: string; end_time: string; break_minutes: number; hours: number | null; notes: string | null };
type EqRow = { id: string; site_id: string; phase_id: string | null; vehicle_id: string; employee_id: string | null; work_date: string; hours: number };
type MatRow = { id: string; site_id: string; phase_id: string | null; material_id: string | null; description: string | null; quantity: number; unit: string | null; unit_price: number | null; work_date: string };
type ExpRow = {
  id: string; site_id: string | null; phase_id: string | null; kind: string; category: string; supplier_id: string | null; supplier_name: string | null;
  doc_number: string | null; doc_date: string | null; amount: number | null; liters: number | null; vehicle_id: string | null; description: string | null;
  photo_path: string | null; ocr: unknown; ocr_status: string | null;
};
type Base = { date: string; siteId: string | null; author: string | null; anomalies: Anomaly[]; photoUrl?: string | null };
export type QueueItem = Base & ({ kind: "ore"; row: TsRow } | { kind: "mezzi"; row: EqRow } | { kind: "materiali"; row: MatRow } | { kind: "spese"; row: ExpRow });

export type Lookups = {
  sites: { id: string; name: string; status: string }[];
  phases: { id: string; site_id: string; name: string }[];
  employees: { id: string; full_name: string; active: boolean }[];
  vehicles: { id: string; name: string; active: boolean }[];
  materials: { id: string; name: string; unit: string; default_price: number | null }[];
  suppliers: { id: string; name: string; vat_number: string | null; category: string | null }[];
};

const TABLE = { ore: "timesheets", mezzi: "equipment_usage", materiali: "material_usage", spese: "expenses" } as const;

const dayLabel = (iso: string) =>
  new Date(iso + "T12:00:00").toLocaleDateString("it-IT", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
const hhmm = (t: string) => t.slice(0, 5);

export function ValidationQueue({ kind, items, lookups }: { kind: QueueKind; items: QueueItem[]; lookups: Lookups; companyId: string }) {
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "green" | "red"; text: string } | null>(null);
  const [pending, start] = useTransition();

  const names = useMemo(
    () => ({
      site: new Map(lookups.sites.map((x) => [x.id, x.name])),
      phase: new Map(lookups.phases.map((x) => [x.id, x.name])),
      emp: new Map(lookups.employees.map((x) => [x.id, x.full_name])),
      veh: new Map(lookups.vehicles.map((x) => [x.id, x.name])),
      mat: new Map(lookups.materials.map((x) => [x.id, x])),
    }),
    [lookups],
  );

  // giorno -> cantiere -> righe
  const groups = useMemo(() => {
    const byDay = new Map<string, Map<string, QueueItem[]>>();
    for (const it of items) {
      const d = byDay.get(it.date) ?? new Map<string, QueueItem[]>();
      const k = it.siteId ?? "";
      d.set(k, [...(d.get(k) ?? []), it]);
      byDay.set(it.date, d);
    }
    return [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);

  const allIds = items.map((i) => i.row.id);
  const toggle = (ids: string[], on: boolean) =>
    setSel((prev) => {
      const n = new Set(prev);
      ids.forEach((id) => (on ? n.add(id) : n.delete(id)));
      return n;
    });

  function run(ids: string[], status: "approved" | "rejected") {
    if (!ids.length) return;
    if (status === "rejected" && !window.confirm(`Respingere ${ids.length} registrazioni? Non verranno conteggiate nei costi del cantiere.`)) return;
    start(async () => {
      try {
        const r = await setEntriesStatus(TABLE[kind], ids, status);
        setMsg(r?.ok ? { tone: "green", text: r.message ?? "Fatto." } : { tone: "red", text: r?.error ?? "Operazione non riuscita." });
        if (r?.ok) setSel(new Set());
      } catch {
        setMsg({ tone: "red", text: "Connessione non riuscita. Riprova." });
      }
    });
  }

  const selected = [...sel].filter((id) => allIds.includes(id));
  const editingItem = items.find((i) => i.row.id === editing) ?? null;

  return (
    <div className="space-y-6">
      <div className="sticky top-0 z-20 -mx-1 flex flex-wrap items-center gap-3 rounded-xl bg-ink-50/95 px-1 py-2 backdrop-blur lg:top-0">
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input
            type="checkbox"
            className="h-4 w-4 accent-brand-500"
            checked={selected.length > 0 && selected.length === allIds.length}
            onChange={(e) => toggle(allIds, e.target.checked)}
          />
          Seleziona tutto
        </label>
        <span className="text-sm text-ink-500">{selected.length ? `${selected.length} selezionati` : `${items.length} da controllare`}</span>
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" size="sm" disabled={!selected.length || pending} onClick={() => run(selected, "rejected")}>
            <X className="h-4 w-4" /> Respingi
          </Button>
          <Button size="sm" disabled={!selected.length || pending} onClick={() => run(selected, "approved")}>
            <Check className="h-4 w-4" /> Valida selezionati
          </Button>
        </div>
      </div>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

      {groups.map(([day, sites]) => {
        const dayIds = [...sites.values()].flat().map((i) => i.row.id);
        return (
          <section key={day}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold capitalize text-ink-900">
                {dayLabel(day)} <span className="font-normal text-ink-500">· {dayIds.length} registrazioni</span>
              </h2>
              <Button variant="secondary" size="sm" disabled={pending} onClick={() => run(dayIds, "approved")}>
                <Check className="h-4 w-4" /> Valida tutto il giorno
              </Button>
            </div>
            <div className="space-y-3">
              {[...sites.entries()].map(([siteId, rows]) => {
                const ids = rows.map((r) => r.row.id);
                const allOn = ids.every((id) => sel.has(id));
                return (
                  <Card key={siteId} className="overflow-hidden">
                    <div className="flex items-center gap-3 border-b border-ink-100 px-4 py-2.5">
                      <input type="checkbox" className="h-4 w-4 accent-brand-500" checked={allOn} onChange={(e) => toggle(ids, e.target.checked)} aria-label="Seleziona gruppo" />
                      <p className="text-sm font-semibold text-ink-900">{siteId ? names.site.get(siteId) ?? "Cantiere" : "Senza cantiere"}</p>
                      {kind === "ore" && (
                        <span className="text-xs text-ink-500">
                          {fmtHours(rows.reduce((a, r) => a + (r.kind === "ore" ? Number(r.row.hours ?? 0) : 0), 0))} totali
                        </span>
                      )}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="tabular min-w-full text-sm">
                        <thead>
                          <tr>
                            <Th className="w-8" />
                            {HEADERS[kind].map((h) => (
                              <Th key={h}>{h}</Th>
                            ))}
                            <Th>Controlli</Th>
                            <Th className="text-right">Azioni</Th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((it) => (
                            <Fragment key={it.row.id}>
                              <tr className={cx(sel.has(it.row.id) && "bg-brand-50/50", it.anomalies.some((a) => a.tone === "red") && "bg-red-50/40")}>
                                <Td className="w-8 pr-0">
                                  <input type="checkbox" className="h-4 w-4 accent-brand-500" checked={sel.has(it.row.id)} onChange={(e) => toggle([it.row.id], e.target.checked)} aria-label="Seleziona" />
                                </Td>
                                {cells(it, names)}
                                <Td>
                                  <Anomalies list={it.anomalies} />
                                </Td>
                                <Td className="whitespace-nowrap text-right">
                                  <Button variant="ghost" size="sm" onClick={() => setEditing(editing === it.row.id ? null : it.row.id)} title="Modifica prima di validare">
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  <Button variant="ghost" size="sm" disabled={pending} onClick={() => run([it.row.id], "approved")} title="Valida">
                                    <Check className="h-4 w-4 text-ok" />
                                  </Button>
                                  <Button variant="ghost" size="sm" disabled={pending} onClick={() => run([it.row.id], "rejected")} title="Respingi">
                                    <X className="h-4 w-4 text-bad" />
                                  </Button>
                                </Td>
                              </tr>
                              {editing === it.row.id && it.kind !== "spese" && (
                                <tr>
                                  <td colSpan={HEADERS[kind].length + 3} className="border-b border-ink-100 bg-ink-50 px-4 py-4">
                                    <InlineEditor item={it} lookups={lookups} onClose={() => setEditing(null)} />
                                  </td>
                                </tr>
                              )}
                            </Fragment>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>
        );
      })}

      {editingItem?.kind === "spese" && (
        <Modal open side title={`${EXPENSE_KIND_LABEL[editingItem.row.kind] ?? "Documento"} da verificare`} subtitle={editingItem.author ? `Inviato da ${editingItem.author}` : undefined} onClose={() => setEditing(null)}>
          <ExpenseEditor item={editingItem} lookups={lookups} onClose={() => setEditing(null)} />
        </Modal>
      )}
    </div>
  );
}

const HEADERS: Record<QueueKind, string[]> = {
  ore: ["Dipendente", "Orario", "Ore", "Fase", "Note", "Inserito da"],
  mezzi: ["Mezzo", "Operatore", "Ore", "Fase", "Inserito da"],
  materiali: ["Materiale", "Quantità", "Prezzo unit.", "Totale", "Fase", "Inserito da"],
  spese: ["Documento", "Fornitore", "Importo", "Litri / mezzo", "Categoria", "Inserito da"],
};

type Names = {
  site: Map<string, string>;
  phase: Map<string, string>;
  emp: Map<string, string>;
  veh: Map<string, string>;
  mat: Map<string, Lookups["materials"][number]>;
};

function cells(it: QueueItem, n: Names): ReactNode {
  const by = <Td className="text-xs text-ink-500">{it.author ?? "–"}</Td>;
  const phase = (id: string | null) => <Td className="text-ink-600">{id ? n.phase.get(id) ?? "–" : <span className="text-ink-400">–</span>}</Td>;
  switch (it.kind) {
    case "ore": {
      const r = it.row;
      return (
        <>
          <Td className="font-medium">{n.emp.get(r.employee_id) ?? "–"}</Td>
          <Td className="whitespace-nowrap">
            {hhmm(r.start_time)}–{hhmm(r.end_time)}
            {r.break_minutes > 0 && <span className="text-xs text-ink-500"> · pausa {r.break_minutes}′</span>}
          </Td>
          <Td className="font-semibold">{fmtHours(r.hours)}</Td>
          {phase(r.phase_id)}
          <Td className="max-w-[16rem] truncate text-ink-600" title={r.notes ?? undefined}>{r.notes ?? ""}</Td>
          {by}
        </>
      );
    }
    case "mezzi": {
      const r = it.row;
      return (
        <>
          <Td className="font-medium">{n.veh.get(r.vehicle_id) ?? "–"}</Td>
          <Td>{r.employee_id ? n.emp.get(r.employee_id) ?? "–" : "–"}</Td>
          <Td className="font-semibold">{fmtHours(r.hours)}</Td>
          {phase(r.phase_id)}
          {by}
        </>
      );
    }
    case "materiali": {
      const r = it.row;
      const m = r.material_id ? n.mat.get(r.material_id) : undefined;
      const price = r.unit_price ?? m?.default_price ?? null;
      return (
        <>
          <Td className="font-medium">{m?.name ?? r.description ?? "–"}</Td>
          <Td>
            {fmtNum(r.quantity)} {r.unit ?? m?.unit ?? ""}
          </Td>
          <Td>
            {fmtEur2(price)}
            {r.unit_price == null && price != null && <span className="block text-[11px] text-ink-400">da listino</span>}
          </Td>
          <Td className="font-semibold">{price != null ? fmtEur2(price * Number(r.quantity)) : "–"}</Td>
          {phase(r.phase_id)}
          {by}
        </>
      );
    }
    case "spese": {
      const r = it.row;
      return (
        <>
          <Td>
            <span className="font-medium">{EXPENSE_KIND_LABEL[r.kind] ?? r.kind}</span>
            <span className="block text-xs text-ink-500">
              {r.doc_number ?? "senza numero"} · {fmtDate(r.doc_date)}
            </span>
            {r.ocr != null && <Badge tone="amber" className="mt-1">Letto automaticamente: verifica</Badge>}
          </Td>
          <Td>{r.supplier_name ?? <span className="text-ink-400">–</span>}</Td>
          <Td className="font-semibold">{fmtEur2(r.amount)}</Td>
          <Td className="text-xs">
            {r.liters != null && <span className="block">{fmtNum(r.liters)} l</span>}
            {r.vehicle_id ? n.veh.get(r.vehicle_id) : r.kind === "fuel" ? <span className="text-bad">nessun mezzo</span> : ""}
          </Td>
          <Td className="text-xs">{COST_CATEGORY_LABEL[r.category] ?? r.category}</Td>
          <Td className="text-xs text-ink-500">
            {it.author ?? "–"}
            {it.photoUrl && <span className="mt-1 flex items-center gap-1 text-ink-700"><FileText className="h-3.5 w-3.5" /> foto</span>}
          </Td>
        </>
      );
    }
  }
}

function Anomalies({ list }: { list: Anomaly[] }) {
  if (!list.length) return <span className="text-xs text-ok">OK</span>;
  return (
    <div className="flex flex-col gap-1">
      {list.map((a, i) => (
        <Badge key={i} tone={a.tone} title={a.tip} className="w-fit max-w-[18rem] whitespace-normal">
          {a.tone === "blue" ? <Info className="h-3 w-3 shrink-0" /> : <AlertTriangle className="h-3 w-3 shrink-0" />}
          {a.text}
          {a.tip && <span className="sr-only">: {a.tip}</span>}
        </Badge>
      ))}
    </div>
  );
}

/** Cantiere + fase (la fase dipende dal cantiere scelto). */
export function SitePhaseFields({ lookups, site, phase, allowEmptySite = false }: { lookups: Lookups; site: string | null; phase: string | null; allowEmptySite?: boolean }) {
  const [s, setS] = useState(site ?? "");
  const [p, setP] = useState(phase ?? "");
  const phases = lookups.phases.filter((x) => x.site_id === s);
  return (
    <>
      <Field label="Cantiere">
        <Select name="site_id" value={s} required={!allowEmptySite} onChange={(e) => { setS(e.target.value); setP(""); }}>
          <option value="">{allowEmptySite ? "Nessun cantiere (spesa generale)" : "Scegli…"}</option>
          {lookups.sites.filter((x) => x.status !== "closed" || x.id === site).map((x) => (
            <option key={x.id} value={x.id}>{x.name}</option>
          ))}
        </Select>
      </Field>
      <Field label="Fase">
        <Select name="phase_id" value={p} onChange={(e) => setP(e.target.value)} disabled={!phases.length}>
          <option value="">{phases.length ? "Nessuna fase" : "Il cantiere non ha fasi"}</option>
          {phases.map((x) => (
            <option key={x.id} value={x.id}>{x.name}</option>
          ))}
        </Select>
      </Field>
    </>
  );
}

function EditorButtons({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button type="button" variant="ghost" onClick={onClose}>Annulla</Button>
      <SubmitButton variant="secondary">Salva</SubmitButton>
      <button type="submit" name="and_approve" value="1" className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-semibold text-white hover:bg-brand-600">
        <Check className="h-4 w-4" /> Salva e valida
      </button>
    </div>
  );
}

function InlineEditor({ item, lookups, onClose }: { item: QueueItem; lookups: Lookups; onClose: () => void }) {
  if (item.kind === "ore") {
    const r = item.row;
    return <TimesheetEditor r={r} lookups={lookups} onClose={onClose} />;
  }
  if (item.kind === "mezzi") {
    const r = item.row;
    return (
      <ActionForm action={updateEquipment} onDone={onClose}>
        <input type="hidden" name="id" value={r.id} />
        <div className="grid gap-3 sm:grid-cols-5">
          <Field label="Mezzo">
            <Select name="vehicle_id" defaultValue={r.vehicle_id} required>
              {lookups.vehicles.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </Select>
          </Field>
          <Field label="Operatore">
            <Select name="employee_id" defaultValue={r.employee_id ?? ""}>
              <option value="">–</option>
              {lookups.employees.map((v) => <option key={v.id} value={v.id}>{v.full_name}</option>)}
            </Select>
          </Field>
          <Field label="Ore macchina">
            <Input name="hours" type="number" step="0.25" min="0" max="24" defaultValue={r.hours} required />
          </Field>
          <SitePhaseFields lookups={lookups} site={r.site_id} phase={r.phase_id} />
        </div>
        <EditorButtons onClose={onClose} />
      </ActionForm>
    );
  }
  if (item.kind === "materiali") {
    const r = item.row;
    const m = lookups.materials.find((x) => x.id === r.material_id);
    return (
      <ActionForm action={updateMaterial} onDone={onClose}>
        <input type="hidden" name="id" value={r.id} />
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label={`Quantità (${r.unit ?? m?.unit ?? "pz"})`}>
            <Input name="quantity" type="number" step="0.001" min="0" defaultValue={r.quantity} required />
          </Field>
          <Field label="Prezzo unitario €" hint={m?.default_price != null ? `Listino: ${fmtEur2(m.default_price)}. Vuoto = listino.` : "Vuoto = prezzo di listino"}>
            <Input name="unit_price" type="number" step="0.01" min="0" defaultValue={r.unit_price ?? ""} />
          </Field>
          <SitePhaseFields lookups={lookups} site={r.site_id} phase={r.phase_id} />
        </div>
        <EditorButtons onClose={onClose} />
      </ActionForm>
    );
  }
  return null;
}

function TimesheetEditor({ r, lookups, onClose }: { r: TsRow; lookups: Lookups; onClose: () => void }) {
  const [st, setSt] = useState(hhmm(r.start_time));
  const [en, setEn] = useState(hhmm(r.end_time));
  const [br, setBr] = useState(String(r.break_minutes));
  const mins = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  const hours = st && en ? Math.max(0, (mins(en) - mins(st) - Number(br || 0)) / 60) : 0;
  return (
    <ActionForm action={updateTimesheet} onDone={onClose}>
      <input type="hidden" name="id" value={r.id} />
      <div className="grid gap-3 sm:grid-cols-6">
        <Field label="Inizio"><Input name="start_time" type="time" value={st} onChange={(e) => setSt(e.target.value)} required /></Field>
        <Field label="Fine"><Input name="end_time" type="time" value={en} onChange={(e) => setEn(e.target.value)} required /></Field>
        <Field label="Pausa (minuti)"><Input name="break_minutes" type="number" min="0" step="5" value={br} onChange={(e) => setBr(e.target.value)} /></Field>
        <Field label="Ore calcolate"><p className="flex h-10 items-center font-semibold">{fmtHours(Math.round(hours * 100) / 100)}</p></Field>
        <SitePhaseFields lookups={lookups} site={r.site_id} phase={r.phase_id} />
      </div>
      <Field label="Note"><Input name="notes" defaultValue={r.notes ?? ""} /></Field>
      <EditorButtons onClose={onClose} />
    </ActionForm>
  );
}

/** Valori letti dall'OCR (chiavi tolleranti). */
function readOcr(ocr: unknown) {
  if (!ocr || typeof ocr !== "object") return null;
  const o = ocr as Record<string, unknown>;
  const pick = (...k: string[]) => {
    for (const x of k) if (o[x] != null && o[x] !== "") return o[x];
    return null;
  };
  const str = (v: unknown) => (v == null ? null : String(v));
  const num = (v: unknown) => (v == null ? null : Number(String(v).replace(",", ".")) || null);
  return {
    supplier_name: str(pick("supplier_name", "supplier", "fornitore")),
    vat_number: str(pick("vat_number", "supplier_vat", "piva", "partita_iva")),
    doc_number: str(pick("doc_number", "number", "numero")),
    doc_date: str(pick("doc_date", "date", "data"))?.slice(0, 10) ?? null,
    amount: num(pick("total_amount", "amount", "imponibile", "total", "totale")),
    liters: num(pick("liters", "litri")),
  };
}

function ExpenseEditor({ item, lookups, onClose }: { item: QueueItem & { kind: "spese" }; lookups: Lookups; onClose: () => void }) {
  const r = item.row;
  const ocr = readOcr(r.ocr);
  const matchSupplier =
    r.supplier_id ??
    lookups.suppliers.find((s) => (ocr?.vat_number && s.vat_number === ocr.vat_number) || (r.supplier_name && s.name.toLowerCase() === r.supplier_name.toLowerCase()))?.id ??
    "";
  const [sup, setSup] = useState(matchSupplier);
  const fromOcr = (k: keyof NonNullable<ReturnType<typeof readOcr>>, cur: unknown) => cur == null && ocr?.[k] != null;
  const ocrRing = "ring-2 ring-amber-300";
  const isPdf = r.photo_path?.toLowerCase().endsWith(".pdf");

  return (
    <div className="space-y-4">
      {item.photoUrl ? (
        isPdf ? (
          <a href={item.photoUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-lg bg-ink-100 px-4 py-3 text-sm font-medium text-ink-800 hover:bg-ink-200">
            <FileText className="h-4 w-4" /> Apri il documento PDF
          </a>
        ) : (
          <a href={item.photoUrl} target="_blank" rel="noreferrer" title="Apri a tutta pagina">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.photoUrl} alt="Foto del documento" className="max-h-80 w-full rounded-lg bg-ink-100 object-contain" />
          </a>
        )
      ) : (
        <p className="rounded-lg bg-ink-100 px-4 py-3 text-sm text-ink-500">Nessuna foto allegata a questo documento.</p>
      )}

      {item.photoUrl && (
        <div className="flex items-center justify-between gap-2 text-xs text-ink-500">
          <span>Dati sbagliati o mancanti? Fai rileggere la foto.</span>
          <OcrButton expenseId={r.id} />
        </div>
      )}
      {ocr && (
        <Alert tone="amber">
          <strong>Letto automaticamente: verifica.</strong> I campi evidenziati sono stati compilati leggendo la foto. Controlla fornitore, numero, data e importo prima di validare.
        </Alert>
      )}
      {r.kind === "ddt" && (
        <p className="flex items-start gap-2 text-xs text-ink-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Il DDT spesso non riporta prezzi: l&apos;importo verrà valorizzato dalla fattura del fornitore, quando la colleghi in Documenti e fatture.
        </p>
      )}
      {item.anomalies.length > 0 && <Anomalies list={item.anomalies} />}

      <ActionForm key={JSON.stringify([r.supplier_id, r.supplier_name, r.doc_number, r.doc_date, r.amount, r.liters, r.ocr])} action={updateExpense} onDone={onClose}>
        <input type="hidden" name="id" value={r.id} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Fornitore" className="sm:col-span-2">
            <Select name="supplier_id" value={sup} onChange={(e) => setSup(e.target.value)} className={cx(!r.supplier_id && matchSupplier && ocr && ocrRing)}>
              <option value="">Non in anagrafica (usa il nome scritto)</option>
              {lookups.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}{s.vat_number ? ` · ${s.vat_number}` : ""}</option>)}
              <option value="__new">+ Aggiungi nuovo fornitore in anagrafica</option>
            </Select>
          </Field>
          {(sup === "" || sup === "__new") && (
            <>
              <Field label="Nome fornitore">
                <Input name="supplier_name" defaultValue={r.supplier_name ?? ocr?.supplier_name ?? ""} required={sup === "__new"} className={cx(fromOcr("supplier_name", r.supplier_name) && ocrRing)} />
              </Field>
              {sup === "__new" ? (
                <Field label="Partita IVA"><Input name="supplier_vat" defaultValue={ocr?.vat_number ?? ""} /></Field>
              ) : <div />}
            </>
          )}
          <Field label="Numero documento">
            <Input name="doc_number" defaultValue={r.doc_number ?? ocr?.doc_number ?? ""} className={cx(fromOcr("doc_number", r.doc_number) && ocrRing)} />
          </Field>
          <Field label="Data documento">
            <Input name="doc_date" type="date" defaultValue={r.doc_date ?? ocr?.doc_date ?? ""} className={cx(fromOcr("doc_date", r.doc_date) && ocrRing)} />
          </Field>
          <Field label="Importo imponibile €" hint={r.kind === "ddt" ? "Può restare vuoto: lo porterà la fattura" : undefined}>
            <Input name="amount" type="number" step="0.01" min="0" defaultValue={r.amount ?? ocr?.amount ?? ""} className={cx(fromOcr("amount", r.amount) && ocrRing)} />
          </Field>
          {(r.kind === "fuel" || r.liters != null) ? (
            <Field label="Litri">
              <Input name="liters" type="number" step="0.01" min="0" defaultValue={r.liters ?? ocr?.liters ?? ""} className={cx(fromOcr("liters", r.liters) && ocrRing)} />
            </Field>
          ) : <div />}
          <Field label="Categoria di costo">
            <Select name="category" defaultValue={r.category}>
              {COST_CATEGORIES.map((c) => <option key={c} value={c}>{COST_CATEGORY_LABEL[c]}</option>)}
            </Select>
          </Field>
          <Field label={r.kind === "fuel" ? "Mezzo rifornito" : "Mezzo (facoltativo)"}>
            <Select name="vehicle_id" defaultValue={r.vehicle_id ?? ""} className={cx(r.kind === "fuel" && !r.vehicle_id && "ring-2 ring-bad")}>
              <option value="">–</option>
              {lookups.vehicles.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </Select>
          </Field>
          <SitePhaseFields lookups={lookups} site={r.site_id} phase={r.phase_id} allowEmptySite />
          <Field label="Descrizione" className="sm:col-span-2">
            <Textarea name="description" rows={2} defaultValue={r.description ?? ""} />
          </Field>
        </div>
        <EditorButtons onClose={onClose} />
      </ActionForm>
    </div>
  );
}
