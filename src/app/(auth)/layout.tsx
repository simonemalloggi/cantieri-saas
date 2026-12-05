import Link from "next/link";
import { APP_NAME } from "@/lib/labels";
import { Logo } from "@/components/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-ink-900">
      <header className="px-6 py-5">
        <Link href="/" className="inline-flex items-center gap-2 text-white">
          <Logo className="h-7 w-7" />
          <span className="font-bold">{APP_NAME}</span>
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pb-16 pt-6 sm:items-center">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl sm:p-8">{children}</div>
      </main>
    </div>
  );
}
