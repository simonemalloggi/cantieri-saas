import { renderToBuffer } from "@react-pdf/renderer";
import { apiGuard, jsonError, OFFICE_ROLES } from "@/app/api/_lib/guard";
import { SalDocument } from "@/lib/pdf/sal-document";
import { loadImages } from "@/lib/pdf/images";
import type { SalSnapshot } from "@/lib/pdf/types";

/** PDF del SAL / relazione finale per il committente (nessun dato di costo interno). */
export async function GET(_request: Request, { params }: { params: Promise<{ salId: string }> }) {
  const ctx = await apiGuard(OFFICE_ROLES);
  if (ctx instanceof Response) return ctx;
  const { salId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(salId)) return jsonError("SAL non trovato", 404);

  const { data: sal } = await ctx.supabase.from("sal_reports").select("*").eq("id", salId).maybeSingle();
  if (!sal) return jsonError("SAL non trovato", 404);
  const snap = sal.snapshot as unknown as SalSnapshot | null;
  if (!snap || snap.version !== 1) return jsonError("Dati del SAL mancanti", 422);

  try {
    const images = await loadImages(ctx.supabase, snap.photos);
    const buffer = await renderToBuffer(
      <SalDocument
        kind={sal.kind === "final" ? "final" : "sal"}
        number={sal.number}
        periodFrom={sal.period_from}
        periodTo={sal.period_to}
        notes={sal.notes}
        createdAt={sal.created_at}
        snap={snap}
        photos={snap.photos.map((p, i) => ({ caption: p.caption, taken_at: p.taken_at, image: images[i] }))}
      />,
    );
    const slug = snap.site.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
    const name = sal.kind === "final" ? `relazione-finale_${slug}.pdf` : `SAL-${sal.number}_${slug}.pdf`;
    return new Response(new Uint8Array(buffer), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}"`, "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    console.error("PDF SAL", e);
    return jsonError("Generazione PDF non riuscita", 500);
  }
}
