"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { CloudUpload, Pencil, Trash } from "lucide-react";
import { useCampo } from "@/components/campo/campo-context";
import { BigButton, Loading, Notice, ScreenHeader, Section, Stepper } from "@/components/campo/ui";
import { kvGet, kvSet } from "@/lib/offline/db";
import { fmtH, fromMinutes, shiftHours, toMinutes } from "@/lib/offline/time";
import { addDaysISO, fmtDate, todayISO } from "@/lib/format";

type Row = {
  id: string;
  work_date: string;
  start_time: string;
  end_time: string;
  break_minutes: number;
  hours: number | null;
  status: string;
  site_id: string;
  created_by: string | null;
  siteName: string;
};

const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "Da validare", cls: "bg-amber-100 text-amber-950" },
  approved: { label: "Validato", cls: "bg-emerald-100 text-emerald-900" },
  rejected: { label: "Respinto", cls: "bg-red-100 text-red-900" },
};

/** Storico ultimi 30 giorni delle proprie ore, con correzione/eliminazione se ancora da validare. */
export default function OrePage() {
  const { supabase, session, online, outbox, ref } = useCampo();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const cacheKey = `ore:${session.userId}`;

  const today = todayISO();
  const month = today.slice(0, 7);
  const from = [addDaysISO(today, -30), `${month}-01`].sort()[0];

  const load = useCallback(async () => {
    const cached = await kvGet<{ rows: Row[]; savedAt: string }>(cacheKey);
    if (cached) {
      setRows(cached.rows);
      setSavedAt(cached.savedAt);
    }
    if (!navigator.onLine) {
      if (!cached) setRows([]);
      return;
    }
    let q = supabase
      .from("timesheets")
      .select("id, work_date, start_time, end_time, break_minutes, hours, status, site_id, created_by, sites(name)")
      .gte("work_date", from)
      .order("work_date", { ascending: false })
      .order("start_time", { ascending: false });
    q = session.employeeId ? q.eq("employee_id", session.employeeId) : q.eq("created_by", session.userId);
    const { data, error: e } = await q;
    if (e) {
      setError("Non riesco a scaricare le ore. Riprova più tardi.");
      if (!cached) setRows([]);
      return;
    }
    const list: Row[] = (data ?? []).map((t) => {
      const s = t.sites as { name: string } | { name: string }[] | null;
      return {
        id: t.id,
        work_date: t.work_date,
        start_time: t.start_time.slice(0, 5),
        end_time: t.end_time.slice(0, 5),
        break_minutes: t.break_minutes,
        hours: t.hours == null ? null : Number(t.hours),
        status: t.status,
        site_id: t.site_id,
        created_by: t.created_by,
        siteName: (Array.isArray(s) ? s[0]?.name : s?.name) ?? "Cantiere",
      };
    });
    const at = new Date().toISOString();
    setRows(list);
    setSavedAt(at);
    setError(null);
    void kvSet(cacheKey, { rows: list, savedAt: at });
  }, [supabase, session.employeeId, session.userId, from, cacheKey]);

  useEffect(() => {
    // caricamento iniziale (cache + rete)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // Turni ancora sul telefono
  const pendingShifts = useMemo(
    () =>
      outbox.flatMap((i) =>
        i.type === "shift" && (!session.employeeId || i.payload.timesheets.some((t) => t.employeeId === session.employeeId))
          ? [{ id: i.id, p: i.payload, error: i.status === "error" ? i.error : null }]
          : [],
      ),
    [outbox, session.employeeId],
  );

  const monthTotal = useMemo(
    () => (rows ?? []).filter((r) => r.work_date.startsWith(month) && r.status !== "rejected").reduce((a, r) => a + (r.hours ?? 0), 0),
    [rows, month],
  );

  if (!rows) return <Loading />;
  const monthName = new Date(today + "T12:00:00").toLocaleDateString("it-IT", { month: "long" });

  return (
    <div className="pb-10">
      <ScreenHeader title="Le mie ore" subtitle="Ultimi 30 giorni" />
      <Section>
        <div className="rounded-2xl bg-ink-900 p-5 text-white">
          <p className="text-base capitalize text-ink-200">Totale {monthName}</p>
          <p className="tabular text-4xl font-black text-brand-400">{fmtH(Math.round(monthTotal * 100) / 100)}</p>
          <p className="mt-1 text-base text-ink-300">Esclusi i turni respinti</p>
        </div>
        {!online && savedAt && <p className="mt-2 text-base text-ink-600">Senza rete: dati del {fmtDate(savedAt)}.</p>}
        {error && <Notice tone="bad" className="mt-2">{error}</Notice>}
      </Section>

      {pendingShifts.length > 0 && (
        <Section title="Sul telefono, da inviare">
          <div className="flex flex-col gap-2">
            {pendingShifts.map(({ id, p, error: err }) => (
              <div key={id} className="flex items-center gap-3 rounded-2xl bg-amber-50 p-4 ring-2 ring-amber-300">
                <CloudUpload className="size-7 shrink-0 text-amber-800" />
                <div className="min-w-0 flex-1">
                  <p className="text-lg font-bold">{fmtDate(p.workDate)} · {ref?.sites.find((s) => s.id === p.siteId)?.name ?? "Cantiere"}</p>
                  <p className="tabular text-base">
                    {p.startTime} – {p.endTime} · {fmtH(shiftHours(p.startTime, p.endTime, p.breakMinutes))}
                  </p>
                  {err && <p className="text-base font-semibold text-red-800">{err}</p>}
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title="Registrate">
        {!rows.length && <p className="rounded-2xl bg-white p-4 text-base text-ink-700 ring-2 ring-ink-200">Nessun turno negli ultimi 30 giorni.</p>}
        <div className="flex flex-col gap-2">
          {rows.map((r) => {
            const st = STATUS[r.status] ?? STATUS.pending;
            const mine = r.created_by === session.userId;
            const editable = r.status === "pending" && mine;
            return (
              <div key={r.id} className="rounded-2xl bg-white p-4 ring-2 ring-ink-200">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-lg font-bold">{fmtDate(r.work_date)}</p>
                    <p className="truncate text-base text-ink-700">{r.siteName}</p>
                    <p className="tabular text-base text-ink-700">
                      {r.start_time} – {r.end_time} · pausa {r.break_minutes}′
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="tabular text-2xl font-black">{fmtH(r.hours)}</p>
                    <span className={clsx("mt-1 inline-block rounded-full px-3 py-1 text-sm font-bold", st.cls)}>{st.label}</span>
                  </div>
                </div>
                {r.status === "pending" && !mine && <p className="mt-2 text-base text-ink-600">Inserito dal capocantiere: per correzioni chiedi a lui.</p>}
                {editable && editing !== r.id && (
                  <button
                    type="button"
                    onClick={() => setEditing(r.id)}
                    className="mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-xl text-base font-bold ring-2 ring-inset ring-ink-300 active:bg-ink-100"
                  >
                    <Pencil className="size-5" /> Correggi
                  </button>
                )}
                {editable && editing === r.id && (
                  <EditShift
                    row={r}
                    onDone={() => {
                      setEditing(null);
                      void load();
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </Section>
    </div>
  );
}

function EditShift({ row, onDone }: { row: Row; onDone: () => void }) {
  const { supabase, online } = useCampo();
  const [start, setStart] = useState(toMinutes(row.start_time));
  const [end, setEnd] = useState(toMinutes(row.end_time));
  const [brk, setBrk] = useState(row.break_minutes);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const s = fromMinutes(start);
  const e = fromMinutes(end);
  const h = shiftHours(s, e, brk);

  async function save() {
    setBusy(true);
    setErr(null);
    const { data, error } = await supabase.from("timesheets").update({ start_time: s, end_time: e, break_minutes: brk }).eq("id", row.id).select("id");
    setBusy(false);
    if (error || !data?.length) return setErr(error?.code === "P0001" ? error.message : "Correzione non riuscita. Riprova con la rete.");
    onDone();
  }
  async function remove() {
    if (!confirm("Eliminare questo turno?")) return;
    setBusy(true);
    setErr(null);
    const { data, error } = await supabase.from("timesheets").delete().eq("id", row.id).select("id");
    setBusy(false);
    if (error || !data?.length) return setErr(error?.code === "P0001" ? error.message : "Eliminazione non riuscita. Riprova con la rete.");
    onDone();
  }

  return (
    <div className="mt-3 flex flex-col gap-4 border-t-2 border-ink-100 pt-4">
      <Stepper label="Inizio" small value={s} onDec={() => setStart((v) => Math.max(0, v - 30))} onInc={() => setStart((v) => Math.min(end - 30, v + 30))} />
      <Stepper label="Fine" small value={e} onDec={() => setEnd((v) => Math.max(start + 30, v - 30))} onInc={() => setEnd((v) => Math.min(23 * 60 + 30, v + 30))} />
      <Stepper label="Pausa" small value={`${brk}′`} onDec={() => setBrk((v) => Math.max(0, v - 15))} onInc={() => setBrk((v) => Math.min(240, v + 15))} />
      <p className="tabular text-center text-xl font-extrabold">= {fmtH(h)}</p>
      {!online && <Notice tone="warn">Per correggere serve la rete.</Notice>}
      {err && <Notice tone="bad">{err}</Notice>}
      <div className="grid grid-cols-[auto_1fr] gap-2">
        <BigButton variant="outline" className="px-4 text-red-800" disabled={busy || !online} onClick={() => void remove()} aria-label="Elimina turno">
          <Trash className="size-6" />
        </BigButton>
        <BigButton disabled={busy || !online || h <= 0} onClick={() => void save()}>
          {busy ? "Salvo…" : "Salva correzione"}
        </BigButton>
      </div>
    </div>
  );
}
