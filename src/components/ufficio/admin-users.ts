"use client";
import { createClient } from "@/lib/supabase/client";

type Body =
  | { action: "create"; full_name: string; role: string; password: string; email?: string; username?: string; employee_id?: string }
  | { action: "set_password"; user_id: string; password: string }
  | { action: "set_role"; user_id: string; role: string }
  | { action: "set_active"; user_id: string; active: boolean };

/** Chiama la Edge Function admin-users con il token dell'utente collegato (solo titolare). */
export async function callAdminUsers(body: Body): Promise<{ ok: true; user_id?: string; login?: string }> {
  const supabase = createClient();
  const { data, error } = await supabase.functions.invoke("admin-users", { body });
  if (error) {
    let msg = "Operazione non riuscita. Riprova.";
    const ctx = (error as { context?: unknown }).context;
    if (ctx instanceof Response) {
      try {
        const j = await ctx.json();
        if (j?.error) msg = String(j.error);
      } catch {
        /* risposta non JSON */
      }
    } else if (/fetch|network/i.test(error.message)) {
      msg = "Connessione non riuscita. Controlla la rete e riprova.";
    }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(String(data.error));
  return data;
}

export function suggestUsername(fullName: string) {
  return fullName
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ".")
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 40);
}

export function randomPin(len = 6) {
  const a = new Uint32Array(len);
  crypto.getRandomValues(a);
  return Array.from(a, (x) => String(x % 10)).join("");
}
