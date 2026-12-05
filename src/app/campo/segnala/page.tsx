"use client";
import { useState } from "react";
import { useCampo, useTodaySites, type SubmitOutcome } from "@/components/campo/campo-context";
import { DoneScreen } from "@/components/campo/done-screen";
import { PhotoCapture, RefGate, SitePicker, type ShotPhoto } from "@/components/campo/pickers";
import { BigButton, Chip, FieldLabel, ScreenHeader, Section, StickyBar, StickySpacer, Toggle, fieldInput } from "@/components/campo/ui";
import { newId } from "@/lib/offline/ids";
import type { EventKind } from "@/lib/offline/types";

const KINDS: { kind: EventKind; label: string }[] = [
  { kind: "issue", label: "Problema" },
  { kind: "delivery", label: "Consegna" },
  { kind: "weather", label: "Meteo" },
  { kind: "inspection", label: "Sopralluogo" },
  { kind: "note", label: "Nota" },
];

export default function SegnalaPage() {
  return (
    <RefGate>
      <Segnala />
    </RefGate>
  );
}

/** Segnalazione nel giornale di cantiere, con foto e lavoro extra facoltativi. */
function Segnala() {
  const { ref, submit } = useCampo();
  const { mine, fromPlanning } = useTodaySites();
  const [kind, setKind] = useState<EventKind>("issue");
  const [siteId, setSiteId] = useState<string | null>(() => (fromPlanning || mine.length === 1 ? (mine[0]?.id ?? null) : null));
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [photos, setPhotos] = useState<ShotPhoto[]>([]);
  const [extra, setExtra] = useState(false);
  const [sending, setSending] = useState(false);
  const [outcome, setOutcome] = useState<SubmitOutcome | null>(null);

  const canSend = !!siteId && title.trim().length >= 3 && !sending;

  async function send() {
    if (!canSend || !siteId) return;
    setSending(true);
    try {
      const res = await submit({
        type: "event",
        label: `${KINDS.find((k) => k.kind === kind)?.label}: ${title.trim()}`,
        payload: {
          clientUuid: newId(),
          siteId,
          kind,
          title: title.trim(),
          body: body.trim() || null,
          eventDate: ref!.today,
          photo: photos[0] ? { clientUuid: newId(), blob: photos[0].blob } : null,
          variation: extra ? { clientUuid: newId() } : null,
        },
      });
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
        sentTitle="Segnalazione inviata"
        queuedTitle="Segnalazione salvata"
        summary={
          <>
            <p className="font-extrabold">{title.trim()}</p>
            <p className="mt-1">{ref!.sites.find((s) => s.id === siteId)?.name}</p>
            {extra && <p className="mt-1 font-semibold text-brand-800">Lavoro extra segnalato all&apos;ufficio</p>}
          </>
        }
      />
    );
  }

  return (
    <div>
      <ScreenHeader title="Segnala" />
      <Section title="Cosa succede?">
        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <Chip key={k.kind} selected={kind === k.kind} onClick={() => setKind(k.kind)}>
              {k.label}
            </Chip>
          ))}
        </div>
      </Section>
      <Section>
        <FieldLabel htmlFor="titolo">In breve</FieldLabel>
        <input
          id="titolo"
          className={fieldInput + " min-h-14"}
          value={title}
          maxLength={120}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={kind === "issue" ? "Es. tubo del gas non segnalato" : kind === "delivery" ? "Es. arrivato calcestruzzo" : "Scrivi in poche parole"}
        />
      </Section>
      <Section>
        <FieldLabel htmlFor="testo">Dettagli (facoltativi)</FieldLabel>
        <textarea id="testo" rows={4} className={fieldInput} value={body} onChange={(e) => setBody(e.target.value)} />
      </Section>
      <Section title="Foto (facoltativa)">
        <PhotoCapture photos={photos} onChange={setPhotos} />
      </Section>
      <Section title="Cantiere">
        <SitePicker value={siteId} onChange={setSiteId} />
      </Section>
      <Section>
        <Toggle checked={extra} onChange={setExtra} label="È un lavoro extra richiesto dal committente" hint="L'ufficio lo valuta come variante" />
      </Section>
      <StickySpacer />
      <StickyBar>
        <BigButton variant="success" className="min-h-16 text-xl" disabled={!canSend} onClick={() => void send()}>
          {sending ? "Invio…" : "Invia segnalazione"}
        </BigButton>
      </StickyBar>
    </div>
  );
}
