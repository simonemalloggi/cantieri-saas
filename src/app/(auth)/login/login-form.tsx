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
    // Forma breve per gli operai: "utente@impresa" diventa "utente@impresa.cantiere.local"
    let login = email.trim().toLowerCase();
    const at = login.indexOf("@");
    if (at > 0 && !login.slice(at + 1).includes(".")) login = `${login}.cantiere.local`;
    const { error } = await supabase.auth.signInWithPassword({ email: login, password });
    if (error) {
      setLoading(false);
      setError(error.message.includes("Email not confirmed") ? "Conferma prima l'email che ti abbiamo inviato." : "Email o password non corretti.");
      return;
    }
    const safeNext = next && /^\/(?![\/\\])/.test(next) && !/[\\\s]/.test(next) ? next : "/home";
    router.replace(safeNext);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert tone="red">{error}</Alert>}
      <Field label="Email o nome utente">
        <Input type="text" autoCapitalize="none" autoCorrect="off" autoComplete="username" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@impresa.it oppure utente@impresa" />
      </Field>
      <Field label="Password">
        <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={loading}>{loading ? "Accesso in corso…" : "Accedi"}</Button>
    </form>
  );
}
