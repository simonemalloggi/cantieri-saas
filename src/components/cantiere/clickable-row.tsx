"use client";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { cx } from "@/components/ui";

/** Riga di tabella cliccabile (oltre al link sul nome, per accessibilità). */
export function ClickableRow({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const router = useRouter();
  return (
    <tr
      className={cx("cursor-pointer transition-colors hover:bg-brand-50/40", className)}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a,button,input,select,textarea")) return;
        if (e.metaKey || e.ctrlKey) window.open(href, "_blank");
        else router.push(href);
      }}
    >
      {children}
    </tr>
  );
}
