"use client";
import { useEffect } from "react";

/** Registra il service worker (solo in produzione: in sviluppo darebbe pagine vecchie in cache). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // non bloccante: l'app funziona anche senza
    });
  }, []);
  return null;
}
