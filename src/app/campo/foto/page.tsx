"use client";
import { useState } from "react";
import { useCampo, useTodaySites, type SubmitOutcome } from "@/components/campo/campo-context";
import { DoneScreen } from "@/components/campo/done-screen";
import { PhasePicker, PhotoCapture, RefGate, SitePicker, type ShotPhoto } from "@/components/campo/pickers";
import { BigButton, FieldLabel, ScreenHeader, Section, StickyBar, StickySpacer, fieldInput } from "@/components/campo/ui";
import { newId } from "@/lib/offline/ids";

export default function FotoPage() {
  return (
    <RefGate>
      <Foto />
    </RefGate>
  );
}

/** Foto di avanzamento: più scatti, cantiere, fase, didascalia. */
function Foto() {
  const { ref, submit } = useCampo();
  const { mine, fromPlanning } = useTodaySites();
  const [photos, setPhotos] = useState<ShotPhoto[]>([]);
  const [siteId, setSiteId] = useState<string | null>(() => (fromPlanning || mine.length === 1 ? (mine[0]?.id ?? null) : null));
  const [phaseId, setPhaseId] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [sending, setSending] = useState(false);
  const [outcome, setOutcome] = useState<SubmitOutcome | null>(null);
  const [sentCount, setSentCount] = useState(0);

  const canSend = photos.length > 0 && !!siteId && !sending;

  async function send() {
    if (!canSend || !siteId) return;
    setSending(true);
    const site = ref!.sites.find((s) => s.id === siteId);
    try {
      const res = await submit({
        type: "photos",
        label: `${photos.length} foto ${site?.name ?? ""}`.trim(),
        payload: {
          siteId,
          phaseId,
          caption: caption.trim() || null,
          items: photos.map((p) => ({ clientUuid: newId(), blob: p.blob, takenAt: p.takenAt })),
        },
      });
      setSentCount(photos.length);
      setOutcome(res);
    } catch {
      setOutcome({ state: "error", message: "Non riesco a salvare sul telefono. Riprova." });
    } finally {
      setSending(false);
    }
  }

  if (outcome) {
    return (
      <DoneScreen
        outcome={outcome}
        sentTitle={sentCount === 1 ? "Foto inviata" : `${sentCount} foto inviate`}
        queuedTitle={sentCount === 1 ? "Foto salvata" : `${sentCount} foto salvate`}
        summary={<p className="font-extrabold">{ref!.sites.find((s) => s.id === siteId)?.name}</p>}
        again={{
          label: "Altre foto",
          onClick: () => {
            photos.forEach((p) => URL.revokeObjectURL(p.url));
            setPhotos([]);
            setCaption("");
            setOutcome(null);
          },
        }}
      />
    );
  }

  return (
    <div>
      <ScreenHeader title="Foto avanzamento" />
      <Section>
        <PhotoCapture photos={photos} onChange={setPhotos} multiple />
      </Section>
      <Section title="Cantiere">
        <SitePicker
          value={siteId}
          onChange={(id) => {
            setSiteId(id);
            setPhaseId(null);
          }}
        />
      </Section>
      {siteId && ref!.phases.some((p) => p.site_id === siteId) && (
        <Section title="Fase (facoltativa)">
          <PhasePicker siteId={siteId} value={phaseId} onChange={setPhaseId} />
        </Section>
      )}
      <Section>
        <FieldLabel htmlFor="cap">Didascalia (facoltativa)</FieldLabel>
        <input id="cap" className={fieldInput + " min-h-14"} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Es. getto platea lato nord" />
      </Section>
      <StickySpacer />
      <StickyBar>
        <BigButton variant="success" className="min-h-16 text-xl" disabled={!canSend} onClick={() => void send()}>
          {sending ? "Invio…" : photos.length > 1 ? `Invia ${photos.length} foto` : "Invia"}
        </BigButton>
      </StickyBar>
    </div>
  );
}
