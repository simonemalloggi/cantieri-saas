import Link from "next/link";
import { Logo } from "@/components/brand";
import { APP_NAME } from "@/lib/labels";
import { ButtonLink } from "@/components/ui";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-ink-200/70 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <a
        href="#contenuto"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-ink-900 focus:px-3 focus:py-2 focus:text-sm focus:text-white"
      >
        Vai al contenuto
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500">
          <Logo className="h-8 w-8" />
          <span className="text-lg font-bold tracking-tight text-ink-900">{APP_NAME}</span>
        </Link>
        <nav aria-label="Principale" className="flex items-center gap-1 sm:gap-2">
          <Link href="/prezzi" className="hidden rounded-md px-3 py-2 text-sm font-semibold text-ink-700 hover:text-ink-900 sm:inline-block">
            Prezzi
          </Link>
          <Link href="/login" className="rounded-md px-3 py-2 text-sm font-semibold text-ink-700 hover:text-ink-900">
            Accedi
          </Link>
          <ButtonLink href="/registrati" size="md">
            Prova gratis
          </ButtonLink>
        </nav>
      </div>
    </header>
  );
}
