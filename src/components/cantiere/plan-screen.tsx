"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ClipboardPaste, Save, X } from "lucide-react";
import { Alert, Button, Card, Field } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { savePlanAction } from "@/app/app/cantieri/actions";
import { NumberCell, PasteImport, PlanEditor, TemplatePicker, templateApplier } from "./plan-editor";
import type { PlanPhase } from "./plan";

/** Editor di fasi, budget e avanzamento della scheda cantiere. */
export function PlanScreen({
  siteId, initialContract, initialPhases, lastProgressUpdate,
}: { siteId: string; initialContract: number; initialPhases: PlanPhase[]; lastProgressUpdate: string | null }) {
  const router = useRouter();
  const [contract, setContract] = useState(initialContract);
  const [phases, setPhases] = useState(initialPhases);
  const [dirty, setDirty] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [msg, setMsg] = useState<{ tone: "red" | "green"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const change = (p: PlanPhase[]) => { setPhases(p); setDirty(true); setMsg(null); };
  const pickTemplate = templateApplier(contract, phases, change);

  const removed = initialPhases.filter((p) => p.id && !phases.some((x) => x.id === p.id));

  function save() {
    if (removed.length && !window.confirm(
      `Stai eliminando ${removed.length} fas${removed.length === 1 ? "e" : "i"} (${removed.map((r) => r.name).join(", ")}). Le registrazioni collegate resteranno sul cantiere senza fase. Continuare?`,
    )) return;
    start(async () => {
      try {
        const r = await savePlanAction(siteId, { contract, phases });
        if (r?.ok) {
          setDirty(false);
          setMsg({ tone: "green", text: r.message ?? "Salvato." });
          router.refresh();
        } else setMsg({ tone: "red", text: r?.error ?? "Salvataggio non riuscito." });
      } catch {
        setMsg({ tone: "red", text: "Connessione non riuscita. Riprova." });
      }
    });
  }

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Importo del contratto (€)" hint="Le varianti approvate si sommano in automatico">
            <div className="rounded-lg ring-1 ring-inset ring-ink-200">
              <NumberCell ariaLabel="Importo contratto" value={contract} onChange={(n) => { setContract(n); setDirty(true); }} className="h-10 text-base font-semibold" />
            </div>
          </Field>
          <div className="md:col-span-2 md:self-end">
            <TemplatePicker onPick={pickTemplate} />
            <p className="mt-1 text-xs text-ink-500">
              Aggiorna la colonna <b>Avanz.</b> almeno una volta a settimana: è la base di previsioni e semafori.
              {lastProgressUpdate && <> Ultimo aggiornamento: {fmtDateTime(lastProgressUpdate)}.</>}
            </p>
          </div>
        </div>
      </Card>

      <Card className="p-3 sm:p-4">
        <PlanEditor phases={phases} onChange={change} contract={contract} showProgress />
      </Card>

      {showImport ? (
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink-900">Incolla dal tuo preventivo o da Excel</h3>
            <button type="button" onClick={() => setShowImport(false)} className="rounded p-1 text-ink-400 hover:bg-ink-100" aria-label="Chiudi"><X size={16} /></button>
          </div>
          <PasteImport hasPhases={phases.length > 0} onImport={(p, mode) => { change(mode === "replace" ? p : [...phases, ...p]); setShowImport(false); }} />
        </Card>
      ) : null}

      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

      <div className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-ink-200 bg-ink-50/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:bg-white/95">
        <Button type="button" variant="ghost" size="sm" onClick={() => setShowImport((v) => !v)}><ClipboardPaste size={16} /> Incolla da Excel</Button>
        <div className="flex items-center gap-3">
          {dirty && <span className="text-xs font-medium text-warn">Modifiche non salvate</span>}
          <Button type="button" onClick={save} disabled={pending || !dirty}><Save size={16} /> {pending ? "Salvataggio…" : "Salva fasi e budget"}</Button>
        </div>
      </div>
    </div>
  );
}
