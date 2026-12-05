import { Suspense } from "react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { PageSkeleton } from "@/components/cantiere/bits";
import { suggestSiteCode } from "@/components/cantiere/data";
import { NewSiteWizard } from "@/components/cantiere/new-site-wizard";

export const metadata = { title: "Nuovo cantiere" };

export default function NewSitePage() {
  return (
    <>
      <PageHeader
        back={{ href: "/app/cantieri", label: "Cantieri" }}
        title="Nuovo cantiere"
        subtitle="Tre passaggi: dati, contratto con fasi e budget, conferma. Il budget è ciò che rende utili semafori e previsioni."
      />
      <Suspense fallback={<PageSkeleton rows={1} />}>
        <Wizard />
      </Suspense>
    </>
  );
}

async function Wizard() {
  await requireOffice();
  const supabase = await createClient();
  const [clients, foremen, code] = await Promise.all([
    supabase.from("clients").select("id, name").order("name"),
    supabase.from("profiles").select("id, full_name, role").in("role", ["foreman", "admin"]).eq("active", true).order("full_name"),
    suggestSiteCode(),
  ]);
  const foremanList = (foremen.data ?? []).map((p) => ({ id: p.id, name: p.role === "admin" ? `${p.full_name} (titolare)` : p.full_name }));
  return (
    <NewSiteWizard
      clients={(clients.data ?? []).map((c) => ({ id: c.id, name: c.name }))}
      foremen={foremanList}
      suggestedCode={code}
      defaultForeman={foremanList.length === 1 ? foremanList[0].id : undefined}
    />
  );
}
