"use client";
import { useEffect, useState } from "react";
import { Share, Smartphone, X } from "lucide-react";

/** Evento Chrome/Android non ancora nei tipi DOM standard. */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const KEY = "cc-install-banner-done";

// L'evento può arrivare prima che il banner sia montato: lo catturiamo subito.
let deferred: BeforeInstallPromptEvent | null = null;
const waiters = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    waiters.forEach((w) => w());
  });
}

function isStandalone() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** Banner "Aggiungi alla schermata Home": Android con pulsante, iOS con istruzioni. Mostrato una sola volta. */
export function InstallBanner() {
  const [mode, setMode] = useState<"none" | "android" | "ios">("none");

  useEffect(() => {
    let done = false;
    try {
      done = localStorage.getItem(KEY) === "1";
    } catch {
      /* storage non disponibile */
    }
    if (done || isStandalone()) return;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const update = () => setMode(deferred ? "android" : ios ? "ios" : "none");
    update();
    waiters.add(update);
    return () => {
      waiters.delete(update);
    };
  }, []);

  function close() {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* ignorato */
    }
    setMode("none");
  }

  if (mode === "none") return null;
  return (
    <div className="px-4 pt-3">
      <div className="relative rounded-2xl bg-ink-900 p-4 pr-14 text-white">
        <button type="button" onClick={close} aria-label="Chiudi" className="absolute top-1 right-1 flex size-12 items-center justify-center rounded-full active:bg-ink-700">
          <X className="size-6" />
        </button>
        <p className="flex items-center gap-2 text-lg font-bold">
          <Smartphone className="size-6 text-brand-400" /> Metti l&apos;app sul telefono
        </p>
        {mode === "android" ? (
          <>
            <p className="mt-1 text-base text-ink-200">La apri con un tocco, come le altre app, anche senza rete.</p>
            <button
              type="button"
              className="mt-3 min-h-14 w-full rounded-xl bg-brand-500 text-lg font-bold text-white active:bg-brand-600"
              onClick={async () => {
                const ev = deferred;
                if (!ev) return close();
                await ev.prompt();
                await ev.userChoice.catch(() => null);
                deferred = null;
                close();
              }}
            >
              Aggiungi alla schermata Home
            </button>
          </>
        ) : (
          <p className="mt-1 text-base text-ink-100">
            In Safari tocca <Share className="inline size-5 align-text-bottom" /> <b>Condividi</b>, poi <b>Aggiungi alla schermata Home</b>.
          </p>
        )}
      </div>
    </div>
  );
}
