"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import { enqueue, listOutbox, subscribeOutbox } from "@/lib/offline/outbox";
import { loadRef, refreshRef, saveRef, saveSession, type Supa } from "@/lib/offline/ref";
import { syncOutbox, type SyncResult } from "@/lib/offline/sync";
import { warmPages } from "@/lib/offline/sw-client";
import type { CampoSession, NewOutboxItem, OutboxItem, RefData } from "@/lib/offline/types";

export type SubmitOutcome = { state: "sent" } | { state: "queued" } | { state: "error"; message: string };

type CampoCtx = {
  session: CampoSession;
  supabase: Supa;
  ref: RefData | null;
  refState: "loading" | "ready" | "missing";
  online: boolean;
  outbox: OutboxItem[];
  syncing: boolean;
  needsLogin: boolean;
  syncNow: () => Promise<void>;
  refresh: () => Promise<void>;
  /** Accoda e prova subito a inviare (max ~8 s di attesa, poi continua in sottofondo). */
  submit: (item: NewOutboxItem) => Promise<SubmitOutcome>;
  /** Modifica ottimistica della cache locale. */
  updateRef: (fn: (r: RefData) => RefData) => void;
};

const Ctx = createContext<CampoCtx | null>(null);

export function useCampo(): CampoCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCampo va usato dentro CampoProvider");
  return c;
}

const SYNC_EVERY_MS = 30_000;

