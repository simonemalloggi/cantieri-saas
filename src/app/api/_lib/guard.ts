import "server-only";
import { getSession, type Role, type Session } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type ApiCtx = { session: Session; supabase: Awaited<ReturnType<typeof createClient>> };

/** Verifica utente e ruolo in un Route Handler. Restituisce il contesto o una Response di errore. */
export async function apiGuard(roles?: Role[]): Promise<ApiCtx | Response> {
  const session = await getSession();
  if (!session) return Response.json({ error: "Non autenticato" }, { status: 401 });
  if (roles && !roles.includes(session.role)) {
    return Response.json({ error: "Operazione non consentita per il tuo ruolo" }, { status: 403 });
  }
  const supabase = await createClient();
  return { session, supabase };
}

export const OFFICE_ROLES: Role[] = ["admin", "office"];

export function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}
