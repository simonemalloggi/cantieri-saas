import { Suspense } from "react";
import type { Metadata } from "next";
import { requireSession } from "@/lib/auth";
import { Logo } from "@/components/brand";
import { CampoProvider } from "@/components/campo/campo-context";
import { LogoutButton } from "@/components/campo/logout-button";
import { ServiceWorkerRegister } from "@/components/campo/sw-register";
import type { CampoSession } from "@/lib/offline/types";

export const metadata: Metadata = { title: "Cantiere" };

/**
 * App di campo (operai e capicantiere): mobile, pulsanti grandi, funziona offline.
 * Il layout server verifica solo l'autenticazione; le pagine sono Client Components
 * che leggono dalla cache locale (IndexedDB) e da Supabase.
 * La lettura della sessione sta dentro <Suspense> (Cache Components).
 */
export default function FieldLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-ink-50 text-[17px] text-ink-950">
      <Suspense fallback={<FieldFallback />}>
        <FieldShell>{children}</FieldShell>
      </Suspense>
      <ServiceWorkerRegister />
    </div>
  );
}

async function FieldShell({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  // Solo dati non sensibili: niente costi né importi.
  const session: CampoSession = {
    userId: s.userId,
    companyId: s.company.id,
    companyName: s.company.name,
    fullName: s.profile.full_name,
    role: s.role,
    employeeId: s.employeeId,
    isOffice: s.isOffice,
    isManager: s.isManager,
    defaults: {
      startTime: s.company.default_start_time.slice(0, 5),
      endTime: s.company.default_end_time.slice(0, 5),
      breakMinutes: s.company.default_break_minutes,
    },
  };
  return (
    <CampoProvider session={session}>
      <header className="sticky top-0 z-40 bg-ink-900 pt-[env(safe-area-inset-top)] text-white">
        <div className="mx-auto flex h-16 max-w-xl items-center gap-3 px-4">
          <Logo className="size-9 shrink-0" />
          <span className="min-w-0 flex-1 truncate text-lg font-bold">{session.companyName}</span>
          <LogoutButton />
        </div>
      </header>
      <main className="mx-auto max-w-xl">{children}</main>
    </CampoProvider>
  );
}

function FieldFallback() {
  return (
    <>
      <div className="h-16 bg-ink-900" />
      <div className="flex min-h-[50dvh] items-center justify-center text-lg font-semibold text-ink-600">Caricamento…</div>
    </>
  );
}
