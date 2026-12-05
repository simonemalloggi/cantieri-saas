/** Segnaposto di caricamento per le pagine dell'ufficio. */
export function PageSkeleton({ title }: { title?: string }) {
  return (
    <div aria-busy="true" aria-live="polite">
      <div className="mb-6">
        {title ? <h1 className="text-2xl font-bold tracking-tight text-ink-900">{title}</h1> : <div className="h-7 w-56 animate-pulse rounded bg-ink-200" />}
        <div className="mt-2 h-4 w-80 animate-pulse rounded bg-ink-100" />
      </div>
      <div className="space-y-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-12 animate-pulse rounded-lg bg-white ring-1 ring-ink-200/70" />
        ))}
      </div>
      <p className="sr-only">Caricamento in corso…</p>
    </div>
  );
}

/** Nasconde menu e barre in stampa (per planning e badge). */
export function PrintStyles({ landscape = false }: { landscape?: boolean }) {
  return (
    <style>{`@media print {
  aside, body .sticky { display: none !important; }
  main { padding-left: 0 !important; }
  main > div { max-width: none !important; padding: 0 !important; }
  @page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 10mm; }
}`}</style>
  );
}
