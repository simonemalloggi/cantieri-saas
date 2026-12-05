"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Camera, CloudOff, Images, X } from "lucide-react";
import { compressImage } from "@/lib/offline/image";
import { newId } from "@/lib/offline/ids";
import type { RefSite } from "@/lib/offline/types";
import { useCampo, useTodaySites } from "./campo-context";
import { BigButton, Chip, Loading, Notice, OptionRow } from "./ui";

/** Mostra caricamento / dati mancanti finché la cache locale non è pronta. */
export function RefGate({ children }: { children: ReactNode }) {
  const { refState, ref } = useCampo();
  if (refState === "loading" && !ref) return <Loading />;
  if (!ref)
    return (
      <div className="px-4 py-10">
        <Notice tone="warn">
          <span className="flex items-start gap-3">
            <CloudOff className="mt-0.5 size-6 shrink-0" />
            <span>Non ci sono ancora dati salvati sul telefono. Apri l&apos;app una volta con la rete attiva, poi funzionerà anche senza campo.</span>
          </span>
        </Notice>
      </div>
    );
  return <>{children}</>;
}

/** Scelta del cantiere: prima quelli di oggi, poi "altri cantieri" a richiesta. */
export function SitePicker({ value, onChange }: { value: string | null; onChange: (id: string) => void }) {
  const { mine, others } = useTodaySites();
  const { ref } = useCampo();
  const [showAll, setShowAll] = useState(false);
  const all = ref?.sites ?? [];
  // se il valore scelto non è tra i primi mostrati, apri l'elenco completo
  const selectedHidden = value != null && !mine.some((s) => s.id === value);
  const list: RefSite[] = showAll || selectedHidden ? [...mine, ...others, ...all.filter((s) => !mine.includes(s) && !others.includes(s))] : mine;

  if (!all.length) return <Notice tone="warn">Nessun cantiere disponibile. Chiedi all&apos;ufficio.</Notice>;
  return (
    <div className="flex flex-col gap-2">
      {list.map((s) => (
        <OptionRow key={s.id} selected={value === s.id} onClick={() => onChange(s.id)} title={s.name} subtitle={s.address ?? undefined} />
      ))}
      {!showAll && !selectedHidden && all.length > mine.length && (
        <BigButton variant="outline" onClick={() => setShowAll(true)}>
          Altri cantieri ({all.length - mine.length})
        </BigButton>
      )}
    </div>
  );
}

/** Chip delle fasi del cantiere (facoltative). */
export function PhasePicker({ siteId, value, onChange }: { siteId: string | null; value: string | null; onChange: (id: string | null) => void }) {
  const { ref } = useCampo();
  const phases = (ref?.phases ?? []).filter((p) => p.site_id === siteId);
  if (!siteId || !phases.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {phases.map((p) => (
        <Chip key={p.id} selected={value === p.id} onClick={() => onChange(value === p.id ? null : p.id)}>
          {p.name}
        </Chip>
      ))}
    </div>
  );
}

export type ShotPhoto = { id: string; blob: Blob; url: string; takenAt: string };

/**
 * Scatto foto con la fotocamera posteriore (o dalla galleria) e compressione immediata.
 * `multiple`: più foto; altrimenti una sola (che si può rifare).
 */
export function PhotoCapture({
  photos, onChange, multiple = false, label = "Scatta foto", autoOpen = false,
}: { photos: ShotPhoto[]; onChange: (p: ShotPhoto[]) => void; multiple?: boolean; label?: string; autoOpen?: boolean }) {
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const opened = useRef(false);
  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  // Apre subito la fotocamera (alcuni browser lo bloccano senza un tocco: resta il pulsante)
  useEffect(() => {
    if (autoOpen && !opened.current) {
      opened.current = true;
      try {
        camRef.current?.click();
      } catch {
        /* ignorato */
      }
    }
  }, [autoOpen]);

  // Libera le anteprime all'uscita
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setErr(null);
    try {
      const added: ShotPhoto[] = [];
      for (const f of Array.from(files)) {
        const blob = await compressImage(f);
        added.push({ id: newId(), blob, url: URL.createObjectURL(blob), takenAt: new Date().toISOString() });
      }
      if (multiple) onChange([...photos, ...added]);
      else {
        photos.forEach((p) => URL.revokeObjectURL(p.url));
        onChange(added.slice(0, 1));
      }
    } catch {
      setErr("Non riesco a leggere la foto. Riprova.");
    } finally {
      setBusy(false);
      if (camRef.current) camRef.current.value = "";
      if (galRef.current) galRef.current.value = "";
    }
  }

  function remove(id: string) {
    const p = photos.find((x) => x.id === id);
    if (p) URL.revokeObjectURL(p.url);
    onChange(photos.filter((x) => x.id !== id));
  }

  const hasOne = photos.length > 0;
  return (
    <div className="flex flex-col gap-3">
      <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void onFiles(e.target.files)} />
      <input ref={galRef} type="file" accept="image/*" multiple={multiple} className="hidden" onChange={(e) => void onFiles(e.target.files)} />

      {hasOne && (
        <div className={multiple ? "grid grid-cols-3 gap-2" : ""}>
          {photos.map((p) => (
            <div key={p.id} className="relative overflow-hidden rounded-2xl bg-ink-200">
              {/* eslint-disable-next-line @next/next/no-img-element -- anteprima locale (blob:) */}
              <img src={p.url} alt="Foto scattata" className={multiple ? "aspect-square w-full object-cover" : "max-h-80 w-full object-contain"} />
              <button
                type="button"
                onClick={() => remove(p.id)}
                aria-label="Elimina foto"
                className="absolute top-1 right-1 flex size-12 items-center justify-center rounded-full bg-ink-950/80 text-white"
              >
                <X className="size-6" strokeWidth={3} />
              </button>
            </div>
          ))}
        </div>
      )}

      {busy && <Notice>Preparo la foto…</Notice>}
      {err && <Notice tone="bad">{err}</Notice>}

      <div className="grid grid-cols-[1fr_auto] gap-2">
        <BigButton variant={hasOne ? "outline" : "dark"} className="min-h-20 text-xl" disabled={busy} onClick={() => camRef.current?.click()}>
          <Camera className="size-7" />
          {hasOne ? (multiple ? "Scatta un'altra" : "Rifai foto") : label}
        </BigButton>
        <button
          type="button"
          disabled={busy}
          onClick={() => galRef.current?.click()}
          aria-label="Scegli dalla galleria"
          className="flex min-h-20 w-20 items-center justify-center rounded-2xl bg-white text-ink-900 ring-2 ring-inset ring-ink-300 active:bg-ink-100"
        >
          <Images className="size-8" />
        </button>
      </div>
    </div>
  );
}
