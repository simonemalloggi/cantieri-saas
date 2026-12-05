"use client";
import { CircleCheckBig, CloudOff, TriangleExclamationPoint } from "lucide-react";
import type { ReactNode } from "react";
import type { SubmitOutcome } from "./campo-context";
import { BigButton, BigLink } from "./ui";

/** Schermata di conferma grande dopo un invio. */
export function DoneScreen({
  outcome, sentTitle, queuedTitle, summary, again,
}: { outcome: SubmitOutcome; sentTitle: string; queuedTitle: string; summary?: ReactNode; again?: { label: string; onClick: () => void } }) {
  return (
    <div className="px-4 pt-10 pb-10 text-center">
      {outcome.state === "sent" && <CircleCheckBig className="mx-auto size-28 text-ok" strokeWidth={2.5} />}
      {outcome.state === "queued" && <CloudOff className="mx-auto size-24 text-warn" />}
      {outcome.state === "error" && <TriangleExclamationPoint className="mx-auto size-24 text-bad" />}
      <h1 className="mt-4 text-3xl font-extrabold">
        {outcome.state === "sent" ? sentTitle : outcome.state === "queued" ? queuedTitle : "Invio non accettato"}
      </h1>
      {outcome.state === "queued" && <p className="mt-2 text-lg font-semibold text-ink-700">È sul telefono: parte da solo appena c&apos;è campo.</p>}
      {outcome.state === "error" && (
        <>
          <p className="mt-2 text-lg text-ink-800">{outcome.message}</p>
          <p className="mt-1 text-base text-ink-600">Lo trovi nella home: puoi riprovare o eliminarlo.</p>
        </>
      )}
      {summary && <div className="mx-auto mt-6 max-w-sm rounded-2xl bg-white p-5 text-left text-lg ring-2 ring-ink-200">{summary}</div>}
      <div className="mx-auto mt-8 flex max-w-sm flex-col gap-3">
        <BigLink href="/campo" variant="dark" className="min-h-16 text-xl">
          Torna alla home
        </BigLink>
        {again && (
          <BigButton variant="outline" onClick={again.onClick}>
            {again.label}
          </BigButton>
        )}
      </div>
    </div>
  );
}
