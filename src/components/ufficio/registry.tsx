"use client";
import { useState } from "react";
import { Boxes, Building2, Pencil, Plus, Search, Star, Trash2, Truck } from "lucide-react";
import { Alert, Button, Card, EmptyState, Field, Input, Select, Table, Td, Th } from "@/components/ui";
import { fmtEur, fmtEur2 } from "@/lib/format";
import { deleteClient, deleteMaterial, deleteSupplier, saveClient, saveMaterial, saveSupplier, toggleFavorite } from "@/app/app/anagrafiche/actions";
import { ActionForm } from "./action-form";
import { ConfirmAction } from "./confirm-action";
import { Modal } from "./modal";

export const SUPPLIER_CATEGORIES: Record<string, string> = {
  materiali: "Materiali", noli: "Noli", carburante: "Carburante", subappalto: "Subappalto", discarica: "Discarica e conferimenti", servizi: "Servizi", altro: "Altro",
};
const UNITS = ["pz", "m", "m2", "m3", "t", "kg", "q", "l", "sacchi", "bancali", "ore", "viaggi"];

function useEditor<T>() {
  const [editing, setEditing] = useState<T | "new" | null>(null);
  return { editing, open: (x: T | "new") => setEditing(x), close: () => setEditing(null) };
}

function Toolbar({ q, setQ, onNew, label, placeholder }: { q: string; setQ: (s: string) => void; onNew: () => void; label: string; placeholder: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <div className="relative min-w-60 flex-1 sm:max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="pl-9" />
      </div>
      <Button className="ml-auto" onClick={onNew}><Plus className="h-4 w-4" /> {label}</Button>
    </div>
  );
}

const has = (q: string, ...v: (string | null | undefined)[]) => !q || v.some((x) => x?.toLowerCase().includes(q.toLowerCase()));

/* ---------------- Fornitori ---------------- */
type Supplier = { id: string; name: string; vat_number: string | null; category: string | null; email: string | null; phone: string | null; total: number };

