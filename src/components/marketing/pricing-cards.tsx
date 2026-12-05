"use client";

import clsx from "clsx";
import Link from "next/link";
import { useId, useState } from "react";
import { Check } from "lucide-react";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";

const eur = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const eur2 = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Schede dei piani con scelta mensile / annuale. */
export function PricingCards({ compact = false }: { compact?: boolean }) {
  const [yearly, setYearly] = useState(false);
  const id = useId();

  return (
    <div>
      <fieldset className="flex justify-center">
        <legend className="sr-only">Periodo di fatturazione</legend>
        <div className="inline-flex rounded-xl bg-ink-100 p-1 ring-1 ring-inset ring-ink-200">
          {[
            { v: false, label: "Mensile" },
            { v: true, label: "Annuale", extra: "2 mesi gratis" },
          ].map((o) => (
            <label
              key={o.label}
              className={clsx(
                "relative flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-500",
                yearly === o.v ? "bg-white text-ink-900 shadow-sm" : "text-ink-600 hover:text-ink-900",
              )}
            >
              <input
                type="radio"
                name={`${id}-periodo`}
                className="sr-only"
                checked={yearly === o.v}
                onChange={() => setYearly(o.v)}
              />
              {o.label}
              {o.extra && <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-800">{o.extra}</span>}
            </label>
          ))}
        </div>
      </fieldset>

      <ul className="mt-10 grid gap-5 lg:grid-cols-3" aria-live="polite">
        {PLANS.map((p) => (
          <li
            key={p.id}
            className={clsx(
              "relative flex flex-col rounded-2xl p-6 sm:p-7",
              p.highlight ? "bg-ink-900 text-white shadow-xl shadow-ink-900/20" : "bg-white text-ink-900 ring-1 ring-ink-200",
            )}
          >
            {p.highlight && (
              <span className="absolute -top-3 left-6 rounded-full bg-brand-500 px-3 py-1 text-xs font-bold text-white">Il più scelto</span>
            )}
            <h3 className="text-lg font-bold">{p.name}</h3>
            <p className={clsx("mt-1 text-sm", p.highlight ? "text-ink-300" : "text-ink-500")}>
              {p.users}, {p.sites}
            </p>
            <p className="mt-6 flex items-baseline gap-1.5">
              <span className="tabular text-4xl font-extrabold tracking-tight">{eur.format(yearly ? p.yearly : p.monthly)}</span>
              <span className={clsx("text-sm", p.highlight ? "text-ink-300" : "text-ink-500")}>{yearly ? "/ anno" : "/ mese"} + IVA</span>
            </p>
            <p className={clsx("tabular mt-1 min-h-5 text-sm", p.highlight ? "text-brand-300" : "text-brand-700")}>
              {yearly
                ? `Pari a ${eur2.format(p.yearly / 12)} al mese, risparmi ${eur.format(p.monthly * 12 - p.yearly)}`
                : `Oppure ${eur.format(p.yearly)} l'anno, 2 mesi gratis`}
            </p>
            {!compact && (
              <ul className="mt-6 space-y-2.5 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2.5">
                    <Check className={clsx("mt-0.5 h-4 w-4 shrink-0", p.highlight ? "text-brand-300" : "text-brand-600")} aria-hidden="true" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-auto pt-7">
              <Link
                href={`/registrati?piano=${p.id}`}
                className={clsx(
                  "flex h-12 items-center justify-center rounded-lg text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500",
                  p.highlight ? "bg-brand-500 text-white hover:bg-brand-600" : "bg-ink-900 text-white hover:bg-ink-800",
                )}
              >
                Prova {p.name} gratis
                <span className="sr-only"> per {TRIAL_DAYS} giorni</span>
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
