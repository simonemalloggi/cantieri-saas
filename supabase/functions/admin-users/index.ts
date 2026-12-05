// Gestione account utenti dell'azienda (solo titolare).
// Azioni: create, set_password, set_role, set_active.
// Gli operai possono avere un account senza email reale: si usa un nome utente
// trasformato in indirizzo interno (nome.cognome@<slug>.cantiere.local) e un PIN/password.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const ROLES = ["admin", "office", "foreman", "worker"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Metodo non consentito" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, service, { auth: { persistSession: false } });

  const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  const { data: caller, error: callerErr } = await admin.auth.getUser(token);
  if (callerErr || !caller.user) return json({ error: "Non autenticato" }, 401);

  const { data: me } = await admin.from("profiles").select("company_id, role, active").eq("id", caller.user.id).single();
  if (!me || !me.active || me.role !== "admin") return json({ error: "Solo il titolare può gestire gli account" }, 403);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Richiesta non valida" }, 400); }
  const action = String(body.action ?? "");

  // Verifica che il profilo bersaglio appartenga alla stessa azienda
  async function target(userId: string) {
    const { data } = await admin.from("profiles").select("id, company_id, role").eq("id", userId).single();
    if (!data || data.company_id !== me!.company_id) throw new Error("Utente non trovato");
    return data;
  }

  try {
    if (action === "create") {
      const fullName = String(body.full_name ?? "").trim();
      const role = String(body.role ?? "worker");
      const password = String(body.password ?? "");
      let email = String(body.email ?? "").trim().toLowerCase();
      const username = String(body.username ?? "").trim().toLowerCase();
      const employeeId = body.employee_id ? String(body.employee_id) : null;
      if (!fullName) return json({ error: "Nome obbligatorio" }, 400);
      if (!ROLES.includes(role)) return json({ error: "Ruolo non valido" }, 400);
      if (password.length < 6) return json({ error: "Password o PIN di almeno 6 caratteri" }, 400);
      if (!email) {
        if (!/^[a-z0-9._-]{3,40}$/.test(username)) return json({ error: "Nome utente non valido (solo lettere, numeri, punto)" }, 400);
        const { data: co } = await admin.from("companies").select("id, slug").eq("id", me.company_id).single();
        let slug = co?.slug;
        if (!slug) {
          slug = me.company_id.slice(0, 8);
          await admin.from("companies").update({ slug }).eq("id", me.company_id);
        }
        email = `${username}@${slug}.cantiere.local`;
      }
      const { data: created, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true, user_metadata: { full_name: fullName },
      });
      if (error || !created.user) return json({ error: error?.message?.includes("already") ? "Utente già esistente" : (error?.message ?? "Errore") }, 400);
      const uid = created.user.id;
      const { error: pErr } = await admin.from("profiles").insert({ id: uid, company_id: me.company_id, full_name: fullName, role });
      if (pErr) { await admin.auth.admin.deleteUser(uid); return json({ error: pErr.message }, 400); }
      if (employeeId) {
        const { data: emp } = await admin.from("employees").select("id, company_id, profile_id").eq("id", employeeId).single();
        if (!emp || emp.company_id !== me.company_id) { await admin.auth.admin.deleteUser(uid); return json({ error: "Dipendente non valido" }, 400); }
        if (emp.profile_id) { await admin.auth.admin.deleteUser(uid); return json({ error: "Questo dipendente ha già un accesso" }, 400); }
        await admin.from("employees").update({ profile_id: uid }).eq("id", employeeId);
      } else {
        await admin.from("employees").insert({ company_id: me.company_id, profile_id: uid, full_name: fullName });
      }
      return json({ ok: true, user_id: uid, login: email });
    }

    if (action === "set_password") {
      const t = await target(String(body.user_id));
      const password = String(body.password ?? "");
      if (password.length < 6) return json({ error: "Password o PIN di almeno 6 caratteri" }, 400);
      const { error } = await admin.auth.admin.updateUserById(t.id, { password });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    if (action === "set_role") {
      const t = await target(String(body.user_id));
      const role = String(body.role);
      if (!ROLES.includes(role)) return json({ error: "Ruolo non valido" }, 400);
      if (t.id === caller.user.id && role !== "admin") return json({ error: "Non puoi togliere a te stesso il ruolo di titolare" }, 400);
      await admin.from("profiles").update({ role }).eq("id", t.id);
      return json({ ok: true });
    }

    if (action === "set_active") {
      const t = await target(String(body.user_id));
      if (t.id === caller.user.id) return json({ error: "Non puoi disattivare te stesso" }, 400);
      const active = Boolean(body.active);
      await admin.from("profiles").update({ active }).eq("id", t.id);
      await admin.auth.admin.updateUserById(t.id, { ban_duration: active ? "none" : "876000h" });
      return json({ ok: true });
    }

    return json({ error: "Azione sconosciuta" }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Errore" }, 400);
  }
});
