import { renderToBuffer } from "@react-pdf/renderer";
import { apiGuard, jsonError, OFFICE_ROLES } from "@/app/api/_lib/guard";
import { SiteReportDocument } from "@/lib/pdf/site-report-document";
import type { SiteKpis } from "@/lib/kpi";

/** Report interno di cantiere (PDF per la direzione: contiene costi e margini). */
export async function GET(_request: Request, { params }: { params: Promise<{ siteId: string }> }) {
  const ctx = await apiGuard(OFFICE_ROLES);
  if (ctx instanceof Response) return ctx;
  const { siteId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(siteId)) return jsonError("Cantiere non trovato", 404);
  const sb = ctx.supabase;

  const { data: site } = await sb.from("sites").select("id, name, address, client_id").eq("id", siteId).maybeSingle();
  if (!site) return jsonError("Cantiere non trovato", 404);
  const [kpiRes, { data: client }, { data: sals }] = await Promise.all([
    sb.rpc("site_kpis", { p_site: siteId }),
    site.client_id ? sb.from("clients").select("name").eq("id", site.client_id).maybeSingle() : Promise.resolve({ data: null }),
    sb.from("sal_reports").select("number, kind, created_at, amount").eq("site_id", siteId).order("created_at"),
  ]);
  if (kpiRes.error || !kpiRes.data) return jsonError("Indicatori non disponibili", 500);

  try {
    const buffer = await renderToBuffer(
      <SiteReportDocument
        companyName={ctx.session.company.name}
        clientName={client?.name ?? null}
        address={site.address}
        kpis={kpiRes.data as unknown as SiteKpis}
        sals={sals ?? []}
        generatedAt={new Date().toISOString()}
      />,
    );
    const slug = site.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
    return new Response(new Uint8Array(buffer), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="report-interno_${slug}.pdf"`, "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    console.error("PDF report cantiere", e);
    return jsonError("Generazione PDF non riuscita", 500);
  }
}
