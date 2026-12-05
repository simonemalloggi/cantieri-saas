import type { ReactNode } from "react";
import { Container } from "./blocks";
import { LEGAL_LAST_UPDATE } from "./site";

/** Impaginazione comune dei documenti legali, con avviso di bozza in testa. */
export function LegalPage({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <Container className="py-12 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <div role="note" className="rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <p className="font-bold">Bozza da far verificare a un consulente legale prima della pubblicazione.</p>
          <p className="mt-1">I testi tra parentesi quadre sono dati ancora da inserire.</p>
        </div>
        <h1 className="mt-10 text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-ink-500">Ultimo aggiornamento: {LEGAL_LAST_UPDATE}</p>
        {intro && <div className="mt-6 text-lg leading-relaxed text-ink-700">{intro}</div>}
        <div
          className="mt-10 space-y-4 text-base leading-relaxed text-ink-700
            [&_h2]:mt-12 [&_h2]:scroll-mt-24 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-ink-900
            [&_h3]:mt-6 [&_h3]:font-semibold [&_h3]:text-ink-900
            [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-6
            [&_a]:font-semibold [&_a]:text-brand-700 [&_a]:underline [&_a]:underline-offset-2
            [&_table]:w-full [&_table]:text-sm [&_th]:border-b [&_th]:border-ink-200 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_th]:font-semibold [&_th]:text-ink-900
            [&_td]:border-b [&_td]:border-ink-100 [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top"
        >
          {children}
        </div>
      </div>
    </Container>
  );
}
