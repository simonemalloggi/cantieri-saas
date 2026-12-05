"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Alert, Button, Field, Input } from "@/components/ui";

export function SignupForm() {
  const router = useRouter();
  const [form, setForm] = useState({ company: "", name: "", email: "", password: "", accept: false });
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (form.password.length < 8) return setError("La password deve avere almeno 8 caratteri.");
    if (!form.accept) return setError("Per continuare accetta termini e informativa privacy.");
    setLoading(true);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: form.email.trim().toLowerCase(),
      password: form.password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/registrati/azienda`,
        data: { full_name: form.name.trim(), company_name: form.company.trim() },
      },
    });
    if (error) {
      setLoading(false);
      return setError(error.message.includes("already registered") ? "Questa email è già registrata: accedi." : "Registrazione non riuscita. Riprova.");
    }
    if (data.session) {
      const { error: e2 } = await supabase.rpc("create_company", { p_company_name: form.company.trim(), p_full_name: form.name.trim() });
      if (e2) { setLoading(false); return setError(e2.message); }
      router.replace("/app/benvenuto");
      router.refresh();
      return;
    }
    setSent(true);
    setLoading(false);
  }

  if (sent) {
    return (
      <Alert tone="green">
        Ti abbiamo inviato un&apos;email a <b>{form.email}</b>. Apri il link per confermare e completare l&apos;attivazione.
      </Alert>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert tone="red">{error}</Alert>}
      <Field label="Ragione sociale impresa"><Input required value={form.company} onChange={set("company")} placeholder="Rossi Scavi srl" /></Field>
      <Field label="Nome e cognome"><Input required value={form.name} onChange={set("name")} autoComplete="name" /></Field>
      <Field label="Email di lavoro"><Input type="email" required value={form.email} onChange={set("email")} autoComplete="email" /></Field>
      <Field label="Password" hint="Almeno 8 caratteri"><Input type="password" required value={form.password} onChange={set("password")} autoComplete="new-password" /></Field>
      <label className="flex items-start gap-2 text-xs text-ink-600">
        <input type="checkbox" className="mt-0.5" checked={form.accept} onChange={set("accept")} />
        <span>Accetto i <a href="/termini" target="_blank" className="underline">termini di servizio</a> e ho letto l&apos;<a href="/privacy" target="_blank" className="underline">informativa privacy</a>.</span>
      </label>
      <Button type="submit" size="lg" className="w-full" disabled={loading}>{loading ? "Creazione in corso…" : "Crea il mio account"}</Button>
    </form>
  );
}
