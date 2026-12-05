"use client";
import { useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui";
import type { ActionResult } from "./result";

/** Pulsante che chiede conferma e poi esegue una Server Action. */
export function ConfirmAction({
  action, confirm, children, variant = "ghost", size = "sm", className, onDone, title,
}: {
  action: () => Promise<ActionResult>;
  confirm?: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "dark";
  size?: "sm" | "md" | "lg";
  className?: string;
  onDone?: (r: ActionResult) => void;
  title?: string;
}) {
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className}
      disabled={pending}
      title={title}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          try {
            const r = await action();
            if (r && !r.ok) window.alert(r.error ?? "Operazione non riuscita.");
            else onDone?.(r);
          } catch {
            window.alert("Connessione non riuscita. Riprova.");
          }
        });
      }}
    >
      {pending ? "Attendere…" : children}
    </Button>
  );
}
