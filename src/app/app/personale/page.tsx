import { Suspense } from "react";
import type { Metadata } from "next";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/format";
import { Alert } from "@/components/ui";
import { PageSkeleton } from "@/components/ufficio/skeleton";
import { companyUsers, monthLabel, monthRange } from "@/components/ufficio/queries";
import { StaffManager, type StaffRow } from "@/components/ufficio/staff-manager";

export const metadata: Metadata = { title: "Personale" };

export default function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton title="Personale" />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const s = await requireOffice();
  const sp = await searchParams;
  const supabase = await createClient();
  const today = todayISO();
  const { from, to } = monthRange(today);
  const [emps, rates, profiles, users, ts, sites] = await Promise.all([
    supabase.from("employees").select("id, full_name, job_title, phone, active, profile_id").order("active", { ascending: false }).order("full_name"),
    supabase.from("cost_rates").select("id, employee_id, vehicle_id, hourly_cost, valid_from").not("employee_id", "is", null).order("valid_from", { ascending: false }),
    supabase.from("profiles").select("id, full_name, role, active"),
    companyUsers(supabase),
    supabase.from("timesheets").select("employee_id, site_id, hours, status").gte("work_date", from).lte("work_date", to).neq("status", "rejected"),
    supabase.from("sites").select("id, name, code"),
  ]);
  if (emps.error) return <Alert tone="red">Impossibile caricare il personale. Ricarica la pagina.</Alert>;

  const prof = new Map((profiles.data ?? []).map((p) => [p.id, p]));
  const login = new Map(users.map((u) => [u.id, u]));
  const siteName = new Map((sites.data ?? []).map((x) => [x.id, x.code ? `${x.code} · ${x.name}` : x.name]));

  const rows: StaffRow[] = (emps.data ?? []).map((e) => {
    const r = (rates.data ?? []).filter((x) => x.employee_id === e.id);
    const current = r.find((x) => x.valid_from <= today) ?? null;
    const p = e.profile_id ? prof.get(e.profile_id) : undefined;
    const u = e.profile_id ? login.get(e.profile_id) : undefined;
    const hours = new Map<string, { approved: number; pending: number }>();
    for (const t of (ts.data ?? []).filter((x) => x.employee_id === e.id)) {
      const h = hours.get(t.site_id) ?? { approved: 0, pending: 0 };
      if (t.status === "approved") h.approved += Number(t.hours ?? 0);
      else h.pending += Number(t.hours ?? 0);
      hours.set(t.site_id, h);
    }
    return {
      id: e.id,
      full_name: e.full_name,
      job_title: e.job_title,
      phone: e.phone,
      active: e.active,
      rates: r.map((x) => ({ id: x.id, hourly_cost: Number(x.hourly_cost), valid_from: x.valid_from })),
      currentCost: current ? Number(current.hourly_cost) : null,
      account: p ? { profileId: p.id, role: p.role, active: p.active, login: u?.login ?? null, lastSignIn: u?.last_sign_in_at ?? null } : null,
      monthHours: [...hours.entries()].map(([site, h]) => ({ site: siteName.get(site) ?? "Cantiere", ...h })).sort((a, b) => b.approved + b.pending - a.approved - a.pending),
    };
  });

  return (
    <StaffManager
      rows={rows}
      isAdmin={s.isAdmin}
      myProfileId={s.userId}
      companyName={s.company.name}
      monthLabel={monthLabel(today)}
      today={today}
      openId={sp.id ?? null}
    />
  );
}
