import Link from "next/link";
import { Logo } from "@/components/brand";
import { APP_NAME } from "@/lib/labels";
import { COMPANY } from "./site";

const cols: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Prodotto",
    links: [
      { href: "/#come-funziona", label: "Come funziona" },
      { href: "/prezzi", label: "Prezzi" },
      { href: "/registrati", label: "Prova gratis 30 giorni" },
      { href: "/login", label: "Accedi" },
    ],
  },
  {
    title: "Legale",
    links: [
      { href: "/privacy", label: "Informativa privacy" },
      { href: "/termini", label: "Termini di servizio" },
      { href: "/dpa", label: "Nomina a responsabile (DPA)" },
    ],
  },
  {
    title: "Contatti",
    links: [{ href: "/contatti", label: "Scrivici o chiamaci" }],
  },
];

export function SiteFooter() {
  return (
    <footer className="bg-ink-950 text-ink-300">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5 text-white">
            <Logo className="h-8 w-8" />
            <span className="text-lg font-bold tracking-tight">{APP_NAME}</span>
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-400">
            Il gestionale dei cantieri per imprese edili e di movimento terra. Dati su server europei.
          </p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <h2 className="text-xs font-semibold uppercase tracking-widest text-ink-400">{c.title}</h2>
            <ul className="mt-4 space-y-2.5">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-ink-200 hover:text-white">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-ink-400 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            {APP_NAME} è un servizio di {COMPANY.name}, P.IVA {COMPANY.vat}, {COMPANY.address}
          </p>
          <p>Prezzi IVA esclusa</p>
        </div>
      </div>
    </footer>
  );
}
