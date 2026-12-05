"use client";
import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Alert, Button, cx } from "@/components/ui";
import type { ActionState } from "./util";

type Act = (prev: ActionState, fd: FormData) => Promise<ActionState>;

export function SubmitButton({
  children, variant = "primary", size = "md", className, pendingText = "Salvataggio…",
}: {
  children: ReactNode; variant?: "primary" | "secondary" | "ghost" | "danger" | "dark"; size?: "sm" | "md" | "lg";
  className?: string; pendingText?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} size={size} disabled={pending} className={className}>
      {pending ? pendingText : children}
    </Button>
  );
}

/**
 * Form collegato a una Server Action con messaggi d'errore in italiano.
 * Con resetOnSuccess il form si svuota dopo un salvataggio riuscito.
 */
export function ActionForm({
  action, children, className, resetOnSuccess = false, showSuccess = true, onSuccess,
}: {
  action: Act; children: ReactNode; className?: string; resetOnSuccess?: boolean; showSuccess?: boolean;
  onSuccess?: () => void;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, formAction] = useActionState<ActionState, FormData>(async (prev, fd) => {
    try {
      return await action(prev, fd);
    } catch (e) {
      // redirect() di Next viene rilanciato
      if (e && typeof e === "object" && "digest" in e) throw e;
      return { ok: false, error: "Connessione non riuscita. Riprova." };
    }
  }, null);
  useEffect(() => {
    if (state?.ok) {
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.();
    }
  }, [state, resetOnSuccess, onSuccess]);
  return (
    <form ref={ref} action={formAction} className={cx(className)}>
      {state && !state.ok && state.error && <div className="mb-3"><Alert tone="red">{state.error}</Alert></div>}
      {showSuccess && state?.ok && state.message && <div className="mb-3"><Alert tone="green">{state.message}</Alert></div>}
      {children}
    </form>
  );
}

/** Piccolo form inline (un pulsante) per azioni su una riga: mostra l'errore accanto. */
export function InlineAction({
  action, children, fields, variant = "secondary", confirm, title,
}: {
  action: Act; children: ReactNode; fields?: Record<string, string>;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "dark"; confirm?: string; title?: string;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(async (prev, fd) => {
    try {
      return await action(prev, fd);
    } catch (e) {
      if (e && typeof e === "object" && "digest" in e) throw e;
      return { ok: false, error: "Connessione non riuscita." };
    }
  }, null);
  return (
    <form
      action={formAction}
      className="inline-flex items-center gap-2"
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {fields && Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <SubmitButton variant={variant} size="sm" pendingText="…">
        <span title={title}>{children}</span>
      </SubmitButton>
      {state && !state.ok && <span className="text-xs text-bad">{state.error}</span>}
    </form>
  );
}
