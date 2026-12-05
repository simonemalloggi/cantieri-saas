import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, todayISO } from "@/lib/format";
import { Card, CardHeader, Field, Input, StatusBadge } from "@/components/ui";
import { PageSkeleton } from "@/components/cantiere/bits";
import { getSite } from "@/components/cantiere/data";
import { ActionForm, SubmitButton } from "@/components/cantiere/forms";
import { SiteFields } from "@/components/cantiere/site-fields";
import { deleteSiteAction, setSiteStatusAction, updateSiteAction } from "../../actions";

type P = Promise<{ id: string }>;

export default function SiteSettingsPage({ params }: { params: P }) {
  return (
    <Suspense fallback={<PageSkeleton rows={2} />}>
      <Settings params={params} />
    </Suspense>
  );
}

async function Settings({ params }: { params: P }) {
  await requireOffice();
  const { id } = await params;
  const site = await getSite(id);
  if (!site) notFound();
  const supabase = await createClient();
  const [clients, foremen] = await Promise.all([
    supabase.from("clients").select("id, name").order("name"),
    supabase.from("profiles").select("id, full_name, role").in("role", ["foreman", "admin"]).eq("active", true).order("full_name"),
  ]);
  const status = setSiteStatusAction.bind(null, id);
  const closed = site.status === "closed";

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader title="Dati del cantiere" />
        <ActionForm action={updateSiteAction.bind(null, id)} className="p-5">
          <SiteFields
            clients={(clients.data ?? []).map((c) => ({ id: c.id, name: c.name }))}
            foremen={(foremen.data ?? []).map((p) => ({ id: p.id, name: p.role === "admin" ? `${p.full_name} (titolare)` : p.full_name }))}
            defaults={{
              name: site.name, code: site.code ?? "", client_id: site.client_id ?? "", address: site.address ?? "",
              start_date: site.start_date ?? "", planned_end_date: site.planned_end_date ?? "", foreman_id: site.foreman_id ?? "",
              status: site.status, description: site.description ?? "",
            }}
          />
          <div className="mt-5 flex justify-end"><SubmitButton>Salva modifiche</SubmitButton></div>
        </ActionForm>
      </Card>

      <div className="space-y-6">
        <Card>
          <CardHeader title="Stato del cantiere" action={<StatusBadge status={site.status} />} />
          <div className="space-y-4 p-5 text-sm">
            {closed ? (
              <>
                <p className="text-ink-600">Cantiere chiuso il <b>{fmtDate(site.actual_end_date)}</b>. Resta consultabile e non compare più nel cruscotto.</p>
                <ActionForm action={status}>
                  <input type="hidden" name="status" value="active" />
                  <SubmitButton variant="secondary">Riapri il cantiere</SubmitButton>
                </ActionForm>
              </>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {site.status !== "active" && (
                    <ActionForm action={status}><input type="hidden" name="status" value="active" /><SubmitButton variant="secondary" size="sm">Metti in corso</SubmitButton></ActionForm>
                  )}
                  {site.status !== "suspended" && (
                    <ActionForm action={status}><input type="hidden" name="status" value="suspended" /><SubmitButton variant="secondary" size="sm">Sospendi</SubmitButton></ActionForm>
                  )}
                </div>
                <ActionForm action={status} className="space-y-3 rounded-lg bg-ink-50 p-4">
                  <input type="hidden" name="status" value="closed" />
                  <p className="font-semibold text-ink-900">Chiudi il cantiere</p>
                  <p className="text-xs text-ink-600">Imposta la data di fine lavori effettiva e toglie il cantiere dal cruscotto. Le registrazioni restano consultabili.</p>
                  <Field label="Fine lavori effettiva"><Input type="date" name="actual_end_date" defaultValue={todayISO()} required /></Field>
                  <SubmitButton variant="dark" size="sm">Chiudi cantiere</SubmitButton>
                </ActionForm>
              </>
            )}
          </div>
        </Card>

        <Card className="ring-red-200">
          <CardHeader title={<span className="text-bad">Elimina cantiere</span>} />
          <ActionForm action={deleteSiteAction.bind(null, id)} className="space-y-3 p-5 text-sm">
            <p className="text-ink-600">
              Elimina definitivamente il cantiere con <b>fasi, budget, ore, mezzi, materiali, spese, foto, giornale e SAL</b>. L&apos;operazione non è reversibile: per archiviare usa &ldquo;Chiudi cantiere&rdquo;.
            </p>
            <Field label={<>Per confermare scrivi <b>{site.name}</b></>}>
              <Input name="confirm" autoComplete="off" required />
            </Field>
            <SubmitButton variant="danger" size="sm" pendingText="Eliminazione…">Elimina definitivamente</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </div>
  );
}
