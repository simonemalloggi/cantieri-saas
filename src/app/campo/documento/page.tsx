"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCampo, useTodaySites, type SubmitOutcome } from "@/components/campo/campo-context";
import { DoneScreen } from "@/components/campo/done-screen";
import { PhotoCapture, RefGate, SitePicker, type ShotPhoto } from "@/components/campo/pickers";
import { Chip, FieldLabel, Notice, OptionRow, ScreenHeader, Section, StickyBar, StickySpacer, BigButton, fieldInput } from "@/components/campo/ui";
import { newId } from "@/lib/offline/ids";
import type { ExpenseKind } from "@/lib/offline/types";

const KINDS: { kind: ExpenseKind; label: string; title: string }[] = [
  { kind: "ddt", label: "DDT", title: "Foto DDT" },
  { kind: "fuel", label: "Carburante", title: "Scontrino carburante" },
  { kind: "receipt", label: "Scontrino", title: "Scontrino / ricevuta" },
];

export default function DocumentoPage() {
  return (
    <RefGate>
      <Documento />
    </RefGate>
  );
}

/** "12,50" -> 12.5; vuoto -> null; non valido -> NaN */
function parseAmount(s: string): number | null {
  const t = s.trim().replace(/\s|€/g, "");
  if (!t) return null;
  const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
}

function Documento() {
  const params = useSearchParams();
  const router = useRouter();
  const tipoParam = params.get("tipo");
  const kind: ExpenseKind = tipoParam === "fuel" || tipoParam === "receipt" ? tipoParam : "ddt";
  const meta = KINDS.find((k) => k.kind === kind)!;

  const { ref, submit } = useCampo();
  const { mine, fromPlanning } = useTodaySites();
  const [photos, setPhotos] = useState<ShotPhoto[]>([]);
  const [siteId, setSiteId] = useState<string | null>(() => (fromPlanning || mine.length === 1 ? (mine[0]?.id ?? null) : null));
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [outcome, setOutcome] = useState<SubmitOutcome | null>(null);

  // Mezzi: prima quelli assegnati oggi al cantiere scelto
  const todayVehicles = new Set(ref!.assignments.filter((a) => a.work_date === ref!.today && a.site_id === siteId && a.vehicle_id).map((a) => a.vehicle_id));
  const vehicles = [...ref!.vehicles].sort((a, b) => Number(todayVehicles.has(b.id)) - Number(todayVehicles.has(a.id)));

  const amt = parseAmount(amount);
  const amountInvalid = Number.isNaN(amt);
  const canSend = photos.length > 0 && !!siteId && !amountInvalid && !sending;

  async function send() {
    if (!canSend || !siteId) return;
    setSending(true);
    const site = ref!.sites.find((s) => s.id === siteId);
    try {
      const res = await submit({
        type: "expense",
        label: `${meta.label} ${site?.name ?? ""}`.trim(),
        payload: {
          clientUuid: newId(),
          kind,
          siteId,
          vehicleId: kind === "fuel" ? vehicleId : null,
          amount: amt as number | null,
          description: note.trim() || null,
          docDate: ref!.today,
          photo: photos[0].blob,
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
        sentTitle={`${meta.label} inviato`}
        queuedTitle={`${meta.label} salvato`}
        summary={
          <>
            <p className="font-extrabold">{ref!.sites.find((s) => s.id === siteId)?.name}</p>
            {amt != null && !Number.isNaN(amt) && <p className="mt-1">Importo: {amt.toLocaleString("it-IT", { style: "currency", currency: "EUR" })}</p>}
            <p className="mt-1 text-base text-ink-600">L&apos;ufficio legge i dati dalla foto.</p>
          </>
        }
        again={{
          label: "Fotografa un altro documento",
          onClick: () => {
            setPhotos([]);
            setAmount("");
            setNote("");
            setOutcome(null);
          },
        }}
      />
    );
  }

  return (
    <div>
      <ScreenHeader title={meta.title} />
      <Section>
        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <Chip key={k.kind} selected={k.kind === kind} onClick={() => router.replace(`/campo/documento?tipo=${k.kind}`)}>
              {k.label}
            </Chip>
          ))}
        </div>
      </Section>
      <Section>
        <PhotoCapture photos={photos} onChange={setPhotos} label={`Fotografa ${kind === "ddt" ? "il DDT" : "lo scontrino"}`} />
        {!photos.length && <p className="mt-2 text-base text-ink-600">Inquadra tutto il foglio, ben dritto e con luce.</p>}
      </Section>

      <Section title="Cantiere">
        <SitePicker value={siteId} onChange={setSiteId} />
      </Section>

      {kind === "fuel" && (
        <Section title="Mezzo rifornito">
          {!vehicles.length && <Notice>Nessun mezzo in anagrafica.</Notice>}
          <div className="flex flex-col gap-2">
            {vehicles.map((v) => (
              <OptionRow key={v.id} selected={vehicleId === v.id} onClick={() => setVehicleId(vehicleId === v.id ? null : v.id)} title={v.name} subtitle={v.plate ?? undefined} />
            ))}
          </div>
        </Section>
      )}

      <Section>
        <FieldLabel htmlFor="amount">Importo in euro (facoltativo)</FieldLabel>
        <input
          id="amount"
          inputMode="decimal"
          autoComplete="off"
          className={fieldInput + " min-h-14 text-2xl font-bold"}
          placeholder="0,00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        {amountInvalid && <p className="mt-1 text-base font-semibold text-bad">Scrivi solo il numero, es. 45,50</p>}
      </Section>
      <Section>
        <FieldLabel htmlFor="nota">Nota (facoltativa)</FieldLabel>
        <input id="nota" className={fieldInput + " min-h-14"} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Es. ghiaia per sottofondo" />
      </Section>

      <StickySpacer />
      <StickyBar>
        {!siteId && photos.length > 0 && <p className="text-center text-base font-semibold text-ink-700">Scegli il cantiere</p>}
        <BigButton variant="success" className="min-h-16 text-xl" disabled={!canSend} onClick={() => void send()}>
          {sending ? "Invio…" : "Invia"}
        </BigButton>
      </StickyBar>
    </div>
  );
}
