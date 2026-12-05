import clsx from "clsx";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { Traffic } from "@/lib/kpi";
import { TRAFFIC_LABEL } from "@/lib/labels";

export { clsx as cx };

type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "dark";
const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500";
const btnVariant: Record<BtnVariant, string> = {
  primary: "bg-brand-500 text-white hover:bg-brand-600",
  dark: "bg-ink-900 text-white hover:bg-ink-800",
  secondary: "bg-white text-ink-900 ring-1 ring-inset ring-ink-200 hover:bg-ink-50",
  ghost: "text-ink-700 hover:bg-ink-100",
  danger: "bg-bad text-white hover:opacity-90",
};
const btnSize = { sm: "h-8 px-3 text-sm", md: "h-10 px-4 text-sm", lg: "h-12 px-5 text-base", xl: "h-16 px-6 text-lg" };

export function Button({
  variant = "primary", size = "md", className, ...p
}: ComponentProps<"button"> & { variant?: BtnVariant; size?: keyof typeof btnSize }) {
  return <button className={clsx(btnBase, btnVariant[variant], btnSize[size], className)} {...p} />;
}

export function ButtonLink({
  variant = "primary", size = "md", className, ...p
}: ComponentProps<typeof Link> & { variant?: BtnVariant; size?: keyof typeof btnSize }) {
  return <Link className={clsx(btnBase, btnVariant[variant], btnSize[size], className)} {...p} />;
}

export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div className={clsx("rounded-xl bg-white ring-1 ring-ink-200/70 shadow-[0_1px_2px_rgba(16,24,40,0.04)]", className)} {...p} />;
}

export function CardHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-ink-100 px-5 py-4">
      <div>
        <h3 className="text-sm font-semibold text-ink-900">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-ink-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, back }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {back && <Link href={back.href} className="mb-1 inline-block text-xs font-medium text-ink-500 hover:text-ink-900">← {back.label}</Link>}
        <h1 className="text-2xl font-bold tracking-tight text-ink-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const inputCls =
  "block w-full rounded-lg border-0 bg-white px-3 py-2 text-sm text-ink-900 ring-1 ring-inset ring-ink-200 placeholder:text-ink-400 focus:ring-2 focus:ring-inset focus:ring-brand-500";

export function Input({ className, ...p }: ComponentProps<"input">) {
  return <input className={clsx(inputCls, "h-10", className)} {...p} />;
}
export function Textarea({ className, ...p }: ComponentProps<"textarea">) {
  return <textarea className={clsx(inputCls, className)} rows={3} {...p} />;
}
export function Select({ className, ...p }: ComponentProps<"select">) {
  return <select className={clsx(inputCls, "h-10 pr-8", className)} {...p} />;
}
export function Label({ className, ...p }: ComponentProps<"label">) {
  return <label className={clsx("mb-1 block text-xs font-semibold text-ink-700", className)} {...p} />;
}
export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <Label>{label}</Label>
      {children}
      {hint && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
    </div>
  );
}

const badgeTone = {
  neutral: "bg-ink-100 text-ink-700",
  brand: "bg-brand-100 text-brand-800",
  green: "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200",
  red: "bg-red-50 text-red-800 ring-1 ring-inset ring-red-200",
  blue: "bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-200",
};
export function Badge({ tone = "neutral", className, ...p }: ComponentProps<"span"> & { tone?: keyof typeof badgeTone }) {
  return <span className={clsx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", badgeTone[tone], className)} {...p} />;
}

export const trafficColor: Record<Traffic, string> = { green: "bg-ok", amber: "bg-warn", red: "bg-bad" };
export function TrafficDot({ status, label = false }: { status: Traffic; label?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-700">
      <span className={clsx("h-2.5 w-2.5 rounded-full", trafficColor[status])} />
      {label && TRAFFIC_LABEL[status]}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, [keyof typeof badgeTone, string]> = {
    pending: ["amber", "Da validare"], approved: ["green", "Validato"], rejected: ["red", "Respinto"],
    proposed: ["amber", "Proposta"], invoiced: ["blue", "Fatturata"],
    active: ["green", "In corso"], planned: ["neutral", "Da iniziare"], suspended: ["amber", "Sospeso"], closed: ["neutral", "Chiuso"],
  };
  const [tone, text] = map[status] ?? ["neutral", status];
  return <Badge tone={tone}>{text}</Badge>;
}

export function ProgressBar({ value, tone = "brand", className, marker }: { value: number; tone?: "brand" | Traffic | "ink"; className?: string; marker?: number | null }) {
  const color = tone === "brand" ? "bg-brand-500" : tone === "ink" ? "bg-ink-700" : trafficColor[tone];
  return (
    <div className={clsx("relative h-2 w-full overflow-hidden rounded-full bg-ink-100", className)}>
      <div className={clsx("h-full rounded-full transition-all", color)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      {marker != null && (
        <div className="absolute top-[-2px] h-3 w-0.5 bg-ink-900" style={{ left: `${Math.max(0, Math.min(100, marker))}%` }} title="Tempo trascorso" />
      )}
    </div>
  );
}

export function Stat({ label, value, sub, tone }: { label: ReactNode; value: ReactNode; sub?: ReactNode; tone?: Traffic }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-500">{label}</p>
        {tone && <TrafficDot status={tone} />}
      </div>
      <p className="tabular mt-2 text-2xl font-bold text-ink-900">{value}</p>
      {sub && <p className="mt-1 text-xs text-ink-500">{sub}</p>}
    </Card>
  );
}

export function EmptyState({ title, text, action, icon }: { title: string; text?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-ink-200 bg-white px-6 py-12 text-center">
      {icon && <div className="mb-3 text-ink-400">{icon}</div>}
      <p className="font-semibold text-ink-900">{title}</p>
      {text && <p className="mt-1 max-w-md text-sm text-ink-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Table({ className, ...p }: ComponentProps<"table">) {
  return (
    <div className="overflow-x-auto">
      <table className={clsx("tabular min-w-full text-sm", className)} {...p} />
    </div>
  );
}
export function Th({ className, ...p }: ComponentProps<"th">) {
  return <th className={clsx("whitespace-nowrap border-b border-ink-100 bg-ink-50/60 px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-ink-500", className)} {...p} />;
}
export function Td({ className, ...p }: ComponentProps<"td">) {
  return <td className={clsx("border-b border-ink-100 px-4 py-3 align-middle text-ink-800", className)} {...p} />;
}

export function Alert({ tone = "neutral", children }: { tone?: "neutral" | "red" | "green" | "amber"; children: ReactNode }) {
  const t = { neutral: "bg-ink-100 text-ink-800", red: "bg-red-50 text-red-800", green: "bg-emerald-50 text-emerald-800", amber: "bg-amber-50 text-amber-900" }[tone];
  return <div className={clsx("rounded-lg px-4 py-3 text-sm", t)}>{children}</div>;
}
