"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, LogOut, Smartphone } from "lucide-react";
import clsx from "clsx";
import { OFFICE_NAV } from "./nav";
import { Logo } from "@/components/brand";
import { APP_NAME, ROLE_LABEL } from "@/lib/labels";

type Props = {
  companyName: string;
  userName: string;
  role: string;
  badges: { pending: number; deadlines: number };
  trialDaysLeft: number | null;
};

export function Sidebar({ companyName, userName, role, badges, trialDaysLeft }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 px-3">
      {OFFICE_NAV.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        const Icon = item.icon;
        const badge = item.badgeKey ? badges[item.badgeKey] : 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            className={clsx(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-white/10 text-white" : "text-ink-300 hover:bg-white/5 hover:text-white",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="flex-1">{item.label}</span>
            {badge > 0 && (
              <span className={clsx("rounded-full px-1.5 text-[11px] font-bold", item.badgeKey === "deadlines" ? "bg-bad text-white" : "bg-brand-500 text-white")}>{badge}</span>
            )}
          </Link>
        );
      })}
      <Link href="/campo" className="mt-4 flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-ink-300 hover:bg-white/5 hover:text-white">
        <Smartphone className="h-4 w-4" /> App di cantiere
      </Link>
    </nav>
  );

  const content = (
    <div className="flex h-full flex-col bg-ink-900 py-4">
      <div className="mb-6 flex items-center gap-2 px-6">
        <Logo className="h-8 w-8" />
        <div className="min-w-0">
          <p className="text-sm font-bold leading-tight text-white">{APP_NAME}</p>
          <p className="truncate text-xs text-ink-400">{companyName}</p>
        </div>
      </div>
      {nav}
      {trialDaysLeft != null && (
        <Link href="/app/impostazioni/abbonamento" className="mx-3 mb-3 rounded-lg bg-brand-500/15 px-3 py-2 text-xs text-brand-200 hover:bg-brand-500/25">
          Prova gratuita: {trialDaysLeft} giorni rimasti. <span className="font-semibold underline">Attiva</span>
        </Link>
      )}
      <div className="mx-3 flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-white">{userName}</p>
          <p className="text-xs text-ink-400">{ROLE_LABEL[role]}</p>
        </div>
        <form action="/auth/logout" method="post">
          <button className="rounded p-1.5 text-ink-400 hover:bg-white/10 hover:text-white" title="Esci" aria-label="Esci"><LogOut className="h-4 w-4" /></button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{content}</aside>
      <div className="no-print sticky top-0 z-30 flex items-center justify-between bg-ink-900 px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2 text-white"><Logo className="h-7 w-7" /><span className="text-sm font-bold">{APP_NAME}</span></div>
        <button onClick={() => setOpen(true)} className="rounded p-2 text-white" aria-label="Apri menu"><Menu className="h-5 w-5" /></button>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72">
            <button onClick={() => setOpen(false)} className="absolute right-3 top-4 z-10 rounded p-1 text-white" aria-label="Chiudi menu"><X className="h-5 w-5" /></button>
            {content}
          </div>
        </div>
      )}
    </>
  );
}
