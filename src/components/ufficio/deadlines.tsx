"use client";
import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { addDaysISO, fmtDate } from "@/lib/format";
import { markDeadlineDone, saveDeadline } from "@/app/app/scadenze/actions";
import { ActionForm } from "./action-form";
import { Modal } from "./modal";

export type DeadlineScope = "company" | "employee" | "vehicle" | "site";
export const SCOPE_LABEL: Record<DeadlineScope, string> = { company: "Azienda", employee: "Dipendente", vehicle: "Mezzo", site: "Cantiere" };

/** Modelli rapidi: titolo, ambito suggerito, durata tipica in mesi. */
export const DEADLINE_TEMPLATES: { title: string; scope: DeadlineScope; months: number; hint: string }[] = [
  { title: "DURC", scope: "company", months: 4, hint: "Validità 120 giorni" },
  { title: "Patente a crediti", scope: "company", months: 12, hint: "Verifica punteggio e requisiti" },
  { title: "Polizza RCT/RCO", scope: "company", months: 12, hint: "Rinnovo annuale" },
  { title: "Visita medica", scope: "employee", months: 12, hint: "Periodicità decisa dal medico competente" },
  { title: "Corso sicurezza", scope: "employee", months: 60, hint: "Aggiornamento lavoratori ogni 5 anni" },
  { title: "Patentino macchine movimento terra", scope: "employee", months: 60, hint: "Aggiornamento ogni 5 anni" },
  { title: "Revisione", scope: "vehicle", months: 12, hint: "Mezzi pesanti: annuale" },
  { title: "Assicurazione mezzo", scope: "vehicle", months: 12, hint: "Rinnovo polizza" },
  { title: "Verifica periodica", scope: "vehicle", months: 12, hint: "Apparecchi di sollevamento (all. VII D.Lgs. 81/08)" },
  { title: "POS cantiere", scope: "site", months: 12, hint: "Aggiornare a ogni variazione" },
  { title: "Notifica preliminare", scope: "site", months: 12, hint: "Aggiornare se cambiano imprese o date" },
];

export function addMonthsISO(iso: string, months: number) {
  const d = new Date(iso + "T12:00:00");
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

type Opt = { id: string; name: string };

/** Form scadenza con modelli rapidi. Se `fixed` è valorizzato, ambito e riferimento sono bloccati (es. dalla scheda mezzo). */
export function DeadlineForm({
  today, employees, vehicles, sites, fixed, initial, onDone,
}: {
  today: string;
  employees: Opt[];
  vehicles: Opt[];
  sites: Opt[];
  fixed?: { scope: DeadlineScope; refId: string };
  initial?: { id: string; scope: DeadlineScope; title: string; due_date: string; notes: string | null; employee_id: string | null; vehicle_id: string | null; site_id: string | null };
  onDone?: () => void;
}) {
  const [scope, setScope] = useState<DeadlineScope>(fixed?.scope ?? initial?.scope ?? "company");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [due, setDue] = useState(initial?.due_date ?? addDaysISO(today, 30));
  const templates = DEADLINE_TEMPLATES.filter((t) => !fixed || t.scope === fixed.scope);
  const refOf = (s: DeadlineScope) => (initial ? (s === "employee" ? initial.employee_id : s === "vehicle" ? initial.vehicle_id : s === "site" ? initial.site_id : null) : null);

  return (
    <ActionForm action={saveDeadline} submitLabel={initial ? "Salva" : "Aggiungi scadenza"} onDone={onDone}>
      {initial && <input type="hidden" name="id" value={initial.id} />}
      {!initial && (
        <div>
          <p className="mb-1.5 text-xs font-semibold text-ink-700">Modelli rapidi</p>
          <div className="flex flex-wrap gap-1.5">
            {templates.map((t) => (
              <button
                key={t.title}
                type="button"
                title={t.hint}
                onClick={() => {
                  setTitle(t.title);
                  if (!fixed) setScope(t.scope);
                  setDue(addMonthsISO(today, t.months));
                }}
                className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${title === t.title ? "bg-brand-500 text-white ring-brand-500" : "text-ink-700 ring-ink-200 hover:bg-ink-50"}`}
              >
                {t.title}
              </button>
            ))}
          </div>
        </div>
      )}
      {fixed ? (
        <>
          <input type="hidden" name="scope" value={fixed.scope} />
          <input type="hidden" name={`${fixed.scope}_id`} value={fixed.refId} />
        </>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Riguarda">
            <Select name="scope" value={scope} onChange={(e) => setScope(e.target.value as DeadlineScope)}>
              {Object.entries(SCOPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          {scope !== "company" && (
            <Field label={SCOPE_LABEL[scope]}>
              <Select key={scope} name={`${scope}_id`} defaultValue={refOf(scope) ?? ""} required>
                <option value="">Scegli…</option>
                {(scope === "employee" ? employees : scope === "vehicle" ? vehicles : sites).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </Select>
            </Field>
          )}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Titolo"><Input name="title" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Es. Revisione" /></Field>
        <Field label="Scadenza"><Input name="due_date" type="date" value={due} onChange={(e) => setDue(e.target.value)} required /></Field>
      </div>
      <Field label="Note"><Textarea name="notes" rows={2} defaultValue={initial?.notes ?? ""} placeholder="Es. ente, numero polizza, a chi rivolgersi" /></Field>
    </ActionForm>
  );
}

/** Pulsante "Fatto" con proposta di creare la scadenza successiva a +1 anno. */
export function DoneButton({ id, title, due }: { id: string; title: string; due: string }) {
  const [open, setOpen] = useState(false);
  const [next, setNext] = useState(addMonthsISO(due, 12));
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const go = (withNext: boolean) =>
    start(async () => {
      try {
        const r = await markDeadlineDone(id, withNext ? next : null);
        if (r?.ok) setOpen(false);
        else setErr(r?.error ?? "Operazione non riuscita.");
      } catch {
        setErr("Connessione non riuscita. Riprova.");
      }
    });
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}><Check className="h-4 w-4" /> Fatto</Button>
      <Modal open={open} onClose={() => setOpen(false)} title={`${title}: fatto`} subtitle={`Scadeva il ${fmtDate(due)}`}>
        <div className="space-y-4">
          {err && <Alert tone="red">{err}</Alert>}
          <p className="text-sm text-ink-700">Vuoi già creare la prossima scadenza? Così non te ne dimentichi.</p>
          <Field label="Prossima scadenza" hint="Proposta a un anno: correggi se la durata è diversa.">
            <Input type="date" value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" disabled={pending} onClick={() => go(false)}>Solo segna fatta</Button>
            <Button disabled={pending || !next} onClick={() => go(true)}>{pending ? "Attendere…" : "Segna fatta e crea la prossima"}</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

type FormProps = Omit<Parameters<typeof DeadlineForm>[0], "onDone">;

/** Pulsante che apre il form scadenza in una modale. */
export function DeadlineModalButton({ label, variant = "primary", size = "md", icon, ...p }: FormProps & { label: React.ReactNode; variant?: "primary" | "secondary" | "ghost"; size?: "sm" | "md"; icon?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} size={size} onClick={() => setOpen(true)}>{icon}{label}</Button>
      <Modal open={open} onClose={() => setOpen(false)} title={p.initial ? "Modifica scadenza" : "Nuova scadenza"} wide>
        <DeadlineForm {...p} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}
