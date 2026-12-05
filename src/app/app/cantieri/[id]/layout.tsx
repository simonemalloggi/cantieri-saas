import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileDown, FileSpreadsheet, MapPin, Pencil, UserRound } from "lucide-react";
import { requireOffice } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { TRAFFIC_LABEL } from "@/lib/labels";
import { ButtonLink, StatusBadge, TrafficDot } from "@/components/ui";
import { Skeleton } from "@/components/cantiere/bits";
import { getSite, getSiteKpis } from "@/components/cantiere/data";
import { SiteTabs } from "@/components/cantiere/site-tabs";

export default function SiteLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return (
    <>
      <Suspense fallback={<HeaderSkeleton />}>
        <SiteHeader params={params} />
      </Suspense>
      <Suspense fallback={<div className="mb-6 h-11 border-b border-ink-200" />}>
        <SiteTabs />
      </Suspense>
      {children}
    </>
  );
}

function HeaderSkeleton() {
  return (
    <div className="mb-6 space-y-2">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-8 w-96 max-w-full" />
      <Skeleton className="h-4 w-64" />
    </div>
  );
}

async function SiteHeader({ params }: { params: Promise<{ id: string }> }) {
  await requireOffice();
  const { id } = await params;
  const site = await getSite(id);
  if (!site) notFound();
  const k = await getSiteKpis(id);

  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <Link href="/app/cantieri" className="mb-1 inline-block text-xs font-medium text-ink-500 hover:text-ink-900">← Cantieri</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-ink-900">{site.name}</h1>
          <StatusBadge status={site.status} />
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-500">
          {site.code && <span className="font-medium text-ink-700">{site.code}</span>}
          <span>{site.client?.name ?? "Cliente non indicato"}</span>
          {site.address && <span className="inline-flex items-center gap-1"><MapPin size={14} />{site.address}</span>}
          {site.foreman?.full_name && <span className="inline-flex items-center gap-1"><UserRound size={14} />{site.foreman.full_name}</span>}
          <span>{fmtDate(site.start_date)} → {fmtDate(site.actual_end_date ?? site.planned_end_date)}</span>
        </p>
        {k && site.status !== "closed" && (
          <div className="mt-2 flex flex-wrap gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-ink-600"><TrafficDot status={k.cost_status} /> Costi: <b className="text-ink-800">{TRAFFIC_LABEL[k.cost_status]}</b></span>
            <span className="inline-flex items-center gap-1.5 text-ink-600"><TrafficDot status={k.schedule_status} /> Tempi: <b className="text-ink-800">{TRAFFIC_LABEL[k.schedule_status]}</b></span>
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <ButtonLink href={`/app/cantieri/${id}/impostazioni`} variant="secondary"><Pencil size={16} /> Modifica</ButtonLink>
        <a href={`/api/report/cantiere/${id}`} target="_blank" rel="noopener noreferrer"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-ink-900 ring-1 ring-inset ring-ink-200 transition-colors hover:bg-ink-50">
          <FileDown size={16} /> Report PDF
        </a>
        <ButtonLink href={`/app/cantieri/${id}/sal`}><FileSpreadsheet size={16} /> Genera SAL</ButtonLink>
      </div>
    </div>
  );
}
