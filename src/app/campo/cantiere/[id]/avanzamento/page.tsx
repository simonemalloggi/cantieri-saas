"use client";
import { useState } from "react";
import { useParams } from "next/navigation";
import { CircleCheckBig, CloudOff } from "lucide-react";
import { useCampo, type SubmitOutcome } from "@/components/campo/campo-context";
import { RefGate } from "@/components/campo/pickers";
import { BigButton, BigLink, Notice, ScreenHeader, Section, StickyBar, StickySpacer, Stepper } from "@/components/campo/ui";

export default function AvanzamentoPage() {
  return (
    <RefGate>
      <Avanzamento />
    </RefGate>
  );
}

/** Capocantiere/ufficio: aggiorna la percentuale di avanzamento delle fasi (passi del 5%). */
function Avanzamento() {
  const { id } = useParams<{ id: string }>();
  const { ref, session, submit, updateRef } = useCampo();
  const site = ref!.sites.find((s) => s.id === id);
  const phases = ref!.phases.filter((p) => p.site_id === id).sort((a, b) => a.sort - b.sort);
  const [values, setValues] = useState<Record<string, number>>(() => Object.fromEntries(phases.map((p) => [p.id, p.progress_pct])));
  const [sending, setSending] = useState(false);
  const [outcome, setOutcome] = useState<SubmitOutcome | null>(null);

  if (!session.isManager) {
    return (
      <>
        <ScreenHeader title="Avanzamento" />
        <Section>
          <Notice tone="warn">Solo il capocantiere può aggiornare l&apos;avanzamento.</Notice>
        </Section>
      </>
    );
  }
  if (!site) {
    return (
      <>
        <ScreenHeader title="Avanzamento" />
        <Section>
          <Notice tone="warn">Cantiere non trovato sul telefono. Torna alla home con la rete attiva.</Notice>
        </Section>
      </>
    );
  }

  const changed = phases.filter((p) => values[p.id] !== p.progress_pct);
  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v / 5) * 5));
  const set = (pid: string, v: number) => setValues((prev) => ({ ...prev, [pid]: clamp(v) }));

  async function save() {
    if (!site || !changed.length) return;
    setSending(true);
    const upd = changed.map((p) => ({ phaseId: p.id, pct: values[p.id] }));
    try {
      const res = await submit({ type: "progress", payload: { siteId: site.id, phases: upd }, label: `Avanzamento ${site.name}` });
      if (res.state !== "error") {
        updateRef((r) => ({
          ...r,
          phases: r.phases.map((p) => {
            const u = upd.find((x) => x.phaseId === p.id);
            return u ? { ...p, progress_pct: u.pct } : p;
          }),
        }));
      }
      setOutcome(res);
    } catch {
      setOutcome({ state: "error", message: "Non riesco a salvare sul telefono. Riprova." });
    } finally {
      setSending(false);
    }
  }

  if (outcome) {
    return (
      <div className="px-4 pt-10 pb-10 text-center">
        {outcome.state === "sent" ? <CircleCheckBig className="mx-auto size-28 text-ok" /> : outcome.state === "queued" ? <CloudOff className="mx-auto size-24 text-warn" /> : null}
        <h1 className="mt-4 text-3xl font-extrabold">
          {outcome.state === "sent" ? "Avanzamento salvato" : outcome.state === "queued" ? "Salvato sul telefono" : "Non accettato"}
        </h1>
        <p className="mt-2 text-lg text-ink-700">
          {outcome.state === "queued" ? "Parte da solo appena c'è campo." : outcome.state === "error" ? outcome.message : site.name}
        </p>
        <div className="mx-auto mt-8 max-w-sm">
          <BigLink href="/campo" variant="dark" className="min-h-16 text-xl">
            Torna alla home
          </BigLink>
        </div>
      </div>
    );
  }

  return (
    <div>
      <ScreenHeader title="Avanzamento" subtitle={site.name} back="/campo" />
      {!phases.length && (
        <Section>
          <Notice>Questo cantiere non ha fasi. L&apos;ufficio può crearle dal pannello.</Notice>
        </Section>
      )}
      <div className="flex flex-col gap-3 px-4 py-2">
        {phases.map((p) => {
          const v = values[p.id] ?? 0;
          return (
            <div key={p.id} className="rounded-2xl bg-white p-4 ring-2 ring-ink-200">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-lg font-bold">{p.name}</p>
                {v !== p.progress_pct && <span className="text-base font-semibold text-brand-700">era {p.progress_pct}%</span>}
              </div>
              <div className="mt-2">
                <Stepper value={`${v}%`} onDec={() => set(p.id, v - 5)} onInc={() => set(p.id, v + 5)} decDisabled={v <= 0} incDisabled={v >= 100} />
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={v}
                onChange={(e) => set(p.id, Number(e.target.value))}
                aria-label={`Avanzamento ${p.name}`}
                className="mt-4 h-10 w-full accent-brand-500"
              />
            </div>
          );
        })}
      </div>
      <StickySpacer />
      <StickyBar>
        <BigButton className="min-h-16 text-xl" disabled={!changed.length || sending} onClick={() => void save()}>
          {sending ? "Salvo…" : changed.length ? `Salva avanzamento (${changed.length})` : "Nessuna modifica"}
        </BigButton>
      </StickyBar>
    </div>
  );
}
