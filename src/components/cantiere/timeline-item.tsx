import {
  AlertTriangle, Camera, CheckCircle2, Clock, CloudSun, Eye, FilePlus2, Flag, Fuel, Package, PackageCheck, Receipt, StickyNote, TrendingUp, Truck, FileText,
} from "lucide-react";
import type { ReactNode } from "react";
import { cx, StatusBadge } from "@/components/ui";

export type TimelineRow = { at: string; kind: string; title: string; detail: string | null; author: string | null; ref_id: string; status: string | null };

const ICONS: Record<string, [ReactNode, string]> = {
  timesheet: [<Clock key="i" size={15} />, "bg-sky-50 text-sky-700"],
  equipment: [<Truck key="i" size={15} />, "bg-ink-100 text-ink-700"],
  material: [<Package key="i" size={15} />, "bg-emerald-50 text-emerald-700"],
  expense_ddt: [<FileText key="i" size={15} />, "bg-brand-50 text-brand-700"],
  expense_fuel: [<Fuel key="i" size={15} />, "bg-brand-50 text-brand-700"],
  expense_invoice: [<Receipt key="i" size={15} />, "bg-brand-50 text-brand-700"],
  expense_receipt: [<Receipt key="i" size={15} />, "bg-brand-50 text-brand-700"],
  expense_other: [<Receipt key="i" size={15} />, "bg-brand-50 text-brand-700"],
  photo: [<Camera key="i" size={15} />, "bg-violet-50 text-violet-700"],
  event_note: [<StickyNote key="i" size={15} />, "bg-ink-100 text-ink-700"],
  event_issue: [<AlertTriangle key="i" size={15} />, "bg-red-50 text-bad"],
  event_delivery: [<PackageCheck key="i" size={15} />, "bg-emerald-50 text-emerald-700"],
  event_weather: [<CloudSun key="i" size={15} />, "bg-sky-50 text-sky-700"],
  event_milestone: [<Flag key="i" size={15} />, "bg-brand-50 text-brand-700"],
  event_inspection: [<Eye key="i" size={15} />, "bg-ink-100 text-ink-700"],
  event_progress: [<TrendingUp key="i" size={15} />, "bg-emerald-50 text-emerald-700"],
  variation: [<FilePlus2 key="i" size={15} />, "bg-amber-50 text-amber-800"],
};

export const TIMELINE_GROUPS: { id: string; label: string; match: (k: string) => boolean }[] = [
  { id: "ore", label: "Ore", match: (k) => k === "timesheet" },
  { id: "mezzi", label: "Mezzi", match: (k) => k === "equipment" },
  { id: "materiali", label: "Materiali", match: (k) => k === "material" },
  { id: "documenti", label: "Documenti e spese", match: (k) => k.startsWith("expense_") },
  { id: "foto", label: "Foto", match: (k) => k === "photo" },
  { id: "giornale", label: "Giornale", match: (k) => k.startsWith("event_") && k !== "event_issue" },
  { id: "problemi", label: "Problemi", match: (k) => k === "event_issue" },
  { id: "varianti", label: "Varianti", match: (k) => k === "variation" },
];

export function TimelineItem({ row, compact = false }: { row: TimelineRow; compact?: boolean }) {
  const [icon, tone] = ICONS[row.kind] ?? [<StickyNote key="i" size={15} />, "bg-ink-100 text-ink-700"];
  const time = new Date(row.at).toLocaleString("it-IT", compact
    ? { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }
    : { hour: "2-digit", minute: "2-digit" });
  const isPhoto = row.kind === "photo";
  return (
    <li className="flex gap-3 py-2.5">
      <span className={cx("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full", tone)}>{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className="text-sm font-medium text-ink-900">{row.title}</p>
          <span className="tabular shrink-0 text-xs text-ink-400">{time}</span>
        </div>
        {!isPhoto && row.detail && <p className="truncate text-xs text-ink-500">{row.detail}</p>}
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-500">
          {row.author && <span>{row.author}</span>}
          {row.status === "resolved" ? (
            <span className="inline-flex items-center gap-1 text-ok"><CheckCircle2 size={12} /> Risolto</span>
          ) : row.kind === "event_issue" ? (
            <span className="font-medium text-bad">Aperto</span>
          ) : row.status ? (
            <StatusBadge status={row.status} />
          ) : null}
        </div>
      </div>
    </li>
  );
}
