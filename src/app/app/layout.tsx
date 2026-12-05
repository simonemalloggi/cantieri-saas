import { Suspense } from "react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/shell/sidebar";
import { addDaysISO, todayISO } from "@/lib/format";

export default function OfficeLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <OfficeShell>{children}</OfficeShell>
    </Suspense>
  );
}

function ShellFallback() {
  return (
    <div className="min-h-dvh">
      <div className="fixed inset-y-0 left-0 hidden w-64 bg-ink-900 lg:block" />
      <div className="h-14 bg-ink-900 lg:hidden" />
    </div>
  );
}

async function OfficeShell({ children }: { children: React.ReactNode }) {
  const s = await requireOffice();
  const supabase = await createClient();
  const soon = addDaysISO(todayISO(), 15);
  const [p1, p2, p3, p4, d] = await Promise.all([
    supabase.from("timesheets").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("expenses").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("equipment_usage").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("material_usage").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("deadlines").select("id", { count: "exact", head: true }).eq("done", false).lte("due_date", soon),
  ]);
  const pending = (p1.count ?? 0) + (p2.count ?? 0) + (p3.count ?? 0) + (p4.count ?? 0);
  const trialDaysLeft =
    s.company.plan === "trial" && s.company.trial_ends_at
      ? Math.max(0, Math.ceil((new Date(s.company.trial_ends_at).getTime() - new Date(todayISO() + "T00:00:00").getTime()) / 86400000))
      : null;

  return (
    <div className="min-h-dvh">
      <Sidebar
        companyName={s.company.name}
        userName={s.profile.full_name}
        role={s.role}
        badges={{ pending, deadlines: d.count ?? 0 }}
        trialDaysLeft={trialDaysLeft}
      />
      <main className="lg:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}
