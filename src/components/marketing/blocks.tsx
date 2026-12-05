import clsx from "clsx";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui";
import { TRIAL_DAYS } from "@/lib/plans";
import { DEMO } from "./site";

export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={clsx("mx-auto max-w-6xl px-4 sm:px-6", className)}>{children}</div>;
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={clsx("text-xs font-bold uppercase tracking-[0.18em] text-brand-600", className)}>{children}</p>;
}

export function SectionTitle({
  eyebrow, title, intro, id, dark, className,
}: { eyebrow?: string; title: ReactNode; intro?: ReactNode; id?: string; dark?: boolean; className?: string }) {
  return (
    <div className={clsx("max-w-3xl", className)}>
      {eyebrow && <Eyebrow className={dark ? "text-brand-300" : undefined}>{eyebrow}</Eyebrow>}
      <h2 id={id} className={clsx("mt-3 text-3xl font-extrabold tracking-tight text-balance sm:text-4xl", dark ? "text-white" : "text-ink-900")}>
        {title}
      </h2>
      {intro && <p className={clsx("mt-4 text-lg leading-relaxed text-pretty", dark ? "text-ink-300" : "text-ink-600")}>{intro}</p>}
    </div>
  );
}

/** Domande frequenti con details/summary: accessibile e senza JavaScript. */
export function Faq({ items }: { items: { q: string; a: ReactNode }[] }) {
  return (
    <div className="divide-y divide-ink-200 border-y border-ink-200">
      {items.map((it) => (
        <details key={it.q} className="group py-1">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 rounded-md py-4 text-left text-base font-semibold text-ink-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 sm:text-lg [&::-webkit-details-marker]:hidden">
            {it.q}
            <span
              aria-hidden="true"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink-100 text-lg leading-none text-ink-700 transition-transform group-open:rotate-45"
            >
              +
            </span>
          </summary>
          <div className="max-w-3xl pb-5 text-base leading-relaxed text-ink-600">{it.a}</div>
        </details>
      ))}
    </div>
  );
}

export function DemoBox({ className, dark }: { className?: string; dark?: boolean }) {
  return (
    <div
      className={clsx(
        "rounded-xl px-4 py-3 text-sm",
        dark ? "bg-white/5 text-ink-200 ring-1 ring-inset ring-white/10" : "bg-white text-ink-700 ring-1 ring-inset ring-ink-200",
        className,
      )}
    >
      <p className={clsx("font-semibold", dark ? "text-white" : "text-ink-900")}>Demo con dati di esempio, accesso libero</p>
      <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
        <dt className={dark ? "text-ink-400" : "text-ink-500"}>Utente</dt>
        <dd className="font-mono text-[13px] break-all">{DEMO.email}</dd>
        <dt className={dark ? "text-ink-400" : "text-ink-500"}>Password</dt>
        <dd className="font-mono text-[13px]">{DEMO.password}</dd>
      </dl>
    </div>
  );
}

export function CtaButtons({ dark, className }: { dark?: boolean; className?: string }) {
  return (
    <div className={clsx("flex flex-col gap-3 sm:flex-row", className)}>
      <ButtonLink href="/registrati" size="xl" className="shadow-lg shadow-brand-900/20">
        Prova gratis {TRIAL_DAYS} giorni
      </ButtonLink>
      <ButtonLink
        href={DEMO.href}
        size="xl"
        variant={dark ? "dark" : "secondary"}
        className={dark ? "ring-1 ring-inset ring-white/20" : undefined}
      >
        Guarda la demo
      </ButtonLink>
    </div>
  );
}

export function FinalCta({ title, text }: { title: string; text: string }) {
  return (
    <section aria-labelledby="cta-finale" className="bg-ink-900">
      <Container className="py-20 sm:py-24">
        <div className="grid items-center gap-10 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <h2 id="cta-finale" className="text-3xl font-extrabold tracking-tight text-balance text-white sm:text-4xl">
              {title}
            </h2>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-300">{text}</p>
            <CtaButtons dark className="mt-8" />
          </div>
          <DemoBox dark />
        </div>
      </Container>
    </section>
  );
}
