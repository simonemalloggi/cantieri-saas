"use client";
import clsx from "clsx";
import Link from "next/link";
import { ChevronLeft, Minus, Plus } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

/**
 * Primitive dell'app di campo: target ≥ 56 px, testo grande, alto contrasto (uso al sole, con i guanti).
 */

type Tone = "primary" | "dark" | "outline" | "success" | "danger";
const tone: Record<Tone, string> = {
  primary: "bg-brand-500 text-white active:bg-brand-600",
  dark: "bg-ink-900 text-white active:bg-ink-800",
  outline: "bg-white text-ink-900 ring-2 ring-inset ring-ink-300 active:bg-ink-100",
  success: "bg-ok text-white active:opacity-90",
  danger: "bg-bad text-white active:opacity-90",
};
const big =
  "inline-flex min-h-14 w-full select-none items-center justify-center gap-2 rounded-2xl px-5 text-lg font-bold transition-colors disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-500";

export function BigButton({ variant = "primary", className, ...p }: ComponentProps<"button"> & { variant?: Tone }) {
  return <button type="button" className={clsx(big, tone[variant], className)} {...p} />;
}

export function BigLink({ variant = "primary", className, ...p }: ComponentProps<typeof Link> & { variant?: Tone }) {
  return <Link className={clsx(big, tone[variant], className)} {...p} />;
}

/** Intestazione di schermata con pulsante indietro grande. */
export function ScreenHeader({ title, back = "/campo", subtitle, right }: { title: ReactNode; back?: string | null; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-2 px-3 pt-3 pb-2">
      {back && (
        <Link href={back} aria-label="Indietro" className="-ml-1 flex size-14 shrink-0 items-center justify-center rounded-2xl text-ink-900 active:bg-ink-200">
          <ChevronLeft className="size-8" strokeWidth={2.5} />
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-2xl font-extrabold leading-tight text-ink-950">{title}</h1>
        {subtitle && <p className="truncate text-base text-ink-600">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

/** Barra azione principale in basso, fissa, rispetta la safe-area. Lascia spazio sotto con <StickySpacer/>. */
export function StickyBar({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-200 bg-white/95 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] backdrop-blur">
      <div className="mx-auto flex max-w-xl flex-col gap-2">{children}</div>
    </div>
  );
}
export function StickySpacer({ tall = false }: { tall?: boolean }) {
  return <div className={tall ? "h-44" : "h-28"} aria-hidden />;
}

export function Section({ title, children, className, action }: { title?: ReactNode; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={clsx("px-4 py-3", className)}>
      {(title || action) && (
        <div className="mb-2 flex items-center justify-between gap-2">
          {title && <h2 className="text-lg font-bold text-ink-900">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Contatore con pulsanti − e + grandi. */
export function Stepper({
  label, value, onDec, onInc, decDisabled, incDisabled, small,
}: {
  label?: ReactNode; value: ReactNode; onDec: () => void; onInc: () => void; decDisabled?: boolean; incDisabled?: boolean; small?: boolean;
}) {
  const btn = "flex size-14 shrink-0 items-center justify-center rounded-2xl bg-ink-900 text-white active:bg-ink-700 disabled:opacity-30";
  return (
    <div className="flex items-center gap-3">
      {label && <div className="min-w-0 flex-1 text-base font-semibold text-ink-700">{label}</div>}
      <button type="button" className={btn} onClick={onDec} disabled={decDisabled} aria-label="Diminuisci">
        <Minus className="size-7" strokeWidth={3} />
      </button>
      <div className={clsx("tabular text-center font-extrabold text-ink-950", small ? "min-w-16 text-xl" : "min-w-24 text-3xl")}>{value}</div>
      <button type="button" className={btn} onClick={onInc} disabled={incDisabled} aria-label="Aumenta">
        <Plus className="size-7" strokeWidth={3} />
      </button>
    </div>
  );
}

export function Chip({ selected, className, ...p }: ComponentProps<"button"> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={clsx(
        "inline-flex min-h-14 items-center gap-2 rounded-full px-5 text-base font-semibold transition-colors",
        selected ? "bg-ink-900 text-white" : "bg-white text-ink-900 ring-2 ring-inset ring-ink-300 active:bg-ink-100",
        className,
      )}
      {...p}
    />
  );
}

/** Riga selezionabile grande (radio o checkbox visivo). */
export function OptionRow({
  selected, onClick, title, subtitle, right, multi,
}: { selected: boolean; onClick: () => void; title: ReactNode; subtitle?: ReactNode; right?: ReactNode; multi?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={clsx(
        "flex min-h-16 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left transition-colors",
        selected ? "bg-brand-50 ring-3 ring-inset ring-brand-500" : "bg-white ring-2 ring-inset ring-ink-200 active:bg-ink-100",
      )}
    >
      <span
        className={clsx(
          "flex size-7 shrink-0 items-center justify-center border-2",
          multi ? "rounded-md" : "rounded-full",
          selected ? "border-brand-500 bg-brand-500" : "border-ink-400 bg-white",
        )}
      >
        {selected && <span className={clsx("bg-white", multi ? "h-3 w-3 rounded-sm" : "size-2.5 rounded-full")} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-lg font-bold text-ink-950">{title}</span>
        {subtitle && <span className="block truncate text-base text-ink-600">{subtitle}</span>}
      </span>
      {right}
    </button>
  );
}

export function Notice({ tone: t = "neutral", children, className }: { tone?: "neutral" | "warn" | "bad" | "ok"; children: ReactNode; className?: string }) {
  const c = {
    neutral: "bg-ink-100 text-ink-900",
    warn: "bg-amber-100 text-amber-950 ring-2 ring-amber-300",
    bad: "bg-red-100 text-red-950 ring-2 ring-red-300",
    ok: "bg-emerald-100 text-emerald-950 ring-2 ring-emerald-300",
  }[t];
  return <div className={clsx("rounded-2xl px-4 py-3 text-base font-medium", c, className)}>{children}</div>;
}

export const fieldInput =
  "block w-full rounded-2xl border-0 bg-white px-4 py-3 text-lg text-ink-950 ring-2 ring-inset ring-ink-300 placeholder:text-ink-400 focus:ring-3 focus:ring-inset focus:ring-brand-500";

export function FieldLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-base font-bold text-ink-800">
      {children}
    </label>
  );
}

/** Interruttore grande sì/no. */
export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-16 w-full items-center gap-4 rounded-2xl bg-white px-4 py-3 text-left ring-2 ring-inset ring-ink-200 active:bg-ink-100"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold text-ink-950">{label}</span>
        {hint && <span className="block text-base text-ink-600">{hint}</span>}
      </span>
      <span className={clsx("relative h-9 w-16 shrink-0 rounded-full transition-colors", checked ? "bg-ok" : "bg-ink-300")}>
        <span className={clsx("absolute top-1 size-7 rounded-full bg-white shadow transition-all", checked ? "left-8" : "left-1")} />
      </span>
    </button>
  );
}

/** Schermata di caricamento/assenza dati. */
export function Loading({ text = "Caricamento…" }: { text?: string }) {
  return (
    <div className="flex min-h-[50dvh] items-center justify-center px-6 text-center text-lg font-semibold text-ink-600">
      <span className="mr-3 size-6 animate-spin rounded-full border-4 border-ink-300 border-t-brand-500" aria-hidden />
      {text}
    </div>
  );
}
