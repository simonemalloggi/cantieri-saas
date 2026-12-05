import { Suspense } from "react";
import Link from "next/link";
import { Camera } from "lucide-react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Alert, cx, EmptyState } from "@/components/ui";
import { PageSkeleton } from "@/components/cantiere/bits";
import { signedUrls } from "@/components/cantiere/data";
import { PhotoGallery, type GalleryPhoto } from "@/components/cantiere/photo-gallery";

type P = Promise<{ id: string }>;
type SP = Promise<{ fase?: string; report?: string }>;

export default function PhotosPage({ params, searchParams }: { params: P; searchParams: SP }) {
  return (
    <Suspense fallback={<PageSkeleton rows={2} />}>
      <Photos params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Photos({ params, searchParams }: { params: P; searchParams: SP }) {
  await requireOffice();
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const [ph, phases] = await Promise.all([
    supabase.from("photos").select("id, path, caption, taken_at, include_in_report, phase_id, phase:site_phases(name), author:profiles(full_name)")
      .eq("site_id", id).order("taken_at", { ascending: false }).limit(500),
    supabase.from("site_phases").select("id, name").eq("site_id", id).order("sort"),
  ]);
  if (ph.error) return <Alert tone="red">Impossibile caricare le foto. Riprova.</Alert>;
  const all = ph.data ?? [];
  const filtered = all.filter((p) =>
    (!sp.fase || (sp.fase === "nessuna" ? !p.phase_id : p.phase_id === sp.fase)) &&
    (sp.report !== "1" || p.include_in_report));
  const urls = await signedUrls(filtered.map((p) => p.path));
  const fmtDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" });
  const photos: GalleryPhoto[] = filtered.map((p) => {
    const day = fmtDay.format(new Date(p.taken_at));
    const label = new Date(day + "T12:00:00").toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    return {
      id: p.id, url: urls.get(p.path) ?? null, caption: p.caption, taken_at: p.taken_at, day,
      dayLabel: label.charAt(0).toUpperCase() + label.slice(1), phase: p.phase?.name ?? null, author: p.author?.full_name ?? null,
      include_in_report: p.include_in_report,
    };
  });
  const base = `/app/cantieri/${id}/foto`;
  const link = (patch: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const m = { fase: sp.fase, report: sp.report, ...patch };
    for (const [k, v] of Object.entries(m)) if (v) q.set(k, v);
    return q.toString() ? `${base}?${q}` : base;
  };
  const inReport = all.filter((p) => p.include_in_report).length;

  if (all.length === 0) {
    return <EmptyState icon={<Camera size={36} />} title="Nessuna foto per questo cantiere" text="La squadra scatta le foto dall'app di campo: compariranno qui raggruppate per giorno e per fase, pronte per i SAL." />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <Chip href={link({ fase: undefined })} active={!sp.fase} label="Tutte le fasi" />
          {(phases.data ?? []).map((f) => <Chip key={f.id} href={link({ fase: f.id })} active={sp.fase === f.id} label={f.name} />)}
          {all.some((p) => !p.phase_id) && <Chip href={link({ fase: "nessuna" })} active={sp.fase === "nessuna"} label="Senza fase" />}
        </div>
        <div className="flex items-center gap-3 text-xs text-ink-600">
          <span>{inReport} di {all.length} incluse nel report</span>
          <Chip href={link({ report: sp.report === "1" ? undefined : "1" })} active={sp.report === "1"} label="Solo nel report" />
        </div>
      </div>
      {photos.length === 0 ? (
        <EmptyState title="Nessuna foto con questi filtri" action={<Link href={base} className="text-sm font-semibold text-brand-700 hover:underline">Mostra tutte</Link>} />
      ) : (
        <PhotoGallery key={`${sp.fase}-${sp.report}-${photos.length}`} siteId={id} photos={photos} />
      )}
    </div>
  );
}

function Chip({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link href={href} className={cx("rounded-full px-3 py-1 text-xs font-medium ring-1",
      active ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-700 ring-ink-200 hover:bg-ink-50")}>{label}</Link>
  );
}
