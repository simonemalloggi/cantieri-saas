"use client";
import { useState } from "react";
import Link from "next/link";
import {
  CalendarDays, Camera, ChevronRight, CircleCheckBig, Clock, FileText, Fuel, Gauge, LayoutDashboard, MapPin, Megaphone,
} from "lucide-react";
import { useCampo, useSentToday, useTodaySites } from "@/components/campo/campo-context";
import { InstallBanner } from "@/components/campo/install-banner";
import { RefGate } from "@/components/campo/pickers";
import { SyncBanner } from "@/components/campo/sync-banner";
import { BigButton, Section } from "@/components/campo/ui";
import { fmtLongDate, greeting } from "@/lib/offline/time";
import { todayISO } from "@/lib/format";
import type { RefSite } from "@/lib/offline/types";

export default function CampoHome() {
  const { session } = useCampo();
  const [now] = useState(() => new Date());
  const firstName = session.fullName.split(" ")[0];

  return (
    <div className="pb-10">
      <div className="px-4 pt-5">
        <p className="text-2xl font-extrabold text-ink-950">
          {greeting(now)}, {firstName}
        </p>
        <p className="text-lg capitalize text-ink-600">{fmtLongDate(todayISO())}</p>
      </div>
      <SyncBanner />
      <InstallBanner />
      <RefGate>
        <SitesList />
      </RefGate>

      <Section title="Azioni rapide">
        <div className="grid grid-cols-2 gap-3">
          <QuickAction href="/campo/documento?tipo=ddt" icon={<FileText className="size-9" />} label="Foto DDT" />
          <QuickAction href="/campo/documento?tipo=fuel" icon={<Fuel className="size-9" />} label="Scontrino carburante" />
          <QuickAction href="/campo/foto" icon={<Camera className="size-9" />} label="Foto avanzamento" />
          <QuickAction href="/campo/segnala" icon={<Megaphone className="size-9" />} label="Segnala problema" tone="warn" />
        </div>
      </Section>

      <Section>
        <div className="flex flex-col gap-2">
          <NavRow href="/campo/ore" icon={<Clock className="size-6" />} label="Le mie ore" />
          <NavRow href="/campo/domani" icon={<CalendarDays className="size-6" />} label="Dove vado domani" />
          {session.isOffice && <NavRow href="/app" icon={<LayoutDashboard className="size-6" />} label="Pannello ufficio" prefetch={false} />}
        </div>
      </Section>
    </div>
  );
}

function SitesList() {
  const { mine, others, fromPlanning } = useTodaySites();
  const sent = useSentToday();
  const { session } = useCampo();
  const [showOthers, setShowOthers] = useState(false);

  return (
    <Section title={fromPlanning ? "I tuoi cantieri di oggi" : "Cantieri in corso"}>
      {!mine.length && (
        <p className="rounded-2xl bg-white p-4 text-base text-ink-700 ring-2 ring-ink-200">Nessun cantiere in corso. Chiedi all&apos;ufficio.</p>
      )}
      <div className="flex flex-col gap-3">
        {mine.map((s) => (
          <SiteCard key={s.id} site={s} sent={sent.has(s.id)} manager={session.isManager} />
        ))}
      </div>
      {others.length > 0 && (
        <div className="mt-3">
          {showOthers ? (
            <div className="flex flex-col gap-3">
              <p className="text-base font-bold text-ink-700">Altri cantieri</p>
              {others.map((s) => (
                <SiteCard key={s.id} site={s} sent={sent.has(s.id)} manager={session.isManager} />
              ))}
            </div>
          ) : (
            <BigButton variant="outline" onClick={() => setShowOthers(true)}>
              Lavoro in un altro cantiere
            </BigButton>
          )}
        </div>
      )}
    </Section>
  );
}

function SiteCard({ site, sent, manager }: { site: RefSite; sent: boolean; manager: boolean }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-2 ring-ink-200">
      <Link href={`/campo/cantiere/${site.id}`} className="flex min-h-24 items-center gap-3 p-4 active:bg-ink-100">
        <div className="min-w-0 flex-1">
          <p className="text-xl font-extrabold leading-tight text-ink-950">{site.name}</p>
          {site.address && (
            <p className="mt-1 flex items-center gap-1 truncate text-base text-ink-600">
              <MapPin className="size-4 shrink-0" /> {site.address}
            </p>
          )}
          {sent ? (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-base font-bold text-emerald-900">
              <CircleCheckBig className="size-5" /> Turno inviato oggi
            </p>
          ) : (
            <p className="mt-2 inline-flex items-center rounded-full bg-brand-100 px-3 py-1 text-base font-bold text-brand-900">Registra turno</p>
          )}
        </div>
        <ChevronRight className="size-8 shrink-0 text-ink-400" />
      </Link>
      {manager && (
        <Link
          href={`/campo/cantiere/${site.id}/avanzamento`}
          className="flex min-h-14 items-center gap-2 border-t-2 border-ink-100 px-4 text-base font-bold text-ink-800 active:bg-ink-100"
        >
          <Gauge className="size-5" /> Aggiorna avanzamento
        </Link>
      )}
    </div>
  );
}

function QuickAction({ href, icon, label, tone }: { href: string; icon: React.ReactNode; label: string; tone?: "warn" }) {
  return (
    <Link
      href={href}
      className={
        "flex min-h-32 flex-col items-center justify-center gap-2 rounded-2xl p-3 text-center text-lg font-bold leading-tight shadow-sm active:opacity-80 " +
        (tone === "warn" ? "bg-amber-400 text-ink-950" : "bg-ink-900 text-white")
      }
    >
      {icon}
      {label}
    </Link>
  );
}

function NavRow({ href, icon, label, prefetch }: { href: string; icon: React.ReactNode; label: string; prefetch?: boolean }) {
  return (
    <Link href={href} prefetch={prefetch} className="flex min-h-16 items-center gap-3 rounded-2xl bg-white px-4 text-lg font-bold text-ink-950 ring-2 ring-ink-200 active:bg-ink-100">
      {icon}
      <span className="flex-1">{label}</span>
      <ChevronRight className="size-6 text-ink-400" />
    </Link>
  );
}
