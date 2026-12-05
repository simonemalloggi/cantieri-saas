"use client";
import { getDB } from "./db";
import { newId } from "./ids";
import type { NewOutboxItem, OutboxItem } from "./types";

/**
 * Coda degli invii (outbox) su IndexedDB.
 * Ogni modifica notifica gli ascoltatori locali e le altre schede (BroadcastChannel).
 */

type Listener = () => void;
const listeners = new Set<Listener>();
let channel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  if (!channel) {
    channel = new BroadcastChannel("cantiere-outbox");
    channel.onmessage = () => listeners.forEach((l) => l());
  }
  return channel;
}

/** Notifica un cambiamento della coda (stessa scheda e altre schede). */
export function notifyOutbox() {
  listeners.forEach((l) => l());
  getChannel()?.postMessage("changed");
}

export function subscribeOutbox(fn: Listener): () => void {
  listeners.add(fn);
  getChannel();
  return () => listeners.delete(fn);
}

/** Elementi in coda dell'utente, dal più vecchio. */
export async function listOutbox(userId: string): Promise<OutboxItem[]> {
  const db = await getDB();
  const items = await db.getAllFromIndex("outbox", "by_user", userId);
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Accoda un invio. Ritorna l'elemento salvato. */
export async function enqueue(
  item: NewOutboxItem,
  ctx: { userId: string; companyId: string },
): Promise<OutboxItem> {
  const full = {
    ...item,
    id: newId(),
    userId: ctx.userId,
    companyId: ctx.companyId,
    createdAt: new Date().toISOString(),
    status: "queued",
    error: null,
    attempts: 0,
    done: [],
  } as OutboxItem;
  const db = await getDB();
  await db.put("outbox", full);
  notifyOutbox();
  return full;
}

export async function saveItem(item: OutboxItem): Promise<void> {
  const db = await getDB();
  await db.put("outbox", item);
}

export async function removeItem(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("outbox", id);
  notifyOutbox();
}

/** Rimette in coda un elemento rifiutato (dopo che l'utente ha chiesto di riprovare). */
export async function retryItem(id: string): Promise<void> {
  const db = await getDB();
  const it = await db.get("outbox", id);
  if (!it) return;
  await db.put("outbox", { ...it, status: "queued", error: null });
  notifyOutbox();
}
