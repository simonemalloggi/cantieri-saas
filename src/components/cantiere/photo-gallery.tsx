"use client";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { ChevronLeft, ChevronRight, FileCheck2, X } from "lucide-react";
import { cx } from "@/components/ui";
import { setPhotoInReportAction } from "@/app/app/cantieri/actions";

export type GalleryPhoto = {
  id: string; url: string | null; caption: string | null; taken_at: string; day: string; dayLabel: string;
  phase: string | null; author: string | null; include_in_report: boolean;
};

export function PhotoGallery({ siteId, photos }: { siteId: string; photos: GalleryPhoto[] }) {
  const [items, setItems] = useState(photos);
  const [open, setOpen] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();

  const groups = useMemo(() => {
    const m = new Map<string, { label: string; list: { p: GalleryPhoto; i: number }[] }>();
    items.forEach((p, i) => {
      const g = m.get(p.day) ?? { label: p.dayLabel, list: [] };
      g.list.push({ p, i });
      m.set(p.day, g);
    });
    return [...m.values()];
  }, [items]);

  const toggle = (id: string) => {
    const cur = items.find((p) => p.id === id);
    if (!cur) return;
    const next = !cur.include_in_report;
    setItems((xs) => xs.map((p) => (p.id === id ? { ...p, include_in_report: next } : p)));
    setError(null);
    start(async () => {
      try {
        const r = await setPhotoInReportAction(siteId, id, next);
        if (!r?.ok) throw new Error(r?.error);
      } catch (e) {
        setItems((xs) => xs.map((p) => (p.id === id ? { ...p, include_in_report: !next } : p)));
        setError(e instanceof Error && e.message ? e.message : "Impossibile aggiornare la foto.");
      }
    });
  };

  const close = useCallback(() => setOpen(null), []);
  const step = useCallback((d: number) => setOpen((o) => (o == null ? o : (o + d + items.length) % items.length)), [items.length]);
  useEffect(() => {
    if (open == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, step]);

  const cur = open != null ? items[open] : null;

  return (
    <div className="space-y-6">
      {error && <p className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-800">{error}</p>}
      {groups.map((g) => (
        <section key={g.label}>
          <h3 className="mb-2 text-sm font-semibold text-ink-700">{g.label} <span className="font-normal text-ink-400">· {g.list.length}</span></h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {g.list.map(({ p, i }) => (
              <figure key={p.id} className="group overflow-hidden rounded-xl bg-white ring-1 ring-ink-200">
                <button type="button" onClick={() => setOpen(i)} className="relative block aspect-[4/3] w-full bg-ink-100" aria-label="Apri foto">
                  {p.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.url} alt={p.caption ?? "Foto del cantiere"} loading="lazy" className="h-full w-full object-cover transition-transform group-hover:scale-[1.03]" />
                  ) : <span className="flex h-full items-center justify-center text-xs text-ink-400">Anteprima non disponibile</span>}
                  {p.phase && <span className="absolute top-2 left-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white">{p.phase}</span>}
                </button>
                <figcaption className="flex items-start justify-between gap-2 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-ink-800">{p.caption ?? "Senza didascalia"}</p>
                    <p className="truncate text-[11px] text-ink-500">{new Date(p.taken_at).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}{p.author ? ` · ${p.author}` : ""}</p>
                  </div>
                  <ReportToggle on={p.include_in_report} onClick={() => toggle(p.id)} />
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}

      {cur && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/90" role="dialog" aria-modal="true" aria-label="Foto" onClick={close}>
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-white" onClick={(e) => e.stopPropagation()}>
            <div className="min-w-0 text-sm">
              <p className="truncate font-semibold">{cur.caption ?? "Foto del cantiere"}</p>
              <p className="truncate text-xs text-white/70">
                {new Date(cur.taken_at).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                {cur.phase ? ` · ${cur.phase}` : ""}{cur.author ? ` · ${cur.author}` : ""} · {open! + 1}/{items.length}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => toggle(cur.id)}
                className={cx("inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold", cur.include_in_report ? "bg-brand-500 text-white" : "bg-white/15 text-white hover:bg-white/25")}>
                <FileCheck2 size={14} /> {cur.include_in_report ? "Nel report" : "Escludi dal report"}
              </button>
              <button type="button" onClick={close} className="rounded-lg p-2 hover:bg-white/15" aria-label="Chiudi"><X size={20} /></button>
            </div>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-12 pb-6">
            {cur.url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cur.url} alt={cur.caption ?? "Foto del cantiere"} className="max-h-full max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
            )}
            {items.length > 1 && (
              <>
                <button type="button" onClick={(e) => { e.stopPropagation(); step(-1); }} className="absolute left-2 rounded-full bg-white/10 p-2 text-white hover:bg-white/25" aria-label="Precedente"><ChevronLeft size={24} /></button>
                <button type="button" onClick={(e) => { e.stopPropagation(); step(1); }} className="absolute right-2 rounded-full bg-white/10 p-2 text-white hover:bg-white/25" aria-label="Successiva"><ChevronRight size={24} /></button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ReportToggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} role="switch" aria-checked={on} title={on ? "Inclusa nel report/SAL: clicca per escludere" : "Esclusa dal report: clicca per includere"}
      className={cx("inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1",
        on ? "bg-brand-50 text-brand-800 ring-brand-200" : "bg-white text-ink-400 ring-ink-200")}>
      <FileCheck2 size={12} /> {on ? "Report" : "Esclusa"}
    </button>
  );
}
