import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "../_components/logo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-linear-to-b from-brand-50 via-canvas to-canvas">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <Link href="/" className="text-sm font-medium text-slate-600 transition-colors hover:text-brand-600">
          Back to home
        </Link>
      </header>
      <main id="main" className="flex flex-1 items-start justify-center px-5 pt-6 pb-[calc(4rem_+_env(safe-area-inset-bottom))] sm:pt-10">
        <div className="w-full max-w-md">{children}</div>
      </main>
      <footer className="pb-8 text-center text-xs text-slate-500">
        <Link href="/terms" className="hover:text-brand-700">Terms</Link>
        <span className="mx-2">·</span>
        <Link href="/location-privacy" className="hover:text-brand-700">Location privacy</Link>
        <span className="mx-2">·</span>
        <Link href="/refund-policy" className="hover:text-brand-700">Refund policy</Link>
      </footer>
    </div>
  );
}
