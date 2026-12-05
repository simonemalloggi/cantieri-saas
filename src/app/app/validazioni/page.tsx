import { Suspense } from "react";
import type { Metadata } from "next";
import { CheckCheck } from "lucide-react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Alert, EmptyState, PageHeader } from "@/components/ui";
import { LinkTabs } from "@/components/ufficio/tabs";
import { PageSkeleton } from "@/components/ufficio/skeleton";
import { ValidationQueue, type QueueItem, type Lookups, type QueueKind } from "@/components/ufficio/validation-queue";

export const metadata: Metadata = { title: "Da validare" };

const TABS: { key: QueueKind; label: string }[] = [
  { key: "ore", label: "Ore" },
  { key: "mezzi", label: "Mezzi" },
  { key: "materiali", label: "Materiali" },
  { key: "spese", label: "Spese e documenti" },
];

export default function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton title="Da validare" />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

async function Content({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const s = await requireOffice();
  const sp = await searchParams;
  const tab: QueueKind = (TABS.find((t) => t.key === sp.tab)?.key ?? "ore") as QueueKind;
  const supabase = await createClient();

  const [cTs, cEq, cMat, cExp, sites, phases, employees, vehicles, materials, suppliers, profiles] = await Promise.all([
    supabase.from("timesheets").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("equipment_usage").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("material_usage").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("expenses").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("sites").select("id, name, code, status").order("name"),
    supabase.from("site_phases").select("id, site_id, name, sort").order("sort"),
    supabase.from("employees").select("id, full_name, active").order("full_name"),
    supabase.from("vehicles").select("id, name, plate, active").order("name"),
    supabase.from("materials").select("id, name, unit, default_price").order("name"),
    supabase.from("suppliers").select("id, name, vat_number, category").order("name"),
    supabase.from("profiles").select("id, full_name"),
  ]);
  const counts: Record<QueueKind, number> = { ore: cTs.count ?? 0, mezzi: cEq.count ?? 0, materiali: cMat.count ?? 0, spese: cExp.count ?? 0 };

  const lookups: Lookups = {
    sites: (sites.data ?? []).map((x) => ({ id: x.id, name: x.code ? `${x.code} · ${x.name}` : x.name, status: x.status })),
    phases: phases.data ?? [],
    employees: employees.data ?? [],
    vehicles: (vehicles.data ?? []).map((v) => ({ id: v.id, name: v.plate ? `${v.name} (${v.plate})` : v.name, active: v.active })),
    materials: materials.data ?? [],
    suppliers: suppliers.data ?? [],
  };
  const author = new Map((profiles.data ?? []).map((p) => [p.id, p.full_name]));

  let items: QueueItem[] = [];
  let loadError: string | null = null;

  if (tab === "ore") {
    const { data, error } = await supabase
      .from("timesheets")
      .select("id, site_id, phase_id, employee_id, work_date, start_time, end_time, break_minutes, hours, notes, created_by")
      .eq("status", "pending")
      .order("work_date")
      .order("start_time")
      .limit(1000);
    if (error) loadError = error.message;
    const rows = data ?? [];
    // Contesto per le anomalie: tutte le ore non respinte negli stessi giorni
    const dates = [...new Set(rows.map((r) => r.work_date))];
    const ctx = dates.length
      ? (await supabase.from("timesheets").select("id, employee_id, site_id, work_date, start_time, end_time, hours").in("work_date", dates).neq("status", "rejected")).data ?? []
      : [];
    const byKey = new Map<string, typeof ctx>();
    for (const c of ctx) {
      const k = `${c.employee_id}|${c.work_date}`;
      byKey.set(k, [...(byKey.get(k) ?? []), c]);
    }
    const siteName = new Map(lookups.sites.map((x) => [x.id, x.name]));
    items = rows.map((r) => {
      const same = byKey.get(`${r.employee_id}|${r.work_date}`) ?? [];
      const tot = same.reduce((a, b) => a + Number(b.hours ?? 0), 0);
      const anomalies: QueueItem["anomalies"] = [];
      if (tot > 10) anomalies.push({ tone: "amber", text: `Oltre 10 ore nel giorno (${tot.toLocaleString("it-IT")} h in totale)` });
      const overlap = same.find(
        (o) => o.id !== r.id && o.site_id !== r.site_id && toMin(o.start_time) < toMin(r.end_time) && toMin(r.start_time) < toMin(o.end_time),
      );
      if (overlap) anomalies.push({ tone: "red", text: `Orari sovrapposti con ${siteName.get(overlap.site_id) ?? "un altro cantiere"} (${overlap.start_time.slice(0, 5)}-${overlap.end_time.slice(0, 5)})` });
      return { kind: "ore" as const, date: r.work_date, siteId: r.site_id, author: author.get(r.created_by ?? "") ?? null, anomalies, row: r };
    });
  } else if (tab === "mezzi") {
    const { data, error } = await supabase
      .from("equipment_usage")
      .select("id, site_id, phase_id, vehicle_id, employee_id, work_date, hours, created_by")
      .eq("status", "pending")
      .order("work_date")
      .limit(1000);
    if (error) loadError = error.message;
    items = (data ?? []).map((r) => {
      const anomalies: QueueItem["anomalies"] = [];
      if (Number(r.hours) > 10) anomalies.push({ tone: "amber", text: "Più di 10 ore macchina nel giorno" });
      return { kind: "mezzi" as const, date: r.work_date, siteId: r.site_id, author: author.get(r.created_by ?? "") ?? null, anomalies, row: r };
    });
  } else if (tab === "materiali") {
    const { data, error } = await supabase
      .from("material_usage")
      .select("id, site_id, phase_id, material_id, description, quantity, unit, unit_price, work_date, created_by")
      .eq("status", "pending")
      .order("work_date")
      .limit(1000);
    if (error) loadError = error.message;
    const matPrice = new Map(lookups.materials.map((m) => [m.id, m.default_price]));
    items = (data ?? []).map((r) => {
      const anomalies: QueueItem["anomalies"] = [];
      if (r.unit_price == null && (r.material_id == null || matPrice.get(r.material_id) == null))
        anomalies.push({ tone: "amber", text: "Senza prezzo: indica il prezzo unitario o impostalo nel listino" });
      return { kind: "materiali" as const, date: r.work_date, siteId: r.site_id, author: author.get(r.created_by ?? "") ?? null, anomalies, row: r };
    });
  } else {
    const { data, error } = await supabase
      .from("expenses")
      .select("id, site_id, phase_id, kind, category, supplier_id, supplier_name, doc_number, doc_date, amount, liters, vehicle_id, description, photo_path, ocr, ocr_status, created_by, created_at")
      .eq("status", "pending")
      .order("doc_date", { nullsFirst: false })
      .limit(500);
    if (error) loadError = error.message;
    const rows = data ?? [];
    const paths = rows.map((r) => r.photo_path).filter((p): p is string => !!p);
    const urls = new Map<string, string>();
    if (paths.length) {
      const { data: signed } = await supabase.storage.from("files").createSignedUrls(paths, 3600);
      for (const x of signed ?? []) if (x.path && x.signedUrl) urls.set(x.path, x.signedUrl);
    }
    items = rows.map((r) => {
      const anomalies: QueueItem["anomalies"] = [];
      if (r.kind === "fuel" && !r.vehicle_id) anomalies.push({ tone: "red", text: "Carburante senza mezzo: indica a quale mezzo va imputato" });
      if (r.kind === "ddt" && r.amount == null)
        anomalies.push({ tone: "blue", text: "DDT senza importo", tip: "È normale: il DDT accompagna la merce. L'importo verrà valorizzato dalla fattura del fornitore." });
      if (!r.site_id) anomalies.push({ tone: "amber", text: "Senza cantiere" });
      if (r.kind !== "ddt" && r.amount == null) anomalies.push({ tone: "amber", text: "Importo mancante" });
      return {
        kind: "spese" as const,
        date: r.doc_date ?? r.created_at.slice(0, 10),
        siteId: r.site_id,
        author: author.get(r.created_by ?? "") ?? null,
        anomalies,
        row: r,
        photoUrl: r.photo_path ? urls.get(r.photo_path) ?? null : null,
      };
    });
  }

  const total = counts.ore + counts.mezzi + counts.materiali + counts.spese;

  return (
    <>
      <PageHeader
        title="Da validare"
        subtitle={total ? `${total} registrazioni arrivate dai cantieri aspettano un controllo.` : "Tutto validato: nessuna registrazione in attesa."}
      />
      <LinkTabs active={tab} tabs={TABS.map((t) => ({ key: t.key, label: t.label, href: `/app/validazioni?tab=${t.key}`, count: counts[t.key] }))} />
      {loadError && <Alert tone="red">Impossibile caricare le registrazioni. Ricarica la pagina.</Alert>}
      {!loadError && items.length === 0 ? (
        <EmptyState
          icon={<CheckCheck className="h-8 w-8" />}
          title="Niente da validare qui"
          text="Quando capocantiere e operai inviano ore, mezzi, materiali o documenti dall'app di cantiere, li trovi in questa coda divisi per giorno e cantiere."
        />
      ) : (
        <ValidationQueue key={tab} kind={tab} items={items} lookups={lookups} companyId={s.company.id} />
      )}
    </>
  );
}
