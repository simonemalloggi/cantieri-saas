"use client";
import { useState } from "react";
import { Field, Input, Select, Textarea } from "@/components/ui";
import { SITE_STATUS_LABEL } from "@/lib/labels";

import { NEW_CLIENT, type Option, type SiteDraft } from "./site-draft";

/** Campi anagrafici del cantiere (form non controllato: i valori si leggono dal FormData). */
export function SiteFields({
  defaults, clients, foremen, showStatus = true,
}: { defaults: Partial<SiteDraft>; clients: Option[]; foremen: Option[]; showStatus?: boolean }) {
  const [client, setClient] = useState(defaults.client_id || (defaults.new_client_name ? NEW_CLIENT : ""));
  return (
    <div className="grid gap-4 sm:grid-cols-6">
      <Field label="Nome del cantiere *" className="sm:col-span-4">
        <Input name="name" required maxLength={200} defaultValue={defaults.name} placeholder="Es. Urbanizzazione lottizzazione Le Fonti" />
      </Field>
      <Field label="Codice" hint="Suggerito in automatico" className="sm:col-span-2">
        <Input name="code" maxLength={40} defaultValue={defaults.code} placeholder="C-2026-001" />
      </Field>

      <Field label="Cliente" className="sm:col-span-3">
        <Select name="client_id" value={client} onChange={(e) => setClient(e.target.value)}>
          <option value="">— Nessun cliente —</option>
          {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value={NEW_CLIENT}>+ Nuovo cliente…</option>
        </Select>
      </Field>
      <Field label="Capocantiere" className="sm:col-span-3">
        <Select name="foreman_id" defaultValue={defaults.foreman_id ?? ""}>
          <option value="">— Da assegnare —</option>
          {foremen.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </Select>
      </Field>
      {client === NEW_CLIENT && (
        <Field label="Nome nuovo cliente *" hint="Verrà aggiunto all'anagrafica clienti" className="sm:col-span-6">
          <Input name="new_client_name" required maxLength={200} defaultValue={defaults.new_client_name} placeholder="Ragione sociale del committente" autoFocus />
        </Field>
      )}

      <Field label="Indirizzo" className="sm:col-span-6">
        <Input name="address" maxLength={300} defaultValue={defaults.address} placeholder="Via, comune, provincia" />
      </Field>

      <Field label="Data inizio" className="sm:col-span-2">
        <Input type="date" name="start_date" defaultValue={defaults.start_date} />
      </Field>
      <Field label="Fine prevista" className="sm:col-span-2">
        <Input type="date" name="planned_end_date" defaultValue={defaults.planned_end_date} />
      </Field>
      {showStatus && (
        <Field label="Stato" className="sm:col-span-2">
          <Select name="status" defaultValue={defaults.status || "active"}>
            {["planned", "active", "suspended", "closed"].map((s) => <option key={s} value={s}>{SITE_STATUS_LABEL[s]}</option>)}
          </Select>
        </Field>
      )}

      <Field label="Descrizione" className="sm:col-span-6">
        <Textarea name="description" maxLength={4000} defaultValue={defaults.description} placeholder="Lavorazioni principali, note per la squadra, riferimenti di gara…" />
      </Field>
    </div>
  );
}

