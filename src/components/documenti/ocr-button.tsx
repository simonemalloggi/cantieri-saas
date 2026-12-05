"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ScanText } from "lucide-react";
import { Button } from "@/components/ui";

export type OcrResponse = {
  ok?: boolean;
  skipped?: boolean;
  saved?: boolean;
  applied?: string[];
  ocr?: Record<string, unknown>;
  error?: string;
};

/**
 * Pulsante "Rileggi documento": chiama /api/ocr e aggiorna la pagina.
 * Uso: <OcrButton expenseId={e.id} />  (opzionale onDone per ricevere i dati letti)
 */
export function OcrButton({
  expenseId, label = "Rileggi documento", size = "sm", variant = "secondary", onDone, refresh = true,
}: {
  expenseId: string;
  label?: string;
  size?: "sm" | "md" | "lg";
  variant?: "primary" | "secondary" | "ghost";
  onDone?: (r: OcrResponse) => void;
  refresh?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [, startTransition] = useTransition();

  async function run() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expense_id: expenseId }),
      });
      const data = (await res.json().catch(() => ({}))) as OcrResponse;
      if (!res.ok) {
        setMsg({ tone: "bad", text: data.error ?? "Lettura non riuscita" });
      } else if (data.skipped) {
        setMsg({ tone: "bad", text: "Lettura automatica non attiva" });
      } else {
        const n = data.applied?.length ?? 0;
        setMsg({ tone: "ok", text: n > 0 ? `Letto: compilati ${n} campi` : data.saved ? "Documento letto" : "Letto (non salvato)" });
      }
      onDone?.(data);
      if (refresh) startTransition(() => router.refresh());
    } catch {
      setMsg({ tone: "bad", text: "Connessione assente" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button type="button" size={size} variant={variant} onClick={run} disabled={busy}>
        <ScanText className="h-4 w-4" aria-hidden />
        {busy ? "Lettura in corso…" : label}
      </Button>
      {msg && <span className={msg.tone === "ok" ? "text-xs text-emerald-700" : "text-xs text-red-700"}>{msg.text}</span>}
    </span>
  );
}