export function CampoProvider({ session, children }: { session: CampoSession; children: ReactNode }) {
  const supabase = useMemo(() => createClient() as unknown as Supa, []);
  const [ref, setRef] = useState<RefData | null>(null);
  const [refState, setRefState] = useState<"loading" | "ready" | "missing">("loading");
  const [online, setOnline] = useState(true);
  const [outbox, setOutbox] = useState<OutboxItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const userId = session.userId;
  const refreshing = useRef(false);

  const reloadOutbox = useCallback(async () => {
    try {
      setOutbox(await listOutbox(userId));
    } catch {
      setOutbox([]);
    }
  }, [userId]);

  const syncNow = useCallback(async () => {
    setSyncing(true);
    try {
      const r: SyncResult = await syncOutbox(supabase, userId);
      setNeedsLogin(Boolean(r.needsLogin));
    } catch {
      // errori inattesi: si riprova al prossimo giro
    } finally {
      setSyncing(false);
      void reloadOutbox();
    }
  }, [supabase, userId, reloadOutbox]);

  const refresh = useCallback(async () => {
    if (refreshing.current || (typeof navigator !== "undefined" && !navigator.onLine)) return;
    refreshing.current = true;
    try {
      const r = await refreshRef(supabase, session);
      setRef(r);
      setRefState("ready");
      // Prepara le pagine principali per l'uso senza rete
      const mine = new Set(r.assignments.filter((a) => a.employee_id === session.employeeId).map((a) => a.site_id));
      const sites = [...r.sites.filter((s) => mine.has(s.id)), ...r.sites.filter((s) => !mine.has(s.id) && s.status === "active")].slice(0, 15);
      const urls = [
        "/campo",
        "/campo/ore",
        "/campo/domani",
        "/campo/foto",
        "/campo/segnala",
        "/campo/documento?tipo=ddt",
        "/campo/documento?tipo=fuel",
        "/campo/documento?tipo=receipt",
        ...sites.map((s) => `/campo/cantiere/${s.id}`),
        ...(session.isManager ? sites.map((s) => `/campo/cantiere/${s.id}/avanzamento`) : []),
      ];
      void warmPages(urls);
    } catch {
      // offline o errore: resta la cache
    } finally {
      refreshing.current = false;
    }
  }, [supabase, session]);

  const updateRef = useCallback((fn: (r: RefData) => RefData) => {
    setRef((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      void saveRef(next);
      return next;
    });
  }, []);

  const submit = useCallback(
    async (item: NewOutboxItem): Promise<SubmitOutcome> => {
      const saved = await enqueue(item, { userId, companyId: session.companyId });
      void reloadOutbox();
      if (typeof navigator !== "undefined" && !navigator.onLine) return { state: "queued" };
      const timeout = new Promise<"timeout">((res) => setTimeout(() => res("timeout"), 8000));
      const r = await Promise.race([syncNow().then(() => "done" as const), timeout]);
      if (r === "timeout") return { state: "queued" };
      const left = (await listOutbox(userId)).find((i) => i.id === saved.id);
      if (!left) return { state: "sent" };
      if (left.status === "error") return { state: "error", message: left.error ?? "Invio rifiutato" };
      return { state: "queued" };
    },
    [userId, session.companyId, syncNow, reloadOutbox],
  );

  // Avvio: cache locale subito, poi aggiornamento e invio se c'è rete
  useEffect(() => {
    let alive = true;
    void saveSession(session);
    void (async () => {
      const cached = await loadRef(userId);
      if (!alive) return;
      if (cached) {
        setRef(cached);
        setRefState("ready");
      }
      await reloadOutbox();
      const isOnline = navigator.onLine;
      setOnline(isOnline);
      if (isOnline) {
        await refresh();
        void syncNow();
      }
      if (alive) setRefState((s) => (s === "loading" ? (cached ? "ready" : "missing") : s));
    })();
    return () => {
      alive = false;
    };
  }, [userId, session, refresh, syncNow, reloadOutbox]);

  // Rete, ritorno in primo piano, altre schede
  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      void syncNow();
      void refresh();
    };
    const goOffline = () => setOnline(false);
    const onVisible = () => {
      if (document.visibilityState === "visible" && navigator.onLine) void syncNow();
    };
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    document.addEventListener("visibilitychange", onVisible);
    const unsub = subscribeOutbox(() => void reloadOutbox());
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
      document.removeEventListener("visibilitychange", onVisible);
      unsub();
    };
  }, [syncNow, refresh, reloadOutbox]);

  // Ogni 30 s, solo se c'è qualcosa da inviare
  const hasQueued = outbox.some((i) => i.status === "queued");
  useEffect(() => {
    if (!hasQueued) return;
    const t = setInterval(() => {
      if (navigator.onLine) void syncNow();
    }, SYNC_EVERY_MS);
    return () => clearInterval(t);
  }, [hasQueued, syncNow]);

  const value = useMemo<CampoCtx>(
    () => ({ session, supabase, ref, refState, online, outbox, syncing, needsLogin, syncNow, refresh, submit, updateRef }),
    [session, supabase, ref, refState, online, outbox, syncing, needsLogin, syncNow, refresh, submit, updateRef],
  );
  return <Ctx value={value}>{children}</Ctx>;
}

// ---------------------------------------------------------------------------
// Selettori di comodo
// ---------------------------------------------------------------------------

/** Cantieri di oggi dell'utente (da planning) e, se vuoto, quelli in corso. */
export function useTodaySites() {
  const { ref, session } = useCampo();
  return useMemo(() => {
    if (!ref) return { mine: [], others: [], fromPlanning: false };
    const ids = new Set(
      ref.assignments.filter((a) => a.work_date === ref.today && a.employee_id && a.employee_id === session.employeeId).map((a) => a.site_id),
    );
    const mine = ref.sites.filter((s) => ids.has(s.id));
    if (mine.length) return { mine, others: ref.sites.filter((s) => !ids.has(s.id) && s.status === "active"), fromPlanning: true };
    return { mine: ref.sites.filter((s) => s.status === "active"), others: [], fromPlanning: false };
  }, [ref, session.employeeId]);
}

/** Cantieri con turno già registrato oggi (server + coda locale). */
export function useSentToday(): Set<string> {
  const { ref, outbox } = useCampo();
  return useMemo(() => {
    const s = new Set(ref?.sentToday ?? []);
    const today = ref?.today;
    for (const i of outbox) if (i.type === "shift" && i.payload.workDate === today) s.add(i.payload.siteId);
    return s;
  }, [ref, outbox]);
}
