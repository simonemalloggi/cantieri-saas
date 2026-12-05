"use client";

/** Ricarica la pagina (usato nella schermata "senza rete"). */
export function RetryButton() {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="min-h-16 w-full rounded-2xl bg-brand-500 px-5 text-xl font-bold text-white active:bg-brand-600"
    >
      Riprova
    </button>
  );
}
