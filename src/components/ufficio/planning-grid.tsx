"use client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { AlertTriangle, ChevronLeft, ChevronRight, Copy, HardHat, Plus, Printer, Truck, User, X } from "lucide-react";
import { Alert, Button, ButtonLink, EmptyState, cx } from "@/components/ui";
import { addDaysISO, fmtDate } from "@/lib/format";
import { copyPreviousDay, copyPreviousWeek, removeAssignment, setCellAssignments } from "@/app/app/planning/actions";
import { Modal } from "./modal";

type Res = { id: string; name: string; sub: string | null };
type Site = { id: string; name: string; code: string | null; status: string };
type Asg = { id: string; site_id: string; work_date: string; employee_id: string | null; vehicle_id: string | null; notes: string | null };

const DOW = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];

export function PlanningGrid({
  companyName, monday, days, today, sites, employees, vehicles, assignments,
}: {
  companyName: string; monday: string; days: string[]; today: string; sites: Site[]; employees: Res[]; vehicles: Res[]; assignments: Asg[];
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "green" | "red"; text: string } | null>(null);
  const [cell, setCell] = useState<{ site: Site; date: string } | null>(null);

  const empName = useMemo(() => new Map(employees.map((e) => [e.id, e.name])), [employees]);
  const vehName = useMemo(() => new Map(vehicles.map((e) => [e.id, e.name])), [vehicles]);
  const siteName = useMemo(() => new Map(sites.map((s) => [s.id, s.name])), [sites]);

  // per giorno: risorsa -> cantieri
  const usage = useMemo(() => {
    const m = new Map<string, Map<string, Set<string>>>();
    for (const a of assignments) {
      const d = m.get(a.work_date) ?? new Map<string, Set<string>>();
      for (const k of [a.employee_id && `e:${a.employee_id}`, a.vehicle_id && `v:${a.vehicle_id}`]) {
        if (!k) continue;
        d.set(k, (d.get(k) ?? new Set()).add(a.site_id));
      }
      m.set(a.work_date, d);
    }
    return m;
  }, [assignments]);
  const conflict = (date: string, key: string) => (usage.get(date)?.get(key)?.size ?? 0) > 1;
  const conflictCount = useMemo(() => {
    let n = 0;
    usage.forEach((d) => d.forEach((s) => s.size > 1 && n++));
    return n;
  }, [usage]);

  function act(fn: () => Promise<{ ok: boolean; error?: string; message?: string } | null>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    start(async () => {
      try {
        const r = await fn();
        setMsg(r?.ok ? (r.message ? { tone: "green", text: r.message } : null) : { tone: "red", text: r?.error ?? "Operazione non riuscita." });
      } catch {
        setMsg({ tone: "red", text: "Connessione non riuscita. Riprova." });
      }
    });
  }

  const cellAsg = (siteId: string, date: string) => assignments.filter((a) => a.site_id === siteId && a.work_date === date);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900">Planning settimanale</h1>
          <p className="mt-1 text-sm text-ink-500">
            <span className="hidden print:inline">{companyName} · </span>
            Settimana dal {fmtDate(days[0])} al {fmtDate(days[5])}
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <ButtonLink variant="secondary" size="sm" href={`/app/planning?w=${addDaysISO(monday, -7)}`} aria-label="Settimana precedente"><ChevronLeft className="h-4 w-4" /></ButtonLink>
          <ButtonLink variant="secondary" size="sm" href="/app/planning">Questa settimana</ButtonLink>
          <ButtonLink variant="secondary" size="sm" href={`/app/planning?w=${addDaysISO(monday, 7)}`} aria-label="Settimana successiva"><ChevronRight className="h-4 w-4" /></ButtonLink>
          <Button variant="secondary" size="sm" disabled={pending} onClick={() => act(() => copyPreviousWeek(monday), "Copiare tutte le assegnazioni della settimana precedente su questa? Quelle già presenti non vengono duplicate.")}>
            <Copy className="h-4 w-4" /> Copia settimana precedente
          </Button>
          <Button variant="dark" size="sm" onClick={() => window.print()}><Printer className="h-4 w-4" /> Stampa</Button>
        </div>
      </div>

      {msg && <div className="no-print mb-4"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
      {conflictCount > 0 && (
        <div className="no-print mb-4">
          <Alert tone="amber">
            <AlertTriangle className="mr-1 inline h-4 w-4" /> {conflictCount} {conflictCount === 1 ? "risorsa è assegnata" : "risorse sono assegnate"} a due cantieri nello stesso giorno: sono evidenziate in rosso.
          </Alert>
        </div>
      )}

      {sites.length === 0 ? (
        <EmptyState icon={<HardHat className="h-8 w-8" />} title="Nessun cantiere attivo" text="Crea un cantiere per iniziare a pianificare chi va dove." action={<ButtonLink href="/app/cantieri/nuovo">Nuovo cantiere</ButtonLink>} />
      ) : (
        <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-ink-200/70 print:overflow-visible print:ring-0">
          <table className="w-full min-w-[900px] table-fixed border-collapse text-sm print:min-w-0 print:text-[11px]">
            <thead>
              <tr>
                <th className="w-48 border-b border-ink-200 bg-ink-50 px-3 py-2 text-left text-xs font-semibold uppercase text-ink-500">Cantiere</th>
                {days.map((d, i) => (
                  <th key={d} className={cx("border-b border-l border-ink-200 px-2 py-2 text-left", d === today ? "bg-brand-50" : "bg-ink-50")}>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-ink-700">{DOW[i]} {fmtDate(d).slice(0, 5)}</span>
                      <button
                        className="no-print rounded p-1 text-ink-400 hover:bg-ink-200 hover:text-ink-900 disabled:opacity-40"
                        title={i === 0 ? "Copia il sabato precedente" : "Copia il giorno precedente"}
                        disabled={pending}
                        onClick={() => act(() => copyPreviousDay(d))}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sites.map((s) => (
                <tr key={s.id} className="align-top">
                  <td className="border-b border-ink-100 px-3 py-2">
                    <Link href={`/app/cantieri/${s.id}`} className="font-semibold text-ink-900 hover:underline">{s.name}</Link>
                    {s.code && <p className="text-xs text-ink-500">{s.code}</p>}
                    {s.status !== "active" && <p className="text-[11px] text-ink-400">{s.status === "planned" ? "da iniziare" : s.status === "closed" ? "chiuso" : "sospeso"}</p>}
                  </td>
                  {days.map((d) => {
                    const list = cellAsg(s.id, d);
                    return (
                      <td key={d} className={cx("group border-b border-l border-ink-100 px-1.5 py-1.5", d === today && "bg-brand-50/40")}>
                        <div className="flex min-h-12 flex-col gap-1">
                          {list.map((a) => (
                            <Chips key={a.id} a={a} date={d} empName={empName} vehName={vehName} siteName={siteName} usage={usage} conflict={conflict} pending={pending}
                              onRemove={() => act(() => removeAssignment(a.id))} />
                          ))}
                          <button
                            className="no-print mt-auto flex h-7 items-center justify-center gap-1 rounded-md border border-dashed border-ink-200 text-xs text-ink-400 opacity-60 hover:border-brand-400 hover:text-brand-600 hover:opacity-100 group-hover:opacity-100"
                            onClick={() => setCell({ site: s, date: d })}
                          >
                            <Plus className="h-3.5 w-3.5" /> {list.length ? "Modifica" : "Assegna"}
                          </button>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr className="align-top bg-ink-50/70">
                <td className="px-3 py-2">
                  <p className="text-xs font-semibold uppercase text-ink-500">Non assegnati</p>
                  <p className="text-[11px] text-ink-400">Persone e mezzi attivi liberi</p>
                </td>
                {days.map((d) => {
                  const u = usage.get(d);
                  const freeE = employees.filter((e) => !u?.has(`e:${e.id}`));
                  const freeV = vehicles.filter((v) => !u?.has(`v:${v.id}`));
                  return (
                    <td key={d} className="border-l border-ink-100 px-1.5 py-2 text-[11px] leading-5 text-ink-600">
                      {freeE.map((e) => <div key={e.id} className="flex items-center gap-1"><User className="h-3 w-3 shrink-0 text-ink-400" /><span className="truncate">{e.name}</span></div>)}
                      {freeV.map((v) => <div key={v.id} className="flex items-center gap-1"><Truck className="h-3 w-3 shrink-0 text-ink-400" /><span className="truncate">{v.name}</span></div>)}
                      {!freeE.length && !freeV.length && <span className="text-ok">Tutti assegnati</span>}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 hidden text-[10px] text-ink-500 print:block">Stampato il {fmtDate(today)} · in caso di variazioni fa fede il capocantiere.</p>

      {cell && (
        <CellModal
          key={`${cell.site.id}${cell.date}`}
          site={cell.site}
          date={cell.date}
          current={cellAsg(cell.site.id, cell.date)}
          employees={employees}
          vehicles={vehicles}
          usage={usage.get(cell.date)}
          siteName={siteName}
          onClose={() => setCell(null)}
          onSaved={(m) => { setMsg(m); setCell(null); }}
        />
      )}
    </>
  );
}

function Chips({
  a, date, empName, vehName, siteName, usage, conflict, pending, onRemove,
}: {
  a: Asg; date: string; empName: Map<string, string>; vehName: Map<string, string>; siteName: Map<string, string>;
  usage: Map<string, Map<string, Set<string>>>; conflict: (d: string, k: string) => boolean; pending: boolean; onRemove: () => void;
}) {
  const items: { key: string; label: string; icon: "e" | "v" }[] = [];
  if (a.employee_id) items.push({ key: `e:${a.employee_id}`, label: empName.get(a.employee_id) ?? "Dipendente non attivo", icon: "e" });
  if (a.vehicle_id) items.push({ key: `v:${a.vehicle_id}`, label: vehName.get(a.vehicle_id) ?? "Mezzo non attivo", icon: "v" });
  return (
    <>
      {items.map((it) => {
        const bad = conflict(date, it.key);
        const others = bad ? [...(usage.get(date)?.get(it.key) ?? [])].filter((x) => x !== a.site_id).map((x) => siteName.get(x) ?? "altro cantiere") : [];
        return (
          <div
            key={it.key}
            title={bad ? `Assegnato anche a: ${others.join(", ")}` : a.notes ?? undefined}
            className={cx(
              "flex items-center gap-1 rounded-md px-1.5 py-1 text-xs",
              bad ? "bg-red-50 text-red-800 ring-1 ring-red-200" : it.icon === "e" ? "bg-sky-50 text-sky-900" : "bg-amber-50 text-amber-900",
              "print:bg-transparent print:px-0 print:py-0",
            )}
          >
            {it.icon === "e" ? <User className="h-3 w-3 shrink-0" /> : <Truck className="h-3 w-3 shrink-0" />}
            <span className="flex-1 truncate">{it.label}</span>
            {bad && <AlertTriangle className="h-3 w-3 shrink-0" />}
            <button className="no-print rounded p-0.5 opacity-50 hover:bg-black/10 hover:opacity-100" disabled={pending} onClick={onRemove} aria-label="Togli">
              <X className="h-3 w-3" />
            </button>
          </div>
        );
      })}
    </>
  );
}

function CellModal({
  site, date, current, employees, vehicles, usage, siteName, onClose, onSaved,
}: {
  site: Site; date: string; current: Asg[]; employees: Res[]; vehicles: Res[]; usage: Map<string, Set<string>> | undefined;
  siteName: Map<string, string>; onClose: () => void; onSaved: (m: { tone: "green" | "red"; text: string }) => void;
}) {
  const [emp, setEmp] = useState<Set<string>>(new Set(current.map((a) => a.employee_id).filter((x): x is string => !!x)));
  const [veh, setVeh] = useState<Set<string>>(new Set(current.map((a) => a.vehicle_id).filter((x): x is string => !!x)));
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const elsewhere = (key: string) => [...(usage?.get(key) ?? [])].filter((x) => x !== site.id).map((x) => siteName.get(x) ?? "altro cantiere");
  const flip = (set: Set<string>, setter: (s: Set<string>) => void, id: string) => {
    const n = new Set(set);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    setter(n);
  };
  const day = new Date(date + "T12:00:00").toLocaleDateString("it-IT", { weekday: "long", day: "2-digit", month: "long" });

  const renderList = ({ items, set, setter, prefix, icon }: { items: Res[]; set: Set<string>; setter: (s: Set<string>) => void; prefix: "e" | "v"; icon: React.ReactNode }) => (
    <div className="grid gap-1 sm:grid-cols-2">
      {items.map((r) => {
        const other = elsewhere(`${prefix}:${r.id}`);
        return (
          <label key={r.id} className={cx("flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-ink-50", set.has(r.id) && "bg-brand-50")}>
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-500" checked={set.has(r.id)} onChange={() => flip(set, setter, r.id)} />
            <span className="min-w-0">
              <span className="flex items-center gap-1 font-medium text-ink-900">{icon}{r.name}</span>
              {r.sub && <span className="block text-xs text-ink-500">{r.sub}</span>}
              {other.length > 0 && <span className="block text-xs text-amber-700">Già su: {other.join(", ")}</span>}
            </span>
          </label>
        );
      })}
    </div>
  );

  return (
    <Modal open wide title={site.name} subtitle={`Assegnazioni di ${day}`} onClose={onClose}>
      <div className="space-y-5">
        {err && <Alert tone="red">{err}</Alert>}
        <div>
          <p className="mb-2 text-xs font-semibold uppercase text-ink-500">Persone ({emp.size})</p>
          {employees.length ? renderList({ items: employees, set: emp, setter: setEmp, prefix: "e", icon: <User className="h-3.5 w-3.5 text-ink-400" /> }) : <p className="text-sm text-ink-500">Nessun dipendente attivo. <Link href="/app/personale" className="underline">Aggiungili in Personale</Link>.</p>}
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase text-ink-500">Mezzi ({veh.size})</p>
          {vehicles.length ? renderList({ items: vehicles, set: veh, setter: setVeh, prefix: "v", icon: <Truck className="h-3.5 w-3.5 text-ink-400" /> }) : <p className="text-sm text-ink-500">Nessun mezzo attivo. <Link href="/app/mezzi" className="underline">Aggiungili in Mezzi</Link>.</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-ink-100 pt-4">
          <Button variant="ghost" onClick={onClose}>Annulla</Button>
          <Button
            disabled={pending}
            onClick={() =>
              start(async () => {
                try {
                  const r = await setCellAssignments(site.id, date, [...emp], [...veh]);
                  if (r?.ok) onSaved({ tone: "green", text: r.message ?? "Salvato." });
                  else setErr(r?.error ?? "Operazione non riuscita.");
                } catch {
                  setErr("Connessione non riuscita. Riprova.");
                }
              })
            }
          >
            {pending ? "Salvataggio…" : "Salva assegnazioni"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
