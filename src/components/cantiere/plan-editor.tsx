"use client";
import { useMemo, useState } from "react";
import { ClipboardPaste, Plus, Trash2, ArrowUp, ArrowDown, LayoutTemplate } from "lucide-react";
import { Alert, Badge, Button, cx } from "@/components/ui";
import { COST_CATEGORIES, COST_CATEGORY_LABEL } from "@/lib/labels";
import { fmtEur, fmtNum } from "@/lib/format";
import {
  applyTemplate, emptyPhase, IMPORT_COLUMNS, parsePastedPlan, phaseCost, planTotals, PLAN_TEMPLATES,
  type PlanCat, type PlanPhase,
} from "./plan";
import { parseItNumber } from "./util";

const nf = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 });

/** Cella numerica che accetta il formato italiano (1.234,56) e mostra il valore formattato. */
export function NumberCell({
  value, onChange, className, ariaLabel, max, suffix,
}: { value: number; onChange: (n: number) => void; className?: string; ariaLabel: string; max?: number; suffix?: string }) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? (value ? nf.format(value) : "");
  return (
    <div className="relative">
      <input
        inputMode="decimal"
        aria-label={ariaLabel}
        className={cx(
          "tabular h-9 w-full rounded-md border-0 bg-transparent px-2 text-right text-sm text-ink-900 ring-1 ring-inset ring-transparent hover:ring-ink-200 focus:bg-white focus:ring-2 focus:ring-brand-500",
          suffix && "pr-6",
          className,
        )}
        value={shown}
        placeholder="0"
        onFocus={() => setText(value ? String(value).replace(".", ",") : "")}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          let n = parseItNumber(text) ?? 0;
          if (n < 0) n = 0;
          if (max != null) n = Math.min(max, n);
          onChange(Math.round(n * 100) / 100);
          setText(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
      />
      {suffix && <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-xs text-ink-400">{suffix}</span>}
    </div>
  );
}

/** Tabella editabile tipo foglio di calcolo per fasi, ricavi e costi previsti. */
export function PlanEditor({
  phases, onChange, contract, showProgress = false,
}: {
  phases: PlanPhase[]; onChange: (p: PlanPhase[]) => void; contract: number; showProgress?: boolean;
}) {
  const totals = useMemo(() => planTotals(phases), [phases]);
  const update = (key: string, patch: Partial<PlanPhase>) => onChange(phases.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const setLine = (key: string, cat: PlanCat, n: number) =>
    onChange(phases.map((p) => (p.key === key ? { ...p, lines: { ...p.lines, [cat]: n } } : p)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= phases.length) return;
    const next = [...phases];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const diff = Math.round((totals.revenue - contract) * 100) / 100;
  const th = "whitespace-nowrap px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-ink-500";

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-lg ring-1 ring-ink-200">
        <table className="tabular min-w-full border-collapse text-sm">
          <thead className="bg-ink-50">
            <tr>
              <th className={cx(th, "sticky left-0 z-10 min-w-56 bg-ink-50")}>Fase</th>
              <th className={th}>Inizio prev.</th>
              <th className={th}>Fine prev.</th>
              {showProgress && <th className={cx(th, "text-right")}>Avanz.</th>}
              <th className={cx(th, "min-w-28 bg-brand-50 text-right text-brand-800")}>Ricavo</th>
              {COST_CATEGORIES.map((c) => (
                <th key={c} className={cx(th, "min-w-28 text-right")}>{COST_CATEGORY_LABEL[c]}</th>
              ))}
              <th className={cx(th, "min-w-28 text-right")}>Costo fase</th>
              <th className={cx(th, "min-w-24 text-right")}>Margine</th>
              <th className={th}><span className="sr-only">Azioni</span></th>
            </tr>
          </thead>
          <tbody>
            {phases.map((p, i) => {
              const cost = phaseCost(p);
              const margin = p.lines.revenue - cost;
              return (
                <tr key={p.key} className="border-t border-ink-100 align-middle">
                  <td className="sticky left-0 z-10 bg-white px-1 py-1">
                    <input
                      aria-label={`Nome fase ${i + 1}`}
                      className="h-9 w-full min-w-52 rounded-md border-0 bg-transparent px-2 text-sm font-medium text-ink-900 ring-1 ring-inset ring-transparent hover:ring-ink-200 focus:bg-white focus:ring-2 focus:ring-brand-500"
                      placeholder="Nome della fase"
                      value={p.name}
                      onChange={(e) => update(p.key, { name: e.target.value })}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <input type="date" aria-label="Inizio previsto" value={p.planned_start}
                      onChange={(e) => update(p.key, { planned_start: e.target.value })}
                      className="h-9 rounded-md border-0 bg-transparent px-2 text-sm ring-1 ring-inset ring-ink-100 focus:ring-2 focus:ring-brand-500" />
                  </td>
                  <td className="px-1 py-1">
                    <input type="date" aria-label="Fine prevista" value={p.planned_end}
                      onChange={(e) => update(p.key, { planned_end: e.target.value })}
                      className={cx("h-9 rounded-md border-0 bg-transparent px-2 text-sm ring-1 ring-inset focus:ring-2 focus:ring-brand-500",
                        p.planned_start && p.planned_end && p.planned_end < p.planned_start ? "ring-bad" : "ring-ink-100")} />
                  </td>
                  {showProgress && (
                    <td className="w-24 px-1 py-1">
                      <NumberCell ariaLabel="Avanzamento %" value={p.progress_pct} max={100} suffix="%"
                        onChange={(n) => update(p.key, { progress_pct: n })} />
                    </td>
                  )}
                  <td className="bg-brand-50/40 px-1 py-1">
                    <NumberCell ariaLabel="Ricavo" value={p.lines.revenue} onChange={(n) => setLine(p.key, "revenue", n)} />
                  </td>
                  {COST_CATEGORIES.map((c) => (
                    <td key={c} className="px-1 py-1">
                      <NumberCell ariaLabel={COST_CATEGORY_LABEL[c]} value={p.lines[c]} onChange={(n) => setLine(p.key, c, n)} />
                    </td>
                  ))}
                  <td className="px-3 py-1 text-right font-medium text-ink-900">{fmtEur(cost)}</td>
                  <td className={cx("px-3 py-1 text-right font-medium", margin < 0 ? "text-bad" : "text-ink-700")}>{fmtEur(margin)}</td>
                  <td className="px-1 py-1">
                    <div className="flex items-center gap-0.5">
                      <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700 disabled:opacity-30" aria-label="Sposta su"><ArrowUp size={14} /></button>
                      <button type="button" onClick={() => move(i, 1)} disabled={i === phases.length - 1} className="rounded p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700 disabled:opacity-30" aria-label="Sposta giù"><ArrowDown size={14} /></button>
                      <button type="button" onClick={() => onChange(phases.filter((x) => x.key !== p.key))} className="rounded p-1.5 text-ink-400 hover:bg-red-50 hover:text-bad" aria-label="Rimuovi fase"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {phases.length === 0 && (
              <tr><td colSpan={20} className="px-4 py-8 text-center text-sm text-ink-500">Nessuna fase. Aggiungi una riga, scegli un modello o incolla dal preventivo.</td></tr>
            )}
          </tbody>
          <tfoot className="bg-ink-50 font-semibold">
            <tr className="border-t border-ink-200">
              <td className="sticky left-0 z-10 bg-ink-50 px-3 py-2 text-ink-900">Totale</td>
              <td /><td />
              {showProgress && <td />}
              <td className="px-3 py-2 text-right text-brand-800">{fmtEur(totals.revenue)}</td>
              {COST_CATEGORIES.map((c) => <td key={c} className="px-3 py-2 text-right text-ink-800">{fmtEur(totals[c])}</td>)}
              <td className="px-3 py-2 text-right text-ink-900">{fmtEur(totals.cost)}</td>
              <td className={cx("px-3 py-2 text-right", totals.margin < 0 ? "text-bad" : "text-ink-900")}>{fmtEur(totals.margin)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="secondary" size="sm" onClick={() => onChange([...phases, emptyPhase()])}>
          <Plus size={16} /> Aggiungi fase
        </Button>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge tone="neutral">Costo previsto {fmtEur(totals.cost)}</Badge>
          <Badge tone={totals.margin < 0 ? "red" : "green"}>
            Margine a budget {fmtEur(totals.margin)}{totals.revenue > 0 ? ` · ${fmtNum((totals.margin / totals.revenue) * 100)}%` : ""}
          </Badge>
        </div>
      </div>

      {contract > 0 && totals.revenue > 0 && Math.abs(diff) >= 1 && (
        <Alert tone="amber">
          La somma dei ricavi delle fasi ({fmtEur(totals.revenue)}) è {diff > 0 ? "superiore" : "inferiore"} all&apos;importo del contratto ({fmtEur(contract)}) di {fmtEur(Math.abs(diff))}.
          L&apos;avanzamento del cantiere è pesato sui ricavi delle fasi: conviene farli quadrare.
        </Alert>
      )}
      {contract > 0 && totals.revenue === 0 && phases.length > 0 && (
        <Alert tone="neutral">Indica il ricavo di ogni fase: serve a pesare l&apos;avanzamento e a generare i SAL.</Alert>
      )}
    </div>
  );
}

/** Selettore dei modelli rapidi di fasi. */
export function TemplatePicker({ onPick }: { onPick: (id: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-600"><LayoutTemplate size={14} /> Modelli rapidi:</span>
      {PLAN_TEMPLATES.map((t) => (
        <button key={t.id} type="button" onClick={() => onPick(t.id)}
          className="rounded-full bg-white px-3 py-1 text-xs font-medium text-ink-700 ring-1 ring-ink-200 hover:bg-brand-50 hover:text-brand-800 hover:ring-brand-200">
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function templateApplier(contract: number, phases: PlanPhase[], onChange: (p: PlanPhase[]) => void) {
  return (id: string) => {
    const hasData = phases.some((p) => p.name.trim() || Object.values(p.lines).some((v) => v));
    if (hasData && !window.confirm("Il modello sostituisce le fasi inserite. Continuare?")) return;
    onChange(applyTemplate(id, contract));
  };
}

/** Area "Incolla dal tuo preventivo o da Excel" con anteprima e conferma. */
export function PasteImport({ onImport, hasPhases }: { onImport: (p: PlanPhase[], mode: "replace" | "append") => void; hasPhases: boolean }) {
  const [text, setText] = useState("");
  const rows = useMemo(() => parsePastedPlan(text), [text]);
  const errors = rows.filter((r) => r.errors.length);
  const valid = rows.filter((r) => !r.errors.length).map((r) => r.phase);
  const totals = planTotals(valid);

  return (
    <div className="space-y-3">
      <div className="rounded-lg bg-ink-50 p-3 text-xs text-ink-600">
        <p className="font-semibold text-ink-800">Come fare</p>
        <p className="mt-1">
          Seleziona le righe nel tuo foglio Excel o nel preventivo e incollale qui. Una riga per fase, colonne separate da tabulazione o punto e virgola, in questo ordine:
        </p>
        <p className="mt-2 flex flex-wrap gap-1">
          {IMPORT_COLUMNS.map((c, i) => (
            <span key={c.label} className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] ring-1 ring-ink-200">{i + 1}. {c.label}</span>
          ))}
        </p>
        <p className="mt-2">Numeri in formato italiano (1.234,56). Le colonne vuote valgono zero; le righe di intestazione e di totale vengono ignorate.</p>
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        spellCheck={false}
        placeholder={"Scavi e movimento terra\t56.300\t12.000\t18.500\t4.000\t3.000\t\t\t4.000\t\nPosa collettore;47.400;9.000;6.000;15.000;1.500;;4.800;;"}
        className="block w-full rounded-lg border-0 bg-white px-3 py-2 font-mono text-xs text-ink-900 ring-1 ring-inset ring-ink-200 placeholder:text-ink-300 focus:ring-2 focus:ring-inset focus:ring-brand-500"
      />
      {rows.length > 0 && (
        <div className="space-y-3">
          <div className="overflow-x-auto rounded-lg ring-1 ring-ink-200">
            <table className="tabular min-w-full text-xs">
              <thead className="bg-ink-50 text-ink-500">
                <tr>
                  {IMPORT_COLUMNS.map((c) => <th key={c.label} className={cx("px-2 py-1.5 font-semibold", c.cat === "name" ? "text-left" : "text-right")}>{c.label}</th>)}
                  <th className="px-2 py-1.5 text-left font-semibold">Esito</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className={cx("border-t border-ink-100", r.errors.length && "bg-red-50/60")}>
                    {IMPORT_COLUMNS.map((c) => (
                      <td key={c.label} className={cx("px-2 py-1.5", c.cat === "name" ? "font-medium text-ink-900" : "text-right text-ink-700")}>
                        {c.cat === "name" ? r.phase.name || "—" : r.phase.lines[c.cat] ? fmtEur(r.phase.lines[c.cat]) : ""}
                      </td>
                    ))}
                    <td className="px-2 py-1.5">{r.errors.length ? <span className="text-bad">{r.errors.join("; ")}</span> : <span className="text-ok">OK</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-ink-600">
              {valid.length} fasi valide · ricavo {fmtEur(totals.revenue)} · costo previsto {fmtEur(totals.cost)}
              {errors.length > 0 && <span className="text-bad"> · {errors.length} righe con errori verranno ignorate</span>}
            </p>
            <div className="flex gap-2">
              {hasPhases && (
                <Button type="button" variant="secondary" size="sm" disabled={!valid.length} onClick={() => { onImport(valid, "append"); setText(""); }}>
                  Aggiungi alle fasi
                </Button>
              )}
              <Button type="button" size="sm" disabled={!valid.length}
                onClick={() => {
                  if (hasPhases && !window.confirm("Le fasi attuali verranno sostituite da quelle importate. Continuare?")) return;
                  onImport(valid, "replace");
                  setText("");
                }}>
                <ClipboardPaste size={16} /> {hasPhases ? "Sostituisci le fasi" : "Importa le fasi"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
