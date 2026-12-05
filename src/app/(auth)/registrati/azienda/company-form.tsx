"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Alert, Button, Field, Input } from "@/components/ui";

export function CompanyForm({ defaultCompany, defaultName }: { defaultCompany: string; defaultName: string }) {
  const router = useRouter();
  const [company, setCompany] = useState(defaultCompany);
  const [name, setName] = useState(defaultName);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await createClient().rpc("create_company", { p_company_name: company.trim(), p_full_name: name.trim() });
    if (error) { setLoading(false); return setError(error.message); }
    router.replace("/app/benvenuto");
    router.refresh();
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert tone="red">{error}</Alert>}
      <Field label="Ragione sociale"><Input required value={company} onChange={(e) => setCompany(e.target.value)} /></Field>
      <Field label="Il tuo nome"><Input required value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Button type="submit" size="lg" className="w-full" disabled={loading}>Attiva la prova gratuita</Button>
    </form>
  );
}