export function SuppliersRegistry({ rows, year }: { rows: Supplier[]; year: string }) {
  const [q, setQ] = useState("");
  const ed = useEditor<Supplier>();
  const list = rows.filter((r) => has(q, r.name, r.vat_number, r.category));
  const cur = ed.editing === "new" ? null : ed.editing;
  return (
    <>
      <Toolbar q={q} setQ={setQ} onNew={() => ed.open("new")} label="Nuovo fornitore" placeholder="Cerca per nome, P.IVA o categoria" />
      {rows.length === 0 ? (
        <EmptyState icon={<Truck className="h-8 w-8" />} title="Nessun fornitore" text="I fornitori servono per collegare DDT e fatture. Puoi aggiungerli anche durante la validazione delle spese." action={<Button onClick={() => ed.open("new")}>Aggiungi fornitore</Button>} />
      ) : (
        <Card>
          <Table>
            <thead><tr><Th>Fornitore</Th><Th>P.IVA</Th><Th>Categoria</Th><Th>Contatti</Th><Th className="text-right">Spese {year}</Th><Th className="text-right">Azioni</Th></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <Td className="font-medium text-ink-900">{r.name}</Td>
                  <Td className="font-mono text-xs">{r.vat_number ?? "–"}</Td>
                  <Td className="text-ink-600">{r.category ? SUPPLIER_CATEGORIES[r.category] ?? r.category : "–"}</Td>
                  <Td className="text-xs text-ink-600">{r.email && <a className="block hover:underline" href={`mailto:${r.email}`}>{r.email}</a>}{r.phone && <a className="block hover:underline" href={`tel:${r.phone}`}>{r.phone}</a>}{!r.email && !r.phone && "–"}</Td>
                  <Td className="text-right font-medium">{r.total ? fmtEur(r.total) : "–"}</Td>
                  <Td className="whitespace-nowrap text-right">
                    <Button variant="ghost" size="sm" onClick={() => ed.open(r)} title="Modifica"><Pencil className="h-4 w-4" /></Button>
                    <ConfirmAction action={() => deleteSupplier(r.id)} confirm={`Eliminare ${r.name}? I documenti già registrati restano con il nome scritto.`} title="Elimina"><Trash2 className="h-4 w-4 text-ink-400" /></ConfirmAction>
                  </Td>
                </tr>
              ))}
              {!list.length && <tr><Td colSpan={6} className="text-center text-ink-500">Nessun risultato per &quot;{q}&quot;.</Td></tr>}
            </tbody>
          </Table>
        </Card>
      )}
      <p className="mt-3 text-xs text-ink-500">Le spese dell&apos;anno sommano gli imponibili di DDT, fatture e scontrini non respinti (i DDT già collegati a una fattura non si contano due volte).</p>
      <Modal open={ed.editing != null} onClose={ed.close} title={cur ? "Modifica fornitore" : "Nuovo fornitore"}>
        <ActionForm key={cur?.id ?? "new"} action={saveSupplier} submitLabel="Salva" onDone={ed.close}>
          {cur && <input type="hidden" name="id" value={cur.id} />}
          <Field label="Ragione sociale"><Input name="name" defaultValue={cur?.name} required autoFocus /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Partita IVA"><Input name="vat_number" defaultValue={cur?.vat_number ?? ""} /></Field>
            <Field label="Categoria">
              <Select name="category" defaultValue={cur?.category ?? ""}>
                <option value="">–</option>
                {Object.entries(SUPPLIER_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Field>
            <Field label="Email"><Input name="email" type="email" defaultValue={cur?.email ?? ""} /></Field>
            <Field label="Telefono"><Input name="phone" type="tel" defaultValue={cur?.phone ?? ""} /></Field>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}

/* ---------------- Clienti ---------------- */
type Client = { id: string; name: string; vat_number: string | null; email: string | null; phone: string | null; address: string | null; sites: number };

export function ClientsRegistry({ rows }: { rows: Client[] }) {
  const [q, setQ] = useState("");
  const ed = useEditor<Client>();
  const list = rows.filter((r) => has(q, r.name, r.vat_number, r.address));
  const cur = ed.editing === "new" ? null : ed.editing;
  return (
    <>
      <Toolbar q={q} setQ={setQ} onNew={() => ed.open("new")} label="Nuovo cliente" placeholder="Cerca per nome, P.IVA o indirizzo" />
      {rows.length === 0 ? (
        <EmptyState icon={<Building2 className="h-8 w-8" />} title="Nessun cliente" text="Comuni, privati, general contractor: collegali ai cantieri per ritrovare lavori e SAL per committente." action={<Button onClick={() => ed.open("new")}>Aggiungi cliente</Button>} />
      ) : (
        <Card>
          <Table>
            <thead><tr><Th>Cliente</Th><Th>P.IVA / C.F.</Th><Th>Indirizzo</Th><Th>Contatti</Th><Th className="text-right">Cantieri</Th><Th className="text-right">Azioni</Th></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <Td className="font-medium text-ink-900">{r.name}</Td>
                  <Td className="font-mono text-xs">{r.vat_number ?? "–"}</Td>
                  <Td className="text-ink-600">{r.address ?? "–"}</Td>
                  <Td className="text-xs text-ink-600">{r.email && <a className="block hover:underline" href={`mailto:${r.email}`}>{r.email}</a>}{r.phone && <span className="block">{r.phone}</span>}{!r.email && !r.phone && "–"}</Td>
                  <Td className="text-right">{r.sites || "–"}</Td>
                  <Td className="whitespace-nowrap text-right">
                    <Button variant="ghost" size="sm" onClick={() => ed.open(r)} title="Modifica"><Pencil className="h-4 w-4" /></Button>
                    <ConfirmAction action={() => deleteClient(r.id)} confirm={r.sites ? `${r.name} è collegato a ${r.sites} cantieri: eliminandolo i cantieri resteranno senza cliente. Continuare?` : `Eliminare ${r.name}?`} title="Elimina"><Trash2 className="h-4 w-4 text-ink-400" /></ConfirmAction>
                  </Td>
                </tr>
              ))}
              {!list.length && <tr><Td colSpan={6} className="text-center text-ink-500">Nessun risultato per &quot;{q}&quot;.</Td></tr>}
            </tbody>
          </Table>
        </Card>
      )}
      <Modal open={ed.editing != null} onClose={ed.close} title={cur ? "Modifica cliente" : "Nuovo cliente"}>
        <ActionForm key={cur?.id ?? "new"} action={saveClient} submitLabel="Salva" onDone={ed.close}>
          {cur && <input type="hidden" name="id" value={cur.id} />}
          <Field label="Nome o ragione sociale"><Input name="name" defaultValue={cur?.name} required autoFocus /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="P.IVA o codice fiscale"><Input name="vat_number" defaultValue={cur?.vat_number ?? ""} /></Field>
            <Field label="Telefono"><Input name="phone" type="tel" defaultValue={cur?.phone ?? ""} /></Field>
          </div>
          <Field label="Email o PEC"><Input name="email" type="email" defaultValue={cur?.email ?? ""} /></Field>
          <Field label="Indirizzo"><Input name="address" defaultValue={cur?.address ?? ""} /></Field>
        </ActionForm>
      </Modal>
    </>
  );
}

