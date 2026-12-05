import { Suspense } from "react";
import type { Metadata } from "next";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDaysISO, todayISO } from "@/lib/format";
import { Alert } from "@/components/ui";
import { PageSkeleton, PrintStyles } from "@/components/ufficio/skeleton";
import { PlanningGrid } from "@/components/ufficio/planning-grid";

export const metadata: Metadata = { title: "Planning" };

export default function Page({ searchParams }: { searchParams: Promise<{ w?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton title="Planning settimanale" />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

function mondayOf(iso: string) {
  const d = new Date(iso + "T12:00:00");
  const dow = (d.getDay() + 6) % 7; // 0 = lunedì
  return addDaysISO(iso, -dow);
}

async function Content({ searchParams }: { searchParams: Promise<{ w?: string }> }) {
  const s = await requireOffice();
  const sp = await searchParams;
  const today = todayISO();
  const monday = mondayOf(sp.w && /^\d{4}-\d{2}-\d{2}$/.test(sp.w) ? sp.w : today);
  const days = [0, 1, 2, 3, 4, 5].map((i) => addDaysISO(monday, i));
  const supabase = await createClient();
  const [sites, employees, vehicles, asg] = await Promise.all([
    supabase.from("sites").select("id, name, code, status").neq("status", "closed").order("name"),
    supabase.from("employees").select("id, full_name, job_title, active").eq("active", true).order("full_name"),
    supabase.from("vehicles").select("id, name, plate, active").eq("active", true).order("name"),
    supabase.from("assignments").select("id, site_id, work_date, employee_id, vehicle_id, notes").gte("work_date", days[0]).lte("work_date", days[5]),
  ]);
  if (sites.error || asg.error) return <Alert tone="red">Impossibile caricare il planning. Ricarica la pagina.</Alert>;

  // Cantieri con assegnazioni nella settimana anche se chiusi nel frattempo
  const siteList = [...(sites.data ?? [])];
  const missing = [...new Set((asg.data ?? []).map((a) => a.site_id))].filter((id) => !siteList.some((x) => x.id === id));
  if (missing.length) {
    const { data } = await supabase.from("sites").select("id, name, code, status").in("id", missing);
    siteList.push(...(data ?? []));
  }

  return (
    <>
      <PrintStyles landscape />
      <PlanningGrid
        companyName={s.company.name}
        monday={monday}
        days={days}
        today={today}
        sites={siteList.map((x) => ({ id: x.id, name: x.name, code: x.code, status: x.status }))}
        employees={(employees.data ?? []).map((e) => ({ id: e.id, name: e.full_name, sub: e.job_title }))}
        vehicles={(vehicles.data ?? []).map((v) => ({ id: v.id, name: v.name, sub: v.plate }))}
        assignments={asg.data ?? []}
      />
    </>
  );
}
