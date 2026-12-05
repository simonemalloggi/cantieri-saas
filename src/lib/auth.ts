import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/database.types";

export type Role = "admin" | "office" | "foreman" | "worker";

export type Session = {
  userId: string;
  email: string | null;
  profile: Tables<"profiles">;
  company: Tables<"companies">;
  employeeId: string | null;
  role: Role;
  isOffice: boolean;
  isManager: boolean;
  isAdmin: boolean;
};

/** Sessione corrente (null se non autenticato o senza azienda). Memoizzata per richiesta. */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", auth.user.id).maybeSingle();
  if (!profile || !profile.active) return null;
  const [{ data: company }, { data: employee }] = await Promise.all([
    supabase.from("companies").select("*").eq("id", profile.company_id).single(),
    supabase.from("employees").select("id").eq("profile_id", auth.user.id).maybeSingle(),
  ]);
  if (!company) return null;
  const role = profile.role as Role;
  return {
    userId: auth.user.id,
    email: auth.user.email ?? null,
    profile,
    company,
    employeeId: employee?.id ?? null,
    role,
    isOffice: role === "admin" || role === "office",
    isManager: role !== "worker",
    isAdmin: role === "admin",
  };
});

/** Richiede un utente autenticato con azienda; altrimenti reindirizza. */
export async function requireSession(): Promise<Session> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const s = await getSession();
  if (!s) redirect("/registrati/azienda");
  return s;
}

/** Area ufficio/direzione (admin, office). Il capocantiere va all'app di campo. */
export async function requireOffice(): Promise<Session> {
  const s = await requireSession();
  if (!s.isOffice) redirect("/campo");
  return s;
}

export async function requireAdmin(): Promise<Session> {
  const s = await requireSession();
  if (!s.isAdmin) redirect("/app");
  return s;
}

/** Pagina iniziale in base al ruolo. */
export function homeFor(role: Role) {
  return role === "admin" || role === "office" ? "/app" : "/campo";
}
