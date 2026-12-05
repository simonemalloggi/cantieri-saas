"use client";
import { LogOut } from "lucide-react";
import { clearPageCache } from "@/lib/offline/sw-client";
import { useCampo } from "./campo-context";

/** Pulsante Esci: POST /auth/logout. Avvisa se ci sono invii non ancora partiti e svuota la cache delle pagine. */
export function LogoutButton() {
  const { outbox } = useCampo();
  const pending = outbox.length;
  return (
    <form
      action="/auth/logout"
      method="post"
      onSubmit={(e) => {
        if (pending && !confirm(`Hai ${pending} ${pending === 1 ? "invio" : "invii"} non ancora partiti. Restano sul telefono e partiranno al prossimo accesso. Uscire?`)) {
          e.preventDefault();
          return;
        }
        void clearPageCache();
      }}
    >
      <button type="submit" className="flex min-h-14 items-center gap-2 rounded-xl px-3 text-base font-semibold text-ink-100 active:bg-ink-700">
        <LogOut className="size-6" />
        Esci
      </button>
    </form>
  );
}
