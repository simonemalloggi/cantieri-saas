import type { ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { Card, cx, TrafficDot } from "@/components/ui";
import type { Traffic } from "@/lib/kpi";
import { fmtNum } from "@/lib/format";
import type { Reason } from "./insights";

/** Blocchi grigi per gli stati di caricamento. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-lg bg-ink-200/60", className)} />;
}

export function PageSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Caricamento">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
      </div>
      {Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-40" />)}
    </div>
  );
}

/** Semafori costi e tempi affiancati. */
export function TrafficPair({ cost, schedule, labels = false }: { cost: Traffic; schedule: Traffic; labels?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      <span className="inline-flex items-center gap-1" title={`Costi: ${cost}`}>
        <TrafficDot status={cost} />
        <span className="text-xs text-ink-500">{labels ? "Costi" : "€"}</span>
      </span>
      <span className="inline-flex items-center gap-1" title={`Tempi: ${schedule}`}>
        <TrafficDot status={schedule} />
        <span className="text-xs text-ink-500">{labels ? "Tempi" : "T"}</span>
      </span>
    </span>
  );
}

/** Barra avanzamento lavori con marcatore del tempo trascorso. */
export function ProgressVsTime({ progress, time, status, compact = false }: { progress: number; time: number | null; status: Traffic; compact?: boolean }) {
  const color = status === "red" ? "bg-bad" : status === "amber" ? "bg-warn" : "bg-ok";
  return (
    <div className={cx("min-w-28", compact ? "" : "space-y-1")}>
      <div className="relative h-2 w-full rounded-full bg-ink-100" role="img"
        aria-label={`Avanzamento ${fmtNum(progress)}%${time != null ? `, tempo trascorso ${fmtNum(time)}%` : ""}`}>
        <div className={cx("h-full rounded-full", color)} style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} />
        {time != null && (
          <div className="absolute -top-1 h-4 w-0.5 rounded bg-ink-900" style={{ left: `calc(${Math.max(0, Math.min(100, time))}% - 1px)` }} title={`Tempo trascorso ${fmtNum(time)}%`} />
        )}
      </div>
      <div className="tabular flex justify-between text-[11px] text-ink-500">
        <span><b className="font-semibold text-ink-800">{fmtNum(progress)}%</b> lavori</span>
        {time != null && <span>{fmtNum(time)}% tempo</span>}
      </div>
    </div>
  );
}

const reasonIcon = {
  red: <XCircle size={16} className="mt-0.5 shrink-0 text-bad" />,
  amber: <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warn" />,
  green: <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-ok" />,
  neutral: <Info size={16} className="mt-0.5 shrink-0 text-ink-400" />,
};
export function ReasonList({ reasons, className }: { reasons: Reason[]; className?: string }) {
  return (
    <ul className={cx("space-y-2", className)}>
      {reasons.map((r, i) => (
        <li key={i} className="flex gap-2 text-sm text-ink-800">
          {reasonIcon[r.tone]}
          <span>{r.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Tessera KPI con valore principale, sottotitolo e accento colorato opzionale. */
export function KpiTile({ label, value, sub, tone, href, children }: { label: ReactNode; value: ReactNode; sub?: ReactNode; tone?: Traffic | "brand"; href?: string; children?: ReactNode }) {
  const accent = tone === "red" ? "before:bg-bad" : tone === "amber" ? "before:bg-warn" : tone === "green" ? "before:bg-ok" : tone === "brand" ? "before:bg-brand-500" : "before:bg-transparent";
  const inner = (
    <Card className={cx("relative h-full overflow-hidden p-4 before:absolute before:inset-y-0 before:left-0 before:w-1", accent, href && "transition-shadow hover:shadow-md")}>
      <p className="text-xs font-medium uppercase tracking-wide text-ink-500">{label}</p>
      <p className="tabular mt-1.5 text-2xl font-bold tracking-tight text-ink-900">{value}</p>
      {sub && <p className="mt-1 text-xs text-ink-500">{sub}</p>}
      {children}
    </Card>
  );
  return href ? <Link href={href} className="block h-full">{inner}</Link> : inner;
}

/** Colore del testo per uno scostamento (positivo = peggio). */
export function varianceClass(v: number, tolerance = 0) {
  if (v > tolerance) return "text-bad";
  if (v < -tolerance) return "text-ok";
  return "text-ink-700";
}

/** "oggi", "ieri", "3 gg fa" da una data ISO. */
export function relDay(iso: string | null | undefined, today: string) {
  if (!iso) return "–";
  const d = Math.round((new Date(today + "T12:00:00").getTime() - new Date(iso.slice(0, 10) + "T12:00:00").getTime()) / 86400000);
  if (d === 0) return "oggi";
  if (d === 1) return "ieri";
  if (d > 1 && d < 31) return `${d} gg fa`;
  if (d < 0) return `tra ${-d} gg`;
  return new Date(iso.slice(0, 10) + "T12:00:00").toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric" });
}
