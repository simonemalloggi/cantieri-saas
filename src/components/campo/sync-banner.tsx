"use client";
import { useState } from "react";
import clsx from "clsx";
import { CloudOff, CloudUpload, RefreshCw, TriangleExclamationPoint, Wifi } from "lucide-react";
import { removeItem, retryItem } from "@/lib/offline/outbox";
import { useCampo } from "./campo-context";

/** Stato della sincronizzazione: rete, invii in attesa, invii rifiutati. */
export function SyncBanner() {
  const { online, outbox, syncing, syncNow, needsLogin } = useCampo();
  const [open, setOpen] = useState(false);
  const queued = outbox.filter((i) => i.status === "queued");
  const errors = outbox.filter((i) => i.status === "error");

  const tone = errors.length ? "bad" : !online ? "off" : queued.length ? "wait" : "ok";
  const cls = {
    ok: "bg-emerald-100 text-emerald-950",
    wait: "bg-amber-100 text-amber-950",
    off: "bg-ink-800 text-white",
    bad: "bg-red-100 text-red-950",
  }[tone];

  return (
    <div className="px-4 pt-3">
      <div className={clsx("rounded-2xl px-4 py-3", cls)}>
        <div className="flex items-center gap-3">
          {online ? (queued.length ? <CloudUpload className="size-7 shrink-0" /> : <Wifi className="size-7 shrink-0" />) : <CloudOff className="size-7 shrink-0" />}
          <div className="min-w-0 flex-1 text-base font-bold leading-snug">
            {!online ? "Senza rete: salvo tutto sul telefono" : "Connesso"}
            {queued.length > 0 && (
              <span className="block font-semibold">
                {queued.length === 1 ? "1 invio in attesa" : `${queued.length} invii in attesa`}
              </span>
            )}
            {!queued.length && !errors.length && online && <span className="block font-semibold">Tutto inviato</span>}
          </div>
          {queued.length > 0 && online && (
            <button
              type="button"
              onClick={() => void syncNow()}
              disabled={syncing}
              className="flex min-h-14 shrink-0 items-center gap-2 rounded-xl bg-ink-900 px-4 text-base font-bold text-white active:bg-ink-700 disabled:opacity-60"
            >
              <RefreshCw className={clsx("size-5", syncing && "animate-spin")} />
              {syncing ? "Invio…" : "Invia ora"}
            </button>
          )}
        </div>
        {needsLogin && queued.length > 0 && (
          <p className="mt-2 text-base font-semibold">
            Accesso scaduto: <a href="/login?next=/campo" className="underline">rientra</a> per inviare.
          </p>
        )}
        {errors.length > 0 && (
          <div className="mt-2">
            <button type="button" onClick={() => setOpen((v) => !v)} className="flex min-h-12 items-center gap-2 text-base font-bold underline">
              <TriangleExclamationPoint className="size-5" />
              {errors.length === 1 ? "1 invio non accettato" : `${errors.length} invii non accettati`} · {open ? "chiudi" : "vedi"}
            </button>
            {open && (
              <ul className="mt-2 flex flex-col gap-2">
                {errors.map((e) => (
                  <li key={e.id} className="rounded-xl bg-white p-3 text-ink-950">
                    <p className="text-base font-bold">{e.label}</p>
                    <p className="text-base text-red-800">{e.error}</p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        className="min-h-14 rounded-xl bg-ink-900 text-base font-bold text-white"
                        onClick={async () => {
                          await retryItem(e.id);
                          void syncNow();
                        }}
                      >
                        Riprova
                      </button>
                      <button
                        type="button"
                        className="min-h-14 rounded-xl text-base font-bold text-red-800 ring-2 ring-inset ring-red-300"
                        onClick={() => {
                          if (confirm("Eliminare questo invio dal telefono? I dati andranno persi.")) void removeItem(e.id);
                        }}
                      >
                        Elimina
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
