"use client";
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { OutboxItem } from "./types";

/**
 * Database locale dell'app di campo.
 * - outbox: invii in attesa (con le foto come Blob)
 * - kv: cache dei dati di riferimento e varie (chiave -> valore)
 */
interface CampoDB extends DBSchema {
  outbox: { key: string; value: OutboxItem; indexes: { by_user: string } };
  kv: { key: string; value: unknown };
}

const DB_NAME = "cantiere-chiaro";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<CampoDB>> | null = null;

export function idbAvailable() {
  return typeof indexedDB !== "undefined";
}

export function getDB(): Promise<IDBPDatabase<CampoDB>> {
  if (!idbAvailable()) return Promise.reject(new Error("Memoria del telefono non disponibile"));
  if (!dbPromise) {
    dbPromise = openDB<CampoDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("outbox")) {
          const s = db.createObjectStore("outbox", { keyPath: "id" });
          s.createIndex("by_user", "userId");
        }
        if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
      },
      blocking() {
        // Una versione più nuova è aperta in un'altra scheda: chiudiamo per non bloccarla.
        void dbPromise?.then((d) => d.close());
        dbPromise = null;
      },
      terminated() {
        dbPromise = null;
      },
    }).catch((e: unknown) => {
      dbPromise = null;
      throw e;
    });
  }
  return dbPromise;
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  try {
    const db = await getDB();
    return (await db.get("kv", key)) as T | undefined;
  } catch {
    return undefined;
  }
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  try {
    const db = await getDB();
    await db.put("kv", value, key);
  } catch {
    // cache non disponibile (es. navigazione privata): l'app funziona comunque online
  }
}
