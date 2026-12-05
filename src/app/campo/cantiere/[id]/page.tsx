"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CircleCheckBig, CloudOff, Gauge, Package, Search, TriangleExclamationPoint, Truck, Users } from "lucide-react";
import { useCampo, useSentToday, type SubmitOutcome } from "@/components/campo/campo-context";
import { PhasePicker, RefGate } from "@/components/campo/pickers";
import {
  BigButton, BigLink, Chip, FieldLabel, Notice, OptionRow, ScreenHeader, Section, StickyBar, StickySpacer, Stepper, Toggle, fieldInput,
} from "@/components/campo/ui";
import { newId } from "@/lib/offline/ids";
import { fmtH, fromMinutes, shiftHours, toMinutes } from "@/lib/offline/time";
import type { RefMaterial, ShiftPayload } from "@/lib/offline/types";

export default function TurnoPage() {
  return (
    <RefGate>
      <Wizard />
    </RefGate>
  );
}

type Step = 1 | 2 | 3 | "done";
const num = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 });

function Wizard() {
  const { id } = useParams<{ id: string }>();
  const { ref, session, submit, updateRef, online } = useCampo();
  const sentToday = useSentToday();
  const r = ref!; // garantito da RefGate
  const site = r.sites.find((s) => s.id === id);

  // Assegnazioni di oggi per questo cantiere
  const todayAssign = useMemo(() => r.assignments.filter((a) => a.work_date === r.today && a.site_id === id), [r, id]);
  const assignedEmployees = useMemo(
    () => Array.from(new Set(todayAssign.map((a) => a.employee_id).filter((x): x is string => !!x))),
    [todayAssign],
  );
  const assignedVehicles = useMemo(
    () => Array.from(new Set(todayAssign.map((a) => a.vehicle_id).filter((x): x is string => !!x))),
    [todayAssign],
  );

  const base = r.lastShift ?? session.defaults;
  const [step, setStep] = useState<Step>(1);
  const [start, setStart] = useState(() => toMinutes(base.startTime));
  const [end, setEnd] = useState(() => toMinutes(base.endTime));
  const [brk, setBrk] = useState(base.breakMinutes);
  const [phaseId, setPhaseId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [showNotes, setShowNotes] = useState(false);

  // Squadra (capocantiere/ufficio). Senza dipendente collegato si registra solo per la squadra.
  const mustTeam = session.isManager && !session.employeeId;
  const [team, setTeam] = useState(mustTeam);
  const [crew, setCrew] = useState<Set<string>>(
    () => new Set([...assignedEmployees, ...(session.employeeId ? [session.employeeId] : [])]),
  );

  const [equip, setEquip] = useState<Map<string, number> | null>(null);
  const [showAllVehicles, setShowAllVehicles] = useState(false);
  const [mats, setMats] = useState<Map<string, number>>(new Map());
  const [q, setQ] = useState("");
  const [sending, setSending] = useState(false);
  const [outcome, setOutcome] = useState<SubmitOutcome | null>(null);

  const startStr = fromMinutes(start);
  const endStr = fromMinutes(end);
  const hours = shiftHours(startStr, endStr, brk);
  const people = team ? Array.from(crew) : session.employeeId ? [session.employeeId] : [];

  if (!site) {
    return (
      <>
        <ScreenHeader title="Cantiere" />
        <Section>
          <Notice tone="warn">Cantiere non trovato sul telefono. Torna alla home con la rete attiva per aggiornare l&apos;elenco.</Notice>
        </Section>
      </>
    );
  }

  function goStep2() {
    if (equip === null) setEquip(new Map(assignedVehicles.map((v) => [v, hours])));
    setStep(2);
    window.scrollTo(0, 0);
  }
  function goStep3() {
    setStep(3);
    window.scrollTo(0, 0);
  }

  async function send(noMaterials = false) {
    if (!site || sending) return;
    setSending(true);
    const payload: ShiftPayload = {
      siteId: site.id,
      workDate: r.today,
      phaseId,
      startTime: startStr,
      endTime: endStr,
      breakMinutes: brk,
      notes: notes.trim() || null,
      operatorEmployeeId: session.employeeId,
      timesheets: people.map((employeeId) => ({ clientUuid: newId(), employeeId })),
      equipment: Array.from(equip ?? new Map<string, number>())
        .filter(([, h]) => h > 0)
        .map(([vehicleId, h]) => ({ clientUuid: newId(), vehicleId, hours: h })),
      materials: noMaterials
        ? []
        : Array.from(mats)
            .filter(([, qty]) => qty > 0)
            .map(([materialId, quantity]) => ({
              clientUuid: newId(),
              materialId,
              quantity,
              unit: r.materials.find((m) => m.id === materialId)?.unit ?? "pz",
            })),
    };
    if (noMaterials) setMats(new Map());
    try {
      const res = await submit({ type: "shift", payload, label: `Turno ${site.name}` });
      if (res.state !== "error" && session.employeeId && people.includes(session.employeeId)) {
        updateRef((x) => (x.sentToday.includes(site.id) ? x : { ...x, sentToday: [...x.sentToday, site.id] }));
      }
      setOutcome(res);
    } catch {
      setOutcome({ state: "error", message: "Non riesco a salvare sul telefono. Riprova." });
    } finally {
      setSending(false);
      setStep("done");
      window.scrollTo(0, 0);
    }
  }

  // ------------------------------------------------------------------ done
  if (step === "done" && outcome) {
    const eqCount = Array.from(equip ?? []).filter(([, h]) => h > 0).length;
    const matCount = Array.from(mats).filter(([, x]) => x > 0).length;
    return (
      <div className="px-4 pt-8 pb-10 text-center">
        {outcome.state === "error" ? (
          <>
            <TriangleExclamationPoint className="mx-auto size-24 text-bad" />
            <h1 className="mt-4 text-3xl font-extrabold">Turno non accettato</h1>
            <p className="mt-2 text-lg text-ink-700">{outcome.message}</p>
            <p className="mt-2 text-base text-ink-600">Lo trovi nella home tra gli invii non accettati: puoi riprovare o eliminarlo.</p>
          </>
        ) : (
          <>
            {outcome.state === "sent" ? (
              <CircleCheckBig className="mx-auto size-28 text-ok" strokeWidth={2.5} />
            ) : (
              <CloudOff className="mx-auto size-24 text-warn" />
            )}
            <h1 className="mt-4 text-3xl font-extrabold">{outcome.state === "sent" ? "Turno inviato" : "Turno salvato"}</h1>
            {outcome.state === "queued" && (
              <p className="mt-2 text-lg font-semibold text-ink-700">È sul telefono: parte da solo appena c&apos;è campo.</p>
            )}
          </>
        )}
        <div className="mx-auto mt-6 max-w-sm rounded-2xl bg-white p-5 text-left text-lg ring-2 ring-ink-200">
          <p className="font-extrabold">{site.name}</p>
          <p className="tabular mt-1">
            {startStr} – {endStr}, pausa {brk} min = <b>{fmtH(hours)}</b>
          </p>
          {people.length > 1 && <p className="mt-1">{people.length} persone</p>}
          <p className="mt-1">{eqCount ? `${eqCount} ${eqCount === 1 ? "mezzo" : "mezzi"}` : "Nessun mezzo"}</p>
          <p className="mt-1">{matCount ? `${matCount} ${matCount === 1 ? "materiale" : "materiali"}` : "Nessun materiale"}</p>
        </div>
        <div className="mx-auto mt-8 max-w-sm">
          <BigLink href="/campo" variant="dark" className="min-h-16 text-xl">
            Torna alla home
          </BigLink>
        </div>
      </div>
    );
  }

  const stepTitle = step === 1 ? "Turno" : step === 2 ? "Mezzi" : "Materiali";
  return (
    <div>
      <ScreenHeader
        title={site.name}
        subtitle={`Passo ${step} di 3 · ${stepTitle}`}
        back={step === 1 ? "/campo" : null}
        right={
          step !== 1 ? (
            <button type="button" onClick={() => setStep(step === 3 ? 2 : 1)} className="min-h-14 rounded-2xl px-4 text-base font-bold text-ink-800 ring-2 ring-inset ring-ink-300">
              Indietro
            </button>
          ) : undefined
        }
      />
      <div className="flex gap-1.5 px-4 pb-2" aria-hidden>
        {[1, 2, 3].map((n) => (
          <div key={n} className={"h-2 flex-1 rounded-full " + (n <= (step as number) ? "bg-brand-500" : "bg-ink-200")} />
        ))}
      </div>

      {!online && (
        <div className="px-4 pt-1">
          <Notice>Senza rete: il turno viene salvato sul telefono e inviato dopo.</Notice>
        </div>
      )}

      {step === 1 && (
        <>
          {sentToday.has(site.id) && (
            <div className="px-4 pt-2">
              <Notice tone="warn">Hai già inviato il turno di oggi qui. Se invii ancora, si aggiunge un altro turno.</Notice>
            </div>
          )}
          <Section>
            <div className="rounded-2xl bg-ink-900 p-5 text-center text-white">
              <p className="tabular text-3xl font-extrabold">
                {startStr} – {endStr}
              </p>
              <p className="mt-1 text-lg text-ink-200">pausa {brk} min</p>
              <p className="tabular mt-2 text-4xl font-black text-brand-400">= {fmtH(hours)}</p>
            </div>
          </Section>
          <Section>
            <div className="flex flex-col gap-4 rounded-2xl bg-white p-4 ring-2 ring-ink-200">
              <Stepper label="Inizio" value={startStr} small onDec={() => setStart((v) => Math.max(0, v - 30))} onInc={() => setStart((v) => Math.min(end - 30, v + 30))} />
              <Stepper label="Fine" value={endStr} small onDec={() => setEnd((v) => Math.max(start + 30, v - 30))} onInc={() => setEnd((v) => Math.min(23 * 60 + 30, v + 30))} />
              <Stepper label="Pausa" value={`${brk}′`} small onDec={() => setBrk((v) => Math.max(0, v - 15))} onInc={() => setBrk((v) => Math.min(240, v + 15))} />
            </div>
          </Section>

          {r.phases.some((p) => p.site_id === site.id) && (
            <Section title="Fase (facoltativa)">
              <PhasePicker siteId={site.id} value={phaseId} onChange={setPhaseId} />
            </Section>
          )}

          {session.isManager && (
            <Section>
              {!mustTeam && <Toggle checked={team} onChange={setTeam} label="Registra per la squadra" hint="Un turno per ogni persona scelta" />}
              {team && (
                <div className="mt-3 flex flex-col gap-2">
                  <p className="flex items-center gap-2 text-base font-bold text-ink-800">
                    <Users className="size-5" /> Chi c&apos;era ({crew.size})
                  </p>
                  {[...r.employees]
                    .sort((a, b) => Number(crew.has(b.id) || assignedEmployees.includes(b.id)) - Number(crew.has(a.id) || assignedEmployees.includes(a.id)))
                    .map((e) => (
                      <OptionRow
                        key={e.id}
                        multi
                        selected={crew.has(e.id)}
                        onClick={() =>
                          setCrew((prev) => {
                            const n = new Set(prev);
                            if (n.has(e.id)) n.delete(e.id);
                            else n.add(e.id);
                            return n;
                          })
                        }
                        title={e.id === session.employeeId ? `${e.full_name} (io)` : e.full_name}
                        subtitle={e.job_title ?? undefined}
                      />
                    ))}
                </div>
              )}
            </Section>
          )}

          <Section>
            {showNotes ? (
              <>
                <FieldLabel htmlFor="note">Nota</FieldLabel>
                <textarea id="note" rows={3} className={fieldInput} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Es. pioggia dalle 15" />
              </>
            ) : (
              <BigButton variant="outline" onClick={() => setShowNotes(true)}>
                + Aggiungi nota
              </BigButton>
            )}
          </Section>

          {session.isManager && (
            <Section>
              <Link href={`/campo/cantiere/${site.id}/avanzamento`} className="flex min-h-14 items-center justify-center gap-2 text-base font-bold text-ink-700 underline">
                <Gauge className="size-5" /> Aggiorna avanzamento lavori
              </Link>
            </Section>
          )}

          <StickySpacer />
          <StickyBar>
            {!session.employeeId && !team && <p className="text-center text-base font-semibold text-bad">Il tuo utente non è collegato a un dipendente: contatta l&apos;ufficio.</p>}
            <BigButton className="min-h-16 text-xl" disabled={hours <= 0 || people.length === 0} onClick={goStep2}>
              Avanti
            </BigButton>
          </StickyBar>
        </>
      )}

      {step === 2 && (
        <EquipmentStep
          equip={equip ?? new Map()}
          setEquip={setEquip}
          assigned={assignedVehicles}
          showAll={showAllVehicles}
          setShowAll={setShowAllVehicles}
          shiftHours={hours}
          onNext={goStep3}
        />
      )}

      {step === 3 && (
        <>
          <MaterialsStep mats={mats} setMats={setMats} q={q} setQ={setQ} materials={r.materials} />
          <StickySpacer tall />
          <StickyBar>
            <div className="grid grid-cols-[auto_1fr] gap-2">
              <BigButton variant="outline" className="min-h-16 px-4 text-base" disabled={sending} onClick={() => void send(true)}>
                Nessun materiale
              </BigButton>
              <BigButton variant="success" className="min-h-16 text-xl" disabled={sending} onClick={() => void send(false)}>
                {sending ? "Invio…" : "Invia"}
              </BigButton>
            </div>
          </StickyBar>
        </>
      )}
    </div>
  );
}

function EquipmentStep({
  equip, setEquip, assigned, showAll, setShowAll, shiftHours: h, onNext,
}: {
  equip: Map<string, number>;
  setEquip: (m: Map<string, number>) => void;
  assigned: string[];
  showAll: boolean;
  setShowAll: (v: boolean) => void;
  shiftHours: number;
  onNext: () => void;
}) {
  const { ref } = useCampo();
  const vehicles = ref?.vehicles ?? [];
  const selected = (id: string) => equip.has(id);
  const toggle = (id: string) => {
    const n = new Map(equip);
    if (n.has(id)) n.delete(id);
    else n.set(id, h);
    setEquip(n);
  };
  const setHours = (id: string, v: number) => {
    const n = new Map(equip);
    n.set(id, Math.max(0.5, Math.min(24, v)));
    setEquip(n);
  };
  const first = vehicles.filter((v) => assigned.includes(v.id) || equip.has(v.id));
  const rest = vehicles.filter((v) => !first.includes(v));

  const row = (v: (typeof vehicles)[number]) => (
    <div key={v.id} className={"rounded-2xl " + (selected(v.id) ? "bg-brand-50 ring-3 ring-brand-500" : "")}>
      <OptionRow multi selected={selected(v.id)} onClick={() => toggle(v.id)} title={v.name} subtitle={v.plate ?? undefined} />
      {selected(v.id) && (
        <div className="px-4 pt-1 pb-3">
          <Stepper label="Ore" small value={num.format(equip.get(v.id) ?? 0)} onDec={() => setHours(v.id, (equip.get(v.id) ?? 0) - 0.5)} onInc={() => setHours(v.id, (equip.get(v.id) ?? 0) + 0.5)} />
        </div>
      )}
    </div>
  );

  return (
    <>
      <Section title={<span className="flex items-center gap-2"><Truck className="size-6" /> Mezzi usati oggi</span>}>
        {!vehicles.length && <Notice>Nessun mezzo in anagrafica.</Notice>}
        <div className="flex flex-col gap-2">{first.map(row)}</div>
        {!first.length && vehicles.length > 0 && !showAll && <p className="mb-2 text-base text-ink-600">Nessun mezzo assegnato oggi a questo cantiere.</p>}
        {rest.length > 0 &&
          (showAll ? (
            <div className="mt-3 flex flex-col gap-2">
              <p className="text-base font-bold text-ink-700">Altri mezzi</p>
              {rest.map(row)}
            </div>
          ) : (
            <BigButton variant="outline" className="mt-3" onClick={() => setShowAll(true)}>
              + Aggiungi un altro mezzo
            </BigButton>
          ))}
      </Section>
      <StickySpacer tall />
      <StickyBar>
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <BigButton
            variant="outline"
            className="min-h-16 px-4 text-base"
            onClick={() => {
              setEquip(new Map());
              onNext();
            }}
          >
            Nessun mezzo
          </BigButton>
          <BigButton className="min-h-16 text-xl" onClick={onNext}>
            Avanti{equip.size ? ` (${equip.size})` : ""}
          </BigButton>
        </div>
      </StickyBar>
    </>
  );
}

function stepFor(unit: string) {
  return /^(m3|mc|m³|t|ton|q)$/i.test(unit.trim()) ? 0.5 : 1;
}

function MaterialsStep({
  mats, setMats, q, setQ, materials,
}: { mats: Map<string, number>; setMats: (m: Map<string, number>) => void; q: string; setQ: (v: string) => void; materials: RefMaterial[] }) {
  const favorites = materials.filter((m) => m.favorite);
  const chosen = materials.filter((m) => mats.has(m.id));
  const search = q.trim().toLowerCase();
  const found = search ? materials.filter((m) => !mats.has(m.id) && m.name.toLowerCase().includes(search)).slice(0, 12) : [];

  const set = (id: string, v: number) => {
    const n = new Map(mats);
    if (v <= 0) n.delete(id);
    else n.set(id, Math.round(v * 1000) / 1000);
    setMats(n);
  };
  const add = (m: RefMaterial) => set(m.id, stepFor(m.unit));

  return (
    <>
      <Section title={<span className="flex items-center gap-2"><Package className="size-6" /> Materiali usati</span>}>
        {favorites.filter((m) => !mats.has(m.id)).length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {favorites
              .filter((m) => !mats.has(m.id))
              .map((m) => (
                <Chip key={m.id} onClick={() => add(m)}>
                  + {m.name}
                </Chip>
              ))}
          </div>
        )}
        {chosen.length > 0 && (
          <div className="flex flex-col gap-2">
            {chosen.map((m) => {
              const qty = mats.get(m.id) ?? 0;
              const st = stepFor(m.unit);
              return (
                <div key={m.id} className="rounded-2xl bg-brand-50 p-4 ring-3 ring-brand-500">
                  <p className="text-lg font-bold">{m.name}</p>
                  <div className="mt-2">
                    <Stepper
                      small
                      label={<span className="text-lg">{m.unit}</span>}
                      value={num.format(qty)}
                      onDec={() => set(m.id, qty - st)}
                      onInc={() => set(m.id, qty + st)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Section>
      <Section>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-6 -translate-y-1/2 text-ink-500" />
          <input
            type="search"
            className={fieldInput + " min-h-14 pl-13"}
            placeholder="Cerca altro materiale"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Cerca materiale"
          />
        </div>
        {found.length > 0 && (
          <div className="mt-2 flex flex-col gap-2">
            {found.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  add(m);
                  setQ("");
                }}
                className="flex min-h-14 items-center justify-between rounded-2xl bg-white px-4 text-left text-lg font-semibold ring-2 ring-inset ring-ink-200 active:bg-ink-100"
              >
                <span>{m.name}</span>
                <span className="text-base text-ink-600">{m.unit}</span>
              </button>
            ))}
          </div>
        )}
        {search && !found.length && <p className="mt-2 text-base text-ink-600">Nessun materiale trovato.</p>}
      </Section>
    </>
  );
}
