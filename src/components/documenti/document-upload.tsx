"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Trash2, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { createDocument, deleteDocument, documentDownloadUrl } from "@/app/app/documenti/actions";
import { Alert, Button, Card, Field, Input, Select } from "@/components/ui";
import { DOCUMENT_CATEGORIES, DOCUMENT_CATEGORY_LABEL, type DocumentCategory } from "./labels";

const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp";
const MAX = 20 * 1024 * 1024;

export function DocumentUpload({ companyId, sites, defaultSiteId }: { companyId: string; sites: { id: string; name: string }[]; defaultSiteId?: string }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<DocumentCategory>("altro");
  const [siteId, setSiteId] = useState(defaultSiteId ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "red" | "green"; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    if (file.size > MAX) return setMsg({ tone: "red", text: "File troppo grande (massimo 20 MB)" });
    setBusy(true);
    setMsg(null);
    const ext = (file.name.split(".").pop() ?? "pdf").toLowerCase().replace("jpeg", "jpg");
    const path = `${companyId}/documents/${crypto.randomUUID()}.${ext}`;
    const { error } = await createClient().storage.from("files").upload(path, file, { contentType: file.type || undefined });
    if (error) {
      setBusy(false);
      return setMsg({ tone: "red", text: "Caricamento non riuscito: usa PDF o immagini JPG/PNG" });
    }
    const res = await createDocument({ name: name.trim() || file.name, category, site_id: siteId || null, path });
    setBusy(false);
    if (!res.ok) return setMsg({ tone: "red", text: res.error });
    setMsg({ tone: "green", text: "Documento archiviato" });
    setFile(null);
    setName("");
    (e.target as HTMLFormElement).reset();
    router.refresh();
  }

  return (
    <Card className="p-5">
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-5 md:items-end">
        <Field label="File (PDF o immagine)" className="md:col-span-2">
          <Input type="file" accept={ACCEPT} required className="pt-1.5" onChange={(e) => { const f = e.target.files?.[0] ?? null; setFile(f); if (f && !name) setName(f.name.replace(/\.[^.]+$/, "")); }} />
        </Field>
        <Field label="Nome">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Es. DURC aprile 2026" maxLength={200} />
        </Field>
        <Field label="Categoria">
          <Select value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)}>
            {DOCUMENT_CATEGORIES.map((c) => <option key={c} value={c}>{DOCUMENT_CATEGORY_LABEL[c]}</option>)}
          </Select>
        </Field>
        <Field label="Riferito a">
          <Select value={siteId} onChange={(e) => setSiteId(e.target.value)}>
            <option value="">Azienda</option>
            {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
        <div className="md:col-span-5 flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={busy || !file}><Upload className="h-4 w-4" aria-hidden />{busy ? "Caricamento…" : "Archivia documento"}</Button>
          {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        </div>
      </form>
    </Card>
  );
}

export function DocumentActions({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    const res = await documentDownloadUrl(id);
    setBusy(false);
    if (res.ok) window.open(res.data, "_blank", "noopener");
    else alert(res.error);
  }
  async function remove() {
    if (!confirm(`Eliminare definitivamente "${name}"?`)) return;
    setBusy(true);
    const res = await deleteDocument(id);
    setBusy(false);
    if (!res.ok) alert(res.error);
    router.refresh();
  }
  return (
    <div className="flex justify-end gap-1">
      <Button variant="ghost" size="sm" onClick={download} disabled={busy} aria-label="Scarica"><Download className="h-4 w-4" />Scarica</Button>
      <Button variant="ghost" size="sm" onClick={remove} disabled={busy} aria-label="Elimina"><Trash2 className="h-4 w-4 text-bad" /></Button>
    </div>
  );
}
