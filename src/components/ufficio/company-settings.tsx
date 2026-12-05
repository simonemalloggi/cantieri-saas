"use client";
import { Info } from "lucide-react";
import { Card, CardHeader, Field, Input } from "@/components/ui";
import { updateCompany } from "@/app/app/impostazioni/actions";
import { ActionForm } from "./action-form";

type Company = {
  name: string; vat_number: string | null; address: string | null;
  default_start_time: string; default_end_time: string; default_break_minutes: number;
  threshold_warning: number; threshold_critical: number;
};

export function CompanySettingsForms({ company: c, isAdmin }: { company: Company; isAdmin: boolean }) {
  const dis = !isAdmin;
  const submit = isAdmin ? "Salva" : undefined;
  return (
    <>
      <Card>
        <CardHeader title="Dati azienda" subtitle="Compaiono su SAL, report e badge di accesso." />
        <div className="px-5 py-4">
          <ActionForm action={updateCompany} submitLabel={submit} showSuccess>
            <input type="hidden" name="section" value="dati" />
            <fieldset disabled={dis} className="space-y-3">
              <Field label="Ragione sociale"><Input name="name" defaultValue={c.name} required /></Field>
              <Field label="Partita IVA"><Input name="vat_number" defaultValue={c.vat_number ?? ""} inputMode="numeric" /></Field>
              <Field label="Sede"><Input name="address" defaultValue={c.address ?? ""} placeholder="Via, numero, città" /></Field>
            </fieldset>
          </ActionForm>
        </div>
      </Card>

      <Card>
        <CardHeader title="Orari standard del turno" subtitle="Precompilano le ore nell'app di cantiere: l'operaio conferma con un tocco e cambia solo se serve." />
        <div className="px-5 py-4">
          <ActionForm action={updateCompany} submitLabel={submit} showSuccess>
            <input type="hidden" name="section" value="orari" />
            <fieldset disabled={dis} className="grid grid-cols-3 gap-3">
              <Field label="Inizio"><Input name="default_start_time" type="time" defaultValue={c.default_start_time} required /></Field>
              <Field label="Fine"><Input name="default_end_time" type="time" defaultValue={c.default_end_time} required /></Field>
              <Field label="Pausa (min)"><Input name="default_break_minutes" type="number" min="0" max="240" step="5" defaultValue={c.default_break_minutes} required /></Field>
            </fieldset>
          </ActionForm>
        </div>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader title="Soglie del semaforo" subtitle="Quando un cantiere passa da verde a giallo e a rosso nel cruscotto." />
        <div className="grid gap-6 px-5 py-4 md:grid-cols-2">
          <ActionForm action={updateCompany} submitLabel={submit} showSuccess>
            <input type="hidden" name="section" value="soglie" />
            <fieldset disabled={dis} className="grid grid-cols-2 gap-3">
              <Field label="Attenzione (giallo) oltre %"><Input name="threshold_warning" type="number" min="0" max="100" step="0.5" defaultValue={c.threshold_warning} required /></Field>
              <Field label="Critico (rosso) oltre %"><Input name="threshold_critical" type="number" min="0" max="100" step="0.5" defaultValue={c.threshold_critical} required /></Field>
            </fieldset>
          </ActionForm>
          <div className="space-y-2 rounded-lg bg-ink-50 px-4 py-3 text-sm text-ink-700">
            <p className="flex gap-2 font-semibold"><Info className="mt-0.5 h-4 w-4 shrink-0" /> Come funziona</p>
            <p><strong>Costi</strong>: confrontiamo il costo previsto a fine lavori (costi sostenuti proiettati sull&apos;avanzamento) con il budget. Se lo supera di più del {c.threshold_warning}% il cantiere diventa giallo, oltre il {c.threshold_critical}% rosso.</p>
            <p><strong>Tempi</strong>: confrontiamo il tempo trascorso con l&apos;avanzamento lavori. Se il tempo corre più dell&apos;avanzamento di oltre {c.threshold_warning} punti è giallo, oltre {c.threshold_critical} rosso.</p>
            <p className="text-xs text-ink-500">Valori tipici: 5% e 10%. Su lavori a basso margine conviene abbassarle.</p>
          </div>
        </div>
      </Card>
    </>
  );
}
