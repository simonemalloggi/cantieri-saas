import { Suspense } from "react";
import { Trash2, Recycle } from "lucide-react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, fmtEur, fmtEur2, fmtNum, todayISO } from "@/lib/format";
import { Alert, Card, CardHeader, EmptyState, Field, Input, Table, Td, Th } from "@/components/ui";
import { KpiTile, PageSkeleton } from "@/components/cantiere/bits";
import { ActionForm, InlineAction, SubmitButton } from "@/components/cantiere/forms";
import { createWasteAction, deleteWasteAction } from "../../actions";

type P = Promise<{ id: string }>;

export default function WastePage({ params }: { params: P }) {
  return (
    <Suspense fallback={<PageSkeleton rows={2} />}>
      <Waste params={params} />
    </Suspense>
  );
}

async function Waste({ params }: { params: P }) {
  await requireOffice();
  const { id } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase.from("waste_transfers").select("*").eq("site_id", id).order("transfer_date", { ascending: false });
  if (error) return <Alert tone="red">Impossibile caricare i conferimenti. Riprova.</Alert>;
  const rows = data ?? [];
  const tons = rows.reduce((s, r) => s + Number(r.quantity_t ?? 0), 0);
  const trips = rows.reduce((s, r) => s + Number(r.trips ?? 0), 0);
  const cost = rows.reduce((s, r) => s + Number(r.cost ?? 0), 0);
  const byCer = new Map<string, number>();
  for (const r of rows) byCer.set(r.cer_code ?? "—", (byCer.get(r.cer_code ?? "—") ?? 0) + Number(r.quantity_t ?? 0));
  const del = deleteWasteAction.bind(null, id);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile label="Tonnellate conferite" value={fmtNum(tons)} sub={[...byCer.entries()].slice(0, 3).map(([c, t]) => `${c}: ${fmtNum(t)} t`).join(" · ") || "—"} />
        <KpiTile label="Viaggi" value={trips} />
        <KpiTile label="Costo conferimenti" value={fmtEur(cost)} sub="Incluso nei costi del cantiere (categoria Conferimenti)" />
        <KpiTile label="Costo medio" value={tons > 0 ? `${fmtEur2(cost / tons)}/t` : "–"} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Registro conferimenti" subtitle="Terre e rocce, rifiuti da demolizione e altri materiali portati a impianto" />
          {rows.length === 0 ? (
            <div className="p-5"><EmptyState icon={<Recycle size={32} />} title="Nessun conferimento" text="Registra data, codice CER, quantità e numero FIR: il costo entra subito nei conti del cantiere." /></div>
          ) : (
            <Table>
              <thead><tr><Th>Data</Th><Th>CER</Th><Th>Descrizione</Th><Th className="text-right">t</Th><Th className="text-right">Viaggi</Th><Th>Destinazione</Th><Th>FIR</Th><Th className="text-right">Costo</Th><Th /></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <Td className="whitespace-nowrap">{fmtDate(r.transfer_date)}</Td>
                    <Td className="whitespace-nowrap font-mono text-xs">{r.cer_code ?? "—"}</Td>
                    <Td>{r.description ?? "—"}</Td>
                    <Td className="text-right">{fmtNum(r.quantity_t)}</Td>
                    <Td className="text-right">{r.trips ?? "–"}</Td>
                    <Td className="text-ink-600">{r.destination ?? "—"}</Td>
                    <Td className="text-ink-600">{r.fir_number ?? "—"}</Td>
                    <Td className="text-right font-medium">{fmtEur2(r.cost)}</Td>
                    <Td className="text-right">
                      <InlineAction action={del} fields={{ id: r.id }} variant="ghost" confirm="Eliminare questo conferimento?" title="Elimina"><Trash2 size={14} /></InlineAction>
                    </Td>
                  </tr>
                ))}
                <tr className="bg-ink-50/60 font-semibold">
                  <Td colSpan={3}>Totale</Td><Td className="text-right">{fmtNum(tons)}</Td><Td className="text-right">{trips}</Td><Td colSpan={2} />
                  <Td className="text-right">{fmtEur2(cost)}</Td><Td />
                </tr>
              </tbody>
            </Table>
          )}
        </Card>

        <Card className="h-fit">
          <CardHeader title="Nuovo conferimento" />
          <ActionForm action={createWasteAction.bind(null, id)} resetOnSuccess className="space-y-3 p-5">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Data *"><Input type="date" name="transfer_date" required defaultValue={todayISO()} /></Field>
              <Field label="Codice CER"><Input name="cer_code" placeholder="17 05 04" maxLength={12} /></Field>
            </div>
            <Field label="Descrizione"><Input name="description" maxLength={200} placeholder="Terre e rocce da scavo" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tonnellate"><Input name="quantity_t" inputMode="decimal" className="text-right" placeholder="0,00" /></Field>
              <Field label="Viaggi"><Input name="trips" inputMode="numeric" className="text-right" placeholder="0" /></Field>
            </div>
            <Field label="Destinazione / impianto"><Input name="destination" maxLength={200} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="N. FIR"><Input name="fir_number" maxLength={60} /></Field>
              <Field label="Costo (€)"><Input name="cost" inputMode="decimal" className="text-right" placeholder="0,00" /></Field>
            </div>
            <div className="flex justify-end"><SubmitButton>Registra</SubmitButton></div>
          </ActionForm>
        </Card>
      </div>
    </div>
  );
}
