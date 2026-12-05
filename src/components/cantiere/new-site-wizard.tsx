"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, ClipboardPaste } from "lucide-react";
import { Alert, Button, Card, cx, Field } from "@/components/ui";
import { fmtDate, fmtEur, fmtNum } from "@/lib/format";
import { SITE_STATUS_LABEL } from "@/lib/labels";
import { createSiteAction } from "@/app/app/cantieri/actions";
import { NumberCell, PasteImport, PlanEditor, TemplatePicker, templateApplier } from "./plan-editor";
import { emptyPhase, planTotals, type PlanPhase } from "./plan";
import { SiteFields } from "./site-fields";
import { NEW_CLIENT, readSiteDraft, type Option, type SiteDraft } from "./site-draft";

const STEPS = ["Dati del cantiere", "Contratto, fasi e budget", "Importa e conferma"];

export function NewSiteWizard({
  clients, foremen, suggestedCode, defaultForeman,
}: { clients: Option[]; foremen: Option[]; suggestedCode: string; defaultForeman?: string }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<SiteDraft>({
    name: "", code: suggestedCode, client_id: "", new_client_name: "", address: "", start_date: "", planned_end_date: "",
    foreman_id: defaultForeman ?? "", status: "active", description: "",
  });
  const [contract, setContract] = useState(0);
  const [phases, setPhases] = useState<PlanPhase[]>([emptyPhase()]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const totals = planTotals(phases);
  const pickTemplate = templateApplier(contract, phases, setPhases);
  const usefulPhases = phases.filter((p) => p.name.trim() || Object.values(p.lines).some((v) => v));

  function submitStep1(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = readSiteDraft(new FormData(e.currentTarget));
    if (!d.name) return setError("Il nome del cantiere è obbligatorio.");
    if (d.client_id === NEW_CLIENT && !d.new_client_name) return setError("Indica il nome del nuovo cliente.");
    if (d.start_date && d.planned_end_date && d.planned_end_date < d.start_date)
      return setError("La fine prevista non può essere prima della data di inizio.");
    setError(null);
    setDraft(d);
    setStep(1);
  }

  function goToStep3() {
    const unnamed = phases.findIndex((p) => !p.name.trim() && Object.values(p.lines).some((v) => v));
    if (unnamed >= 0) return setError(`La fase n. ${unnamed + 1} ha degli importi ma non ha un nome.`);
    setError(null);
    setStep(2);
  }

  function create() {
    setError(null);
    start(async () => {
      try {
        const res = await createSiteAction({ site: draft, plan: { contract, phases: usefulPhases } });
        if (res?.ok && res.redirectTo) router.push(res.redirectTo);
        else setError(res?.error ?? "Impossibile creare il cantiere.");
      } catch {
        setError("Connessione non riuscita. Riprova.");
      }
    });
  }

  const clientName =
    draft.client_id === NEW_CLIENT ? `${draft.new_client_name} (nuovo)` : clients.find((c) => c.id === draft.client_id)?.name ?? "—";

  return (
    <div className="space-y-6">
      <ol className="flex flex-wrap gap-2" aria-label="Passaggi">
        {STEPS.map((label, i) => (
          <li key={label} className="flex items-center gap-2">
            <button type="button" disabled={i > step} onClick={() => i < step && setStep(i)}
              className={cx("flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium",
                i === step ? "bg-ink-900 text-white" : i < step ? "bg-brand-100 text-brand-800 hover:bg-brand-200" : "bg-ink-100 text-ink-500")}>
              <span className={cx("flex h-5 w-5 items-center justify-center rounded-full text-xs",
                i === step ? "bg-white text-ink-900" : i < step ? "bg-brand-500 text-white" : "bg-white text-ink-500")}>
                {i < step ? <Check size={12} /> : i + 1}
              </span>
              {label}
            </button>
            {i < STEPS.length - 1 && <span className="hidden h-px w-6 bg-ink-200 sm:block" />}
          </li>
        ))}
      </ol>

      {error && <Alert tone="red">{error}</Alert>}

      {step === 0 && (
        <form onSubmit={submitStep1}>
          <Card className="p-5 sm:p-6">
            <SiteFields defaults={draft} clients={clients} foremen={foremen} />
          </Card>
          <div className="mt-4 flex justify-end">
            <Button type="submit">Avanti <ArrowRight size={16} /></Button>
          </div>
        </form>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <Card className="p-5 sm:p-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Importo del contratto (€)" hint="Imponibile, al netto del ribasso">
                <div className="rounded-lg ring-1 ring-inset ring-ink-200">
                  <NumberCell ariaLabel="Importo contratto" value={contract} onChange={setContract} className="h-10 text-base font-semibold" />
                </div>
              </Field>
              <div className="sm:col-span-2 sm:self-end">
                <TemplatePicker onPick={pickTemplate} />
                <p className="mt-1 text-xs text-ink-500">I modelli propongono le fasi tipiche e, se l&apos;importo è indicato, ripartiscono il ricavo in proporzione: verifica sempre i valori.</p>
              </div>
            </div>
          </Card>
          <Card className="p-3 sm:p-4">
            <PlanEditor phases={phases} onChange={setPhases} contract={contract} />
          </Card>
          <div className="flex flex-wrap justify-between gap-2">
            <Button type="button" variant="ghost" onClick={() => setStep(0)}><ArrowLeft size={16} /> Indietro</Button>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => setStep(2)}><ClipboardPaste size={16} /> Incolla da Excel</Button>
              <Button type="button" onClick={goToStep3}>Avanti <ArrowRight size={16} /></Button>
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="grid gap-4 lg:grid-cols-5">
          <Card className="p-5 lg:col-span-3">
            <h3 className="text-sm font-semibold text-ink-900">Incolla dal tuo preventivo o da Excel <span className="font-normal text-ink-500">(facoltativo)</span></h3>
            <div className="mt-3">
              <PasteImport
                hasPhases={usefulPhases.length > 0}
                onImport={(p, mode) => {
                  setPhases(mode === "replace" ? p : [...usefulPhases, ...p]);
                  setStep(1);
                }}
              />
            </div>
          </Card>
          <Card className="p-5 lg:col-span-2">
            <h3 className="text-sm font-semibold text-ink-900">Riepilogo</h3>
            <dl className="tabular mt-3 space-y-2 text-sm">
              <Row k="Cantiere" v={<>{draft.name}{draft.code && <span className="text-ink-500"> · {draft.code}</span>}</>} />
              <Row k="Cliente" v={clientName} />
              <Row k="Stato" v={SITE_STATUS_LABEL[draft.status]} />
              <Row k="Periodo" v={`${fmtDate(draft.start_date || null)} → ${fmtDate(draft.planned_end_date || null)}`} />
              <Row k="Capocantiere" v={foremen.find((f) => f.id === draft.foreman_id)?.name ?? "Da assegnare"} />
              <div className="my-2 border-t border-ink-100" />
              <Row k="Importo contratto" v={<b>{fmtEur(contract)}</b>} />
              <Row k="Fasi" v={usefulPhases.length} />
              <Row k="Ricavo delle fasi" v={fmtEur(totals.revenue)} />
              <Row k="Costo previsto" v={fmtEur(totals.cost)} />
              <Row k="Margine a budget" v={<b className={contract - totals.cost < 0 ? "text-bad" : "text-ok"}>{fmtEur(contract - totals.cost)}{contract > 0 ? ` · ${fmtNum(((contract - totals.cost) / contract) * 100)}%` : ""}</b>} />
            </dl>
            {usefulPhases.length === 0 && <div className="mt-3"><Alert tone="amber">Nessuna fase inserita: potrai aggiungerle dopo, ma senza budget i semafori dei costi non funzionano.</Alert></div>}
            {contract > 0 && Math.abs(totals.revenue - contract) >= 1 && usefulPhases.length > 0 && (
              <div className="mt-3"><Alert tone="amber">La somma dei ricavi delle fasi non coincide con l&apos;importo del contratto.</Alert></div>
            )}
            <div className="mt-5 flex flex-wrap justify-between gap-2">
              <Button type="button" variant="ghost" onClick={() => setStep(1)} disabled={pending}><ArrowLeft size={16} /> Fasi</Button>
              <Button type="button" onClick={create} disabled={pending}>{pending ? "Creazione in corso…" : <><Check size={16} /> Crea cantiere</>}</Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-500">{k}</dt>
      <dd className="text-right text-ink-900">{v}</dd>
    </div>
  );
}
