"use client";

/** Messaggi dalla pagina al service worker (vedi public/sw.js). */
async function post(msg: unknown) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    (navigator.serviceWorker.controller ?? reg?.active)?.postMessage(msg);
  } catch {
    // nessun service worker (sviluppo o browser non compatibile)
  }
}

/** Chiede al service worker di mettere in cache queste pagine (e i loro file) per l'uso senza rete. */
export function warmPages(urls: string[]) {
  return post({ type: "warm", urls });
}

/** Svuota la cache delle pagine (all'uscita: le pagine contengono dati dell'utente). */
export function clearPageCache() {
  return post({ type: "clear-pages" });
}
