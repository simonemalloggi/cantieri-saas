"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui";
import { APP_NAME, ROLE_LABEL } from "@/lib/labels";

export function loginUrl(login: string) {
  const base = (process.env.NEXT_PUBLIC_APP_URL || window.location.origin).replace(/\/$/, "");
  return `${base}/login?u=${encodeURIComponent(login)}`;
}

export { displayLoginServer as displayLogin } from "./login-name";
import { displayLoginServer as displayLogin } from "./login-name";

/** Badge di accesso stampabile con QR code che apre il login già compilato. */
export function AccessBadge({ name, login, role, companyName, pin }: { name: string; login: string; role: string; companyName: string; pin?: string | null }) {
  const [qr, setQr] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  const [showPin, setShowPin] = useState(false);

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(loginUrl(login), { margin: 1, width: 320, errorCorrectionLevel: "M" })
      .then((u) => alive && setQr(u))
      .catch(() => alive && setErr(true));
    return () => {
      alive = false;
    };
  }, [login]);

  const internal = login.endsWith(".cantiere.local");

  return (
    <div className="space-y-4">
      <style>{`@media print {
  body * { visibility: hidden !important; }
  #access-badge, #access-badge * { visibility: visible !important; }
  #access-badge { position: fixed; left: 10mm; top: 10mm; box-shadow: none !important; }
  @page { size: A4 portrait; margin: 10mm; }
}`}</style>
      <div id="access-badge" className="mx-auto w-[86mm] rounded-xl border-2 border-ink-900 bg-white p-4 text-ink-900">
        <div className="flex items-center justify-between border-b border-ink-200 pb-2">
          <p className="text-sm font-bold">{companyName}</p>
          <p className="text-[10px] font-semibold uppercase text-ink-500">{APP_NAME}</p>
        </div>
        <div className="mt-3 flex gap-3">
          <div className="h-28 w-28 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {qr ? <img src={qr} alt="QR code di accesso" className="h-28 w-28" /> : <div className="h-28 w-28 animate-pulse rounded bg-ink-100" />}
          </div>
          <div className="min-w-0">
            <p className="text-lg font-bold leading-tight">{name}</p>
            <p className="text-xs text-ink-500">{ROLE_LABEL[role] ?? role}</p>
            <p className="mt-2 text-[10px] uppercase text-ink-500">{internal ? "Nome utente" : "Accesso"}</p>
            <p className="break-all font-mono text-sm font-semibold">{displayLogin(login)}</p>
            {pin && showPin && (
              <>
                <p className="mt-1 text-[10px] uppercase text-ink-500">PIN</p>
                <p className="font-mono text-sm font-semibold">{pin}</p>
              </>
            )}
          </div>
        </div>
        <ol className="mt-3 list-decimal space-y-0.5 pl-4 text-[11px] leading-snug">
          <li>Inquadra il QR con la fotocamera del telefono</li>
          <li>Inserisci il PIN{pin && !showPin ? " che ti ha dato l'ufficio" : ""}</li>
          <li>Aggiungi l&apos;app alla schermata Home</li>
        </ol>
      </div>
      {err && <p className="text-center text-sm text-bad">Impossibile generare il QR code.</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {pin ? (
          <label className="flex items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" className="h-4 w-4 accent-brand-500" checked={showPin} onChange={(e) => setShowPin(e.target.checked)} />
            Stampa anche il PIN sul badge
          </label>
        ) : <span className="text-xs text-ink-500">Il PIN non è stampato: comunicalo a voce.</span>}
        <Button variant="dark" onClick={() => window.print()} disabled={!qr}>
          <Printer className="h-4 w-4" /> Stampa badge
        </Button>
      </div>
    </div>
  );
}
