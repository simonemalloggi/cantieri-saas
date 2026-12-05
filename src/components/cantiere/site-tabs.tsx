"use client";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { cx } from "@/components/ui";

const TABS = [
  { seg: "", label: "Panoramica" },
  { seg: "timeline", label: "Timeline" },
  { seg: "fasi", label: "Fasi e budget" },
  { seg: "costi", label: "Costi" },
  { seg: "foto", label: "Foto" },
  { seg: "varianti", label: "Varianti" },
  { seg: "sal", label: "SAL" },
  { seg: "giornale", label: "Giornale" },
  { seg: "consegne", label: "Consegne" },
  { seg: "conferimenti", label: "Conferimenti" },
  { seg: "impostazioni", label: "Impostazioni" },
];

export function SiteTabs() {
  const pathname = usePathname();
  const { id: siteId } = useParams<{ id: string }>();
  const base = `/app/cantieri/${siteId}`;
  return (
    <nav className="-mx-4 mb-6 overflow-x-auto border-b border-ink-200 px-4 sm:mx-0 sm:px-0" aria-label="Sezioni del cantiere">
      <ul className="flex min-w-max gap-1">
        {TABS.map((t) => {
          const href = t.seg ? `${base}/${t.seg}` : base;
          const active = t.seg ? pathname.startsWith(href) : pathname === base;
          return (
            <li key={t.seg}>
              <Link
                href={href}
                className={cx(
                  "inline-block border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? "border-brand-500 text-ink-900" : "border-transparent text-ink-500 hover:border-ink-300 hover:text-ink-800",
                )}
                aria-current={active ? "page" : undefined}
              >
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