/* ---------------- Materiali ---------------- */
type Material = { id: string; name: string; unit: string; default_price: number | null; favorite: boolean };

export function MaterialsRegistry({ rows }: { rows: Material[] }) {
  const [q, setQ] = useState("");
  const ed = useEditor<Material>();
  const list = rows.filter((r) => has(q, r.name));
  const cur = ed.editing === "new" ? null : ed.editing;
  const favs = rows.filter((r) => r.favorite).length;
  return (
    <>
      <div className="mb-4">
        <Alert tone="neutral">
          <Star className="mr-1 inline h-4 w-4 fill-brand-500 text-brand-500" /> I materiali <strong>preferiti</strong> compaiono come pulsanti rapidi nell&apos;app di cantiere: l&apos;operaio registra &quot;10 m3 di misto stabilizzato&quot; con due tocchi. Tieni preferiti i 6-10 materiali che usate più spesso ({favs} ora).
        </Alert>
      </div>
      <Toolbar q={q} setQ={setQ} onNew={() => ed.open("new")} label="Nuovo materiale" placeholder="Cerca materiale" />
      {rows.length === 0 ? (
        <EmptyState icon={<Boxes className="h-8 w-8" />} title="Listino vuoto" text="Inserisci i materiali che usate di più (misto, tubi, calcestruzzo, sabbia…) con unità di misura e prezzo: il costo dei consumi si calcola da solo." action={<Button onClick={() => ed.open("new")}>Aggiungi materiale</Button>} />
      ) : (
        <Card>
          <Table>
            <thead><tr><Th className="w-10">Pref.</Th><Th>Materiale</Th><Th>Unità</Th><Th className="text-right">Prezzo di listino</Th><Th className="text-right">Azioni</Th></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <Td>
                    <ConfirmAction action={() => toggleFavorite(r.id, !r.favorite)} title={r.favorite ? "Togli dai preferiti" : "Aggiungi ai preferiti"} className="px-1.5">
                      <Star className={r.favorite ? "h-4 w-4 fill-brand-500 text-brand-500" : "h-4 w-4 text-ink-300"} />
                    </ConfirmAction>
                  </Td>
                  <Td className="font-medium text-ink-900">{r.name}</Td>
                  <Td>{r.unit}</Td>
                  <Td className="text-right">{r.default_price != null ? `${fmtEur2(r.default_price)} / ${r.unit}` : <span className="text-amber-700">senza prezzo</span>}</Td>
                  <Td className="whitespace-nowrap text-right">
                    <Button variant="ghost" size="sm" onClick={() => ed.open(r)} title="Modifica"><Pencil className="h-4 w-4" /></Button>
                    <ConfirmAction action={() => deleteMaterial(r.id)} confirm={`Eliminare ${r.name} dal listino?`} title="Elimina"><Trash2 className="h-4 w-4 text-ink-400" /></ConfirmAction>
                  </Td>
                </tr>
              ))}
              {!list.length && <tr><Td colSpan={5} className="text-center text-ink-500">Nessun risultato per &quot;{q}&quot;.</Td></tr>}
            </tbody>
          </Table>
        </Card>
      )}
      <Modal open={ed.editing != null} onClose={ed.close} title={cur ? "Modifica materiale" : "Nuovo materiale"}>
        <ActionForm key={cur?.id ?? "new"} action={saveMaterial} submitLabel="Salva" onDone={ed.close}>
          {cur && <input type="hidden" name="id" value={cur.id} />}
          <Field label="Nome"><Input name="name" defaultValue={cur?.name} required autoFocus placeholder="Es. Misto granulare stabilizzato" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Unità di misura">
              <Select name="unit" defaultValue={cur?.unit ?? "m3"}>
                {[...new Set([...(cur ? [cur.unit] : []), ...UNITS])].map((u) => <option key={u} value={u}>{u}</option>)}
              </Select>
            </Field>
            <Field label="Prezzo di listino €" hint="Per unità, IVA esclusa"><Input name="default_price" type="number" step="0.01" min="0" defaultValue={cur?.default_price ?? ""} /></Field>
          </div>
          <label className="flex items-start gap-2 text-sm text-ink-700">
            <input type="checkbox" name="favorite" defaultChecked={cur?.favorite ?? true} className="mt-0.5 h-4 w-4 accent-brand-500" />
            <span>Preferito: mostralo come pulsante rapido agli operai nell&apos;app di cantiere</span>
          </label>
        </ActionForm>
      </Modal>
    </>
  );
}
