"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Alert, Button, Field, Input } from "@/components/ui";

export function LoginForm({ next, initialError, user }: { next?: string; initialError?: string; user?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState(user ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(initialError ? "Accesso non riuscito, riprova." : "");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) {
      setLoading(false);
      setError(error.message.includes("Email not confirmed") ? "Conferma prima l'email che ti abbiamo inviato." : "Email o password non corretti.");
      return;
    }
    const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/home";
    router.replace(safeNext);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert tone="red">{error}</Alert>}
      <Field label="Email o nome utente">
        <Input type="text" autoCapitalize="none" autoCorrect="off" autoComplete="username" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@impresa.it" />
      </Field>
      <Field label="Password">
        <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={loading}>{loading ? "Accesso in corso…" : "Accedi"}</Button>
    </form>
  );
}
