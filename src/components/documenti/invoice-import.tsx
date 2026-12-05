"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileUp, Link2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { looksLikeP7m, P7M_HELP, parseFatturaPA, FatturaPAError } from "@/lib/fatturapa/parse";
import { discardInvoiceFile, importInvoice, previewInvoiceFile, type InvoicePreview } from "@/app/app/documenti/actions";
import { Alert, Badge, Button, Card, Field, Select, Table, Td, Th } from "@/components/ui";
import { COST_CATEGORIES, COST_CATEGORY_LABEL } from "@/lib/labels";
import { fmtDate, fmtEur2, fmtNum } from "@/lib/format";

type SiteOpt = { id: string; name: string };
type PhaseOpt = { id: string; site_id: string; name: string };
type Item = { key: string; fileName: string; path?: string; error?: string; loading: boolean; previews?: InvoicePreview[] };

export function InvoiceImport({ companyId, sites, phases }: { companyId: string; sites: SiteOpt[]; phases: PhaseOpt[] }) {
  const [items, setItems] = useState<Item[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const patch = (key: string, p: Partial<Item>) => setItems((xs) => xs.map((x) => (x.key === key ? { ...x, ...p } : x)));

  async function handleFiles(files: FileList | null) {
    if (!files) return;
    const supabase = createClient();
    for (const file of Array.from(files)) {
      const key = crypto.randomUUID();
      setItems((xs) => [{ key, fileName: file.name, loading: true }, ...xs]);
      try {
        if (/\.zip$/i.test(file.name)) throw new FatturaPAError("Gli archivi ZIP non sono supportati: estrai i file XML e caricali (puoi selezionarne più di uno).");
        if (looksLikeP7m(new Uint8Array(await file.slice(0, 4).arrayBuffer()), file.name)) throw new FatturaPAError(P7M_HELP);
        const text = await file.text();
        parseFatturaPA(text); // controllo immediato, prima di caricare
        const path = `${companyId}/invoices/${crypto.randomUUID()}.xml`;
        const { error } = await supabase.storage.from("files").upload(path, file, { contentType: "application/xml", upsert: false });
        if (error) throw new Error("Caricamento non riuscito");
        const res = await previewInvoiceFile(path);
        if (!res.ok) throw new Error(res.error);
        patch(key, { loading: false, path, previews: res.data });
      } catch (e) {
        patch(key, { loading: false, error: e instanceof Error ? e.message : "File non leggibile" });
      }
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  async function remove(item: Item) {
    setItems((xs) => xs.filter((x) => x.key !== item.key));
    if (item.path) await discardInvoiceFile(item.path); // rimosso solo se non registrato
  }

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-semibold text-ink-900">Importa fatture elettroniche</p>
            <p className="mt-1 max-w-2xl text-sm text-ink-500">
              Carica uno o più file XML FatturaPA (dal Cassetto fiscale o dal tuo intermediario). Il costo viene assegnato al cantiere e i DDT
              già registrati con lo stesso numero vengono collegati, così non si conta due volte.
            </p>
          </div>
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-semibold text-white hover:bg-brand-600">
            <FileUp className="h-4 w-4" aria-hidden /> Carica XML
            <input ref={inputRef} type="file" accept=".xml,.p7m,.zip,text/xml,application/xml" multiple className="sr-only" onChange={(e) => handleFiles(e.target.files)} />
          </label>
        </div>
      </Card>

      {items.map((item) => (
        <Card key={item.key}>
          <div className="flex items-center justify-between gap-3 border-b border-ink-100 px-5 py-3">
            <p className="truncate text-sm font-semibold text-ink-900">{item.fileName}</p>
            <Button variant="ghost" size="sm" onClick={() => remove(item)} aria-label="Chiudi">
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="space-y-4 p-5">
            {item.loading && <p className="text-sm text-ink-500">Lettura in corso…</p>}
            {item.error && <Alert tone="red">{item.error}</Alert>}
            {item.previews?.map((p) => (
              <InvoiceCard key={p.index} path={item.path!} preview={p} sites={sites} phases={phases} />
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}

function InvoiceCard({ path, preview, sites, phases }: { path: string; preview: InvoicePreview; sites: SiteOpt[]; phases: PhaseOpt[] }) {
  const router = useRouter();
  const f = preview.invoice;
  const [siteId, setSiteId] = useState(preview.suggestedSiteId ?? "");
  const [phaseId, setPhaseId] = useState("");
  const [category, setCategory] = useState(preview.suggestedCategory);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ linked: number; supplierCreated: boolean } | null>(null);
  const [showLines, setShowLines] = useState(false);
  const sitePhases = phases.filter((p) => p.site_id === siteId);

  async function save() {
    setBusy(true);
    setError(null);
    const res = await importInvoice({
      path, index: preview.index, site_id: siteId, phase_id: phaseId || null, category: category as (typeof COST_CATEGORIES)[number],
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setDone(res.data);
    router.refresh();
  }

  return (
    <div className="rounded-lg ring-1 ring-ink-200">
      <div className="flex flex-wrap items-start justify-between gap-4 p-4">
        <div>
          <p className="font-semibold text-ink-900">
            {f.supplier.name} {f.is_credit_note && <Badge tone="amber">Nota di credito</Badge>}
          </p>
          <p className="text-sm text-ink-500">
            P.IVA {f.supplier.vat ?? "–"} · Fattura n. <span className="font-medium text-ink-800">{f.number}</span> del {fmtDate(f.date)}
          </p>
          <p className="mt-1 text-xs text-ink-500">
            {preview.supplier ? `Fornitore in anagrafica: ${preview.supplier.name}` : "Fornitore nuovo: verrà aggiunto all'anagrafica"}
          </p>
        </div>
        <div className="text-right">
          <p className="tabular text-xl font-bold text-ink-900">{fmtEur2(f.taxable)}</p>
          <p className="text-xs text-ink-500">imponibile · IVA {fmtEur2(f.vat)}{f.total != null && ` · totale ${fmtEur2(f.total)}`}</p>
        </div>
      </div>

      <div className="border-t border-ink-100 px-4 py-3 text-sm">
        {f.ddt.length === 0 ? (
          <p className="text-ink-500">La fattura non cita DDT.</p>
        ) : (
          <p className="text-ink-700">
            <Link2 className="mr-1 inline h-4 w-4 text-ink-400" aria-hidden />
            DDT citati: {f.ddt.map((d) => d.number).join(", ")} · trovati in archivio: <strong>{preview.ddts.length}</strong>
            {preview.ddts.length > 0 && (
              <span className="text-ink-500"> ({preview.ddts.map((d) => `${d.doc_number} del ${fmtDate(d.doc_date)}`).join("; ")})</span>
            )}
          </p>
        )}
        <button type="button" className="mt-2 text-xs font-medium text-brand-700 hover:underline" onClick={() => setShowLines((v) => !v)}>
          {showLines ? "Nascondi righe" : `Mostra ${f.lines.length} righe`}
        </button>
        {showLines && (
          <div className="mt-2">
            <Table>
              <thead>
                <tr><Th>Descrizione</Th><Th className="text-right">Q.tà</Th><Th>U.m.</Th><Th className="text-right">Prezzo</Th><Th className="text-right">Importo</Th></tr>
              </thead>
              <tbody>
                {f.lines.map((l, i) => (
                  <tr key={i}>
                    <Td>{l.description}</Td>
                    <Td className="text-right">{fmtNum(l.quantity)}</Td>
                    <Td>{l.unit ?? ""}</Td>
                    <Td className="text-right">{fmtEur2(l.unit_price)}</Td>
                    <Td className="text-right">{fmtEur2(l.total)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </div>

      <div className="border-t border-ink-100 p-4">
        {preview.duplicateId && !done ? (
          <Alert tone="amber">Questa fattura è già stata registrata: non verrà importata di nuovo.</Alert>
        ) : done ? (
          <Alert tone="green">
            <CheckCircle2 className="mr-1 inline h-4 w-4" aria-hidden />
            Fattura registrata come costo validato.{" "}
            {done.linked > 0 ? `Collegati ${done.linked} DDT: il loro importo non viene più conteggiato a parte.` : "Nessun DDT collegato."}
            {done.supplierCreated && " Fornitore aggiunto all'anagrafica."}
          </Alert>
        ) : (
          <div className="grid gap-3 sm:grid-cols-4 sm:items-end">
            <Field label="Cantiere" hint={preview.suggestedSiteId ? "Suggerito dai DDT collegati" : undefined}>
              <Select value={siteId} onChange={(e) => { setSiteId(e.target.value); setPhaseId(""); }}>
                <option value="">Scegli…</option>
                {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
            <Field label="Categoria di costo">
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {COST_CATEGORIES.map((c) => <option key={c} value={c}>{COST_CATEGORY_LABEL[c]}</option>)}
              </Select>
            </Field>
            <Field label="Fase (facoltativa)">
              <Select value={phaseId} onChange={(e) => setPhaseId(e.target.value)} disabled={!siteId || sitePhases.length === 0}>
                <option value="">Nessuna</option>
                {sitePhases.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </Field>
            <Button onClick={save} disabled={busy || !siteId}>{busy ? "Registrazione…" : "Registra fattura"}</Button>
            {error && <div className="sm:col-span-4"><Alert tone="red">{error}</Alert></div>}
          </div>
        )}
      </div>
    </div>
  );
}
