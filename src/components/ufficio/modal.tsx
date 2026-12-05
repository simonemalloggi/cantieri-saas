"use client";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cx } from "@/components/ui";

/** Finestra modale (centrata) o pannello laterale (side). */
export function Modal({
  open, onClose, title, subtitle, children, side = false, wide = false, printable = false,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  side?: boolean;
  wide?: boolean;
  /** se true la modale resta visibile in stampa (es. badge) */
  printable?: boolean;
}) {
  const isClient = useSyncExternalStore(noop, () => true, () => false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open || !isClient) return null;
  return createPortal(
    <div className={cx(!printable && "no-print", "fixed inset-0 z-50 flex")} role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-ink-950/40" onClick={onClose} />
      <div
        className={cx(
          "relative flex max-h-dvh w-full flex-col bg-white shadow-xl",
          side ? "ml-auto h-dvh max-w-xl" : cx("m-auto max-h-[90dvh] rounded-xl", wide ? "max-w-3xl" : "max-w-lg"),
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-ink-100 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-ink-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-ink-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded p-1 text-ink-500 hover:bg-ink-100" aria-label="Chiudi">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

const noop = () => () => {};
