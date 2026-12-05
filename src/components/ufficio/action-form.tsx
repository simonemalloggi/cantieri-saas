"use client";
import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Alert, Button, cx } from "@/components/ui";
import type { ActionResult } from "./result";

type Act = (prev: ActionResult, fd: FormData) => Promise<ActionResult>;

/** Form collegato a una Server Action: mostra errori in italiano e richiama onDone al successo. */
export function ActionForm({
  action, children, onDone, submitLabel, className, footer, showSuccess = false,
}: {
  action: Act;
  children: ReactNode;
  onDone?: (r: ActionResult) => void;
  submitLabel?: string;
  className?: string;
  footer?: ReactNode;
  showSuccess?: boolean;
}) {
  const [state, formAction] = useActionState<ActionResult, FormData>(async (prev, fd) => {
    try {
      const r = await action(prev, fd);
      if (r?.ok) onDone?.(r);
      return r;
    } catch {
      return { ok: false, error: "Connessione non riuscita. Riprova." };
    }
  }, null);
  return (
    <form action={formAction} className={cx("space-y-4", className)}>
      {state && !state.ok && state.error && <Alert tone="red">{state.error}</Alert>}
      {showSuccess && state?.ok && state.message && <Alert tone="green">{state.message}</Alert>}
      {children}
      {(submitLabel || footer) && (
        <div className="flex items-center justify-end gap-2 pt-2">
          {footer}
          {submitLabel && <SubmitButton>{submitLabel}</SubmitButton>}
        </div>
      )}
    </form>
  );
}

export function SubmitButton({ children, variant = "primary", size = "md", className }: { children: ReactNode; variant?: "primary" | "secondary" | "dark" | "danger"; size?: "sm" | "md" | "lg"; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} size={size} disabled={pending} className={className}>
      {pending ? "Salvataggio…" : children}
    </Button>
  );
}
