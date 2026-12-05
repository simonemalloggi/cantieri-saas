"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ImageOff, Trash2 } from "lucide-react";
import { createSal, deleteSal } from "@/app/app/cantieri/[id]/sal/actions";
import { Alert, Button, ButtonLink, Card, CardHeader, Field, Input, Textarea, cx } from "@/components/ui";
import { fmtDate } from "@/lib/format";

type PhotoOpt = { id: string; caption: string | null; taken_at: string; url: string | null };
const MAX_PHOTOS = 12;

export function SalForm({
  siteId, kind, defaultNumber, defaultFrom, defaultTo, photos,
}: { siteId: string; kind: "sal" | "final"; defaultNumber: number; defaultFrom: string; defaultTo: string; photos: PhotoOpt[] }) {
  const router = useRouter();
  const [number, setNumber] = useState(defaultNumber);
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [notes, setNotes] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (id: string) =>
    setSelected((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : xs.length >= MAX_PHOTOS ? xs : [...xs, id]));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await createSal({
      site_id: siteId, kind, number, period_from: from || null, period_to: to || null, notes: notes || null, photo_ids: selected,
    });
    if (!res.ok) {
      setBusy(false);
      return setError(res.error);
    }
    window.open(`/api/report/sal/${res.id}`, "_blank", "noopener");
    router.push(`/app/cantieri/${siteId}/sal`);
  }

  const title = kind === "final" ? "Relazione di fine lavori" : "Nuovo SAL";
  return (
    <form onSubmit={submit} className="space-y-6">
      <Card>
        <CardHeader
          title={title}
          subtitle="L'importo viene calcolato in automatico: importo lavori × avanzamento delle fasi − SAL già emessi. Aggiorna l'avanzamento delle fasi prima di emettere."
        />
        <div className="grid gap-4 p-5 sm:grid-cols-4">
          <Field label="Numero" hint="Progressivo automatico">
            <Input type="number" min={1} max={999} value={number} onChange={(e) => setNumber(Number(e.target.value))} required />
          </Field>
          <Field label="Periodo dal"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="al"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
          <div />
          <Field label="Note per il committente" className="sm:col-span-4">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} maxLength={4000}
              placeholder={kind === "final" ? "Es. lavori ultimati il …, collaudo previsto il …" : "Es. lavorazioni eseguite nel periodo, eventuali sospensioni"} />
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader title="Foto da includere" subtitle={`Seleziona fino a ${MAX_PHOTOS} foto (2 per pagina). Selezionate: ${selected.length}`} />
        <div className="p-5">
          {photos.length === 0 ? (
            <p className="text-sm text-ink-500">Nessuna foto del cantiere disponibile per i report.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {photos.map((p) => {
                const on = selected.includes(p.id);
                const pos = selected.indexOf(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggle(p.id)}
                    className={cx("group relative overflow-hidden rounded-lg text-left ring-2", on ? "ring-brand-500" : "ring-transparent hover:ring-ink-200")}
                    aria-pressed={on}
                  >
                    {p.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.url} alt={p.caption ?? "Foto cantiere"} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                    ) : (
                      <div className="flex aspect-[4/3] items-center justify-center bg-ink-100 text-ink-400"><ImageOff className="h-6 w-6" /></div>
                    )}
                    <div className="px-2 py-1 text-xs text-ink-600">
                      {fmtDate(p.taken_at)}{p.caption ? ` · ${p.caption}` : ""}
                    </div>
                    {on && (
                      <span className="absolute right-1.5 top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-500 px-1 text-xs font-bold text-white">
                        {pos + 1}
                      </span>
                    )}
                    {!on && selected.length >= MAX_PHOTOS && <span className="absolute inset-0 bg-white/50" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      {error && <Alert tone="red">{error}</Alert>}
      <div className="flex justify-end gap-2">
        <ButtonLink href={`/app/cantieri/${siteId}/sal`} variant="secondary">Annulla</ButtonLink>
        <Button type="submit" disabled={busy}><Check className="h-4 w-4" aria-hidden />{busy ? "Emissione…" : kind === "final" ? "Emetti relazione finale" : "Emetti SAL"}</Button>
      </div>
    </form>
  );
}

export function DeleteSalButton({ id, siteId }: { id: string; siteId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={busy}
      aria-label="Elimina"
      onClick={async () => {
        if (!confirm("Eliminare questo documento? Potrai riemetterlo con dati aggiornati.")) return;
        setBusy(true);
        const res = await deleteSal(id, siteId);
        setBusy(false);
        if (!res.ok) alert(res.error);
        router.refresh();
      }}
    >
      <Trash2 className="h-4 w-4 text-bad" />
    </Button>
  );
}
