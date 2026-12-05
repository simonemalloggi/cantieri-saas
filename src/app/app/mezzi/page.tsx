import { Suspense } from "react";
import type { Metadata } from "next";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/format";
import { Alert } from "@/components/ui";
import { PageSkeleton } from "@/components/ufficio/skeleton";
import { monthLabel, monthRange } from "@/components/ufficio/queries";
import { FleetManager, type FleetRow } from "@/components/ufficio/fleet-manager";

export const metadata: Metadata = { title: "Mezzi" };

export default function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton title="Mezzi e attrezzature" />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  await requireOffice();
  const sp = await searchParams;
  const supabase = await createClient();
  const today = todayISO();
  const { from, to } = monthRange(today);
  const [veh, rates, usage, fuel, dl, sites] = await Promise.all([
    supabase.from("vehicles").select("*").order("active", { ascending: false }).order("name"),
    supabase.from("cost_rates").select("id, vehicle_id, hourly_cost, valid_from").not("vehicle_id", "is", null).order("valid_from", { ascending: false }),
    supabase.from("equipment_usage").select("vehicle_id, site_id, hours, status").gte("work_date", from).lte("work_date", to).neq("status", "rejected"),
    supabase.from("expenses").select("vehicle_id, liters, amount, doc_date, created_at").eq("kind", "fuel").not("vehicle_id", "is", null).neq("status", "rejected").gte("doc_date", from).lte("doc_date", to),
    supabase.from("deadlines").select("id, vehicle_id, title, due_date, notes, done").eq("scope", "vehicle").eq("done", false).order("due_date"),
    supabase.from("sites").select("id, name, code"),
  ]);
  if (veh.error) return <Alert tone="red">Impossibile caricare i mezzi. Ricarica la pagina.</Alert>;
  const siteName = new Map((sites.data ?? []).map((x) => [x.id, x.code ? `${x.code} · ${x.name}` : x.name]));

  const rows: FleetRow[] = (veh.data ?? []).map((v) => {
    const r = (rates.data ?? []).filter((x) => x.vehicle_id === v.id);
    const cur = r.find((x) => x.valid_from <= today) ?? null;
    const bySite = new Map<string, number>();
    for (const u of (usage.data ?? []).filter((x) => x.vehicle_id === v.id)) bySite.set(u.site_id, (bySite.get(u.site_id) ?? 0) + Number(u.hours));
    const f = (fuel.data ?? []).filter((x) => x.vehicle_id === v.id);
    return {
      id: v.id, name: v.name, plate: v.plate, kind: v.kind, ownership: v.ownership, fuel: v.fuel, active: v.active,
      rates: r.map((x) => ({ id: x.id, hourly_cost: Number(x.hourly_cost), valid_from: x.valid_from })),
      currentCost: cur ? Number(cur.hourly_cost) : null,
      monthHours: [...bySite.entries()].map(([site, hours]) => ({ site: siteName.get(site) ?? "Cantiere", hours })).sort((a, b) => b.hours - a.hours),
      fuelLiters: f.reduce((a, b) => a + Number(b.liters ?? 0), 0),
      fuelAmount: f.reduce((a, b) => a + Number(b.amount ?? 0), 0),
      fuelCount: f.length,
      deadlines: (dl.data ?? []).filter((d) => d.vehicle_id === v.id).map((d) => ({ id: d.id, title: d.title, due_date: d.due_date })),
    };
  });

  return <FleetManager rows={rows} today={today} monthLabel={monthLabel(today)} openId={sp.id ?? null} />;
}
