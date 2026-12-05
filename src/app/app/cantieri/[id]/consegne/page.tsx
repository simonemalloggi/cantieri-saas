import { Suspense } from "react";
import { Truck } from "lucide-react";
import { requireOffice } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, todayISO } from "@/lib/format";
import { Alert, Badge, Card, CardHeader, cx, EmptyState, Field, Input, Select, Table, Td, Th } from "@/components/ui";
import { PageSkeleton } from "@/components/cantiere/bits";
import { ActionForm, InlineAction, SubmitButton } from "@/components/cantiere/forms";
import { daysBetween } from "@/components/cantiere/util";
import { createDeliveryAction, setDeliveryStatusAction } from "../../actions";

type P = Promise<{ id: string }>;

export default function DeliveriesPage({ params }: { params: P }) {
  return (
    <Suspense fallback={<PageSkeleton rows={2} />}>
      <Deliveries params={params} />
    </Suspense>
  );
}

async function Deliveries({ params }: { params: P }) {
  await requireOffice();
  const { id } = await params;
  const today = todayISO();
  const supabase = await createClient();
  const [dl, sup] = await Promise.all([
    supabase.from("deliveries").select("*, supplier:suppliers(name)").eq("site_id", id).order("expected_date", { ascending: true, nullsFirst: false }),
    supabase.from("suppliers").select("id, name").order("name"),
  ]);
  if (dl.error) return <Alert tone="red">Impossibile caricare le consegne. Riprova.</Alert>;
  const rows = (dl.data ?? []).map((d) => {
    const late = d.status === "late" || (d.status === "ordered" && !!d.expected_date && d.expected_date < today);
    return { ...d, late };
  });
  const open = rows.filter((r) => r.status === "ordered" || r.status === "late");
  const done = rows.filter((r) => r.status === "delivered" || r.status === "cancelled");
  const setStatus = setDeliveryStatusAction.bind(null, id);

  const table = (list: typeof rows, showActions: boolean) => (
    <Table>
      <thead><tr><Th>Materiale</Th><Th>Fornitore</Th><Th>Prevista</Th><Th>Consegnata</Th><Th>Stato</Th>{showActions && <Th className="text-right">Azioni</Th>}</tr></thead>
      <tbody>
        {list.map((d) => (
          <tr key={d.id} className={cx(d.late && showActions && "bg-red-50/50")}>
            <Td className="font-medium text-ink-900">{d.description}</Td>
            <Td className="text-ink-600">{d.supplier?.name ?? "—"}</Td>
            <Td className="whitespace-nowrap">
              {fmtDate(d.expected_date)}
              {d.late && d.expected_date && showActions && <p className="text-xs font-semibold text-bad">{daysBetween(d.expected_date, today)} gg di ritardo</p>}
            </Td>
            <Td className="whitespace-nowrap">{fmtDate(d.delivered_date)}</Td>
            <Td>
              {d.status === "delivered" ? <Badge tone="green">Consegnato</Badge>
                : d.status === "cancelled" ? <Badge tone="neutral">Annullato</Badge>
                : d.late ? <Badge tone="red">In ritardo</Badge>
                : <Badge tone="blue">Ordinato</Badge>}
            </Td>
            {showActions && (
              <Td className="text-right">
                <div className="flex flex-wrap justify-end gap-1.5">
                  <InlineAction action={setStatus} fields={{ id: d.id, status: "delivered" }}>Consegnato</InlineAction>
                  {d.status !== "late" && <InlineAction action={setStatus} fields={{ id: d.id, status: "late" }} variant="ghost">In ritardo</InlineAction>}
                  <InlineAction action={setStatus} fields={{ id: d.id, status: "cancelled" }} variant="ghost" confirm="Annullare questo ordine?">Annulla</InlineAction>
                </div>
              </Td>
            )}
          </tr>
        ))}
      </tbody>
    </Table>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Card>
          <CardHeader title="Da ricevere" subtitle={open.some((r) => r.late) ? `${open.filter((r) => r.late).length} in ritardo` : "Ordini aperti"} />
          {open.length === 0 ? (
            <div className="p-5"><EmptyState icon={<Truck size={32} />} title="Nessuna consegna in attesa" text="Registra gli ordini ai fornitori per sapere cosa arriva e quando, ed evitare squadre ferme." /></div>
          ) : table(open, true)}
        </Card>
        {done.length > 0 && (
          <Card>
            <CardHeader title="Storico" subtitle="Consegnati e annullati" />
            {table(done, false)}
          </Card>
        )}
      </div>
      <Card className="h-fit">
        <CardHeader title="Nuovo ordine" />
        <ActionForm action={createDeliveryAction.bind(null, id)} resetOnSuccess className="space-y-3 p-5">
          <Field label="Materiale / descrizione *"><Input name="description" required maxLength={300} placeholder="Es. Tubi PVC SN8 Ø400 – 120 m" /></Field>
          <Field label="Fornitore">
            <Select name="supplier_id" defaultValue="">
              <option value="">— Non indicato —</option>
              {(sup.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Field label="Consegna prevista"><Input type="date" name="expected_date" /></Field>
          <div className="flex justify-end"><SubmitButton>Registra ordine</SubmitButton></div>
        </ActionForm>
      </Card>
    </div>
  );
}
