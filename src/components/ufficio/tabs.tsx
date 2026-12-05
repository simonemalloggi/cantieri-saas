import Link from "next/link";
import { cx } from "@/components/ui";

/** Schede basate su link (?tab=...). */
export function LinkTabs({ tabs, active }: { tabs: { key: string; label: string; href: string; count?: number }[]; active: string }) {
  return (
    <div className="no-print mb-5 flex gap-1 overflow-x-auto border-b border-ink-200">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className={cx(
            "-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium",
            t.key === active ? "border-brand-500 text-ink-900" : "border-transparent text-ink-500 hover:text-ink-900",
          )}
        >
          {t.label}
          {t.count != null && t.count > 0 && (
            <span className={cx("rounded-full px-1.5 text-[11px] font-bold", t.key === active ? "bg-brand-500 text-white" : "bg-ink-200 text-ink-700")}>{t.count}</span>
          )}
        </Link>
      ))}
    </div>
  );
}
