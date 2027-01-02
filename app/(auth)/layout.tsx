import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "../_components/logo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-full flex-1 flex-col overflow-hidden bg-linear-to-br from-sky-400 via-violet-500 to-fuchsia-500">
      <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-28 size-80 rounded-full bg-cyan-200/30 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 bottom-10 size-96 rounded-full bg-pink-200/30 blur-3xl" />
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <Link href="/" className="rounded-full border border-white/40 bg-white/20 px-4 py-2 text-sm font-medium text-white backdrop-blur-lg transition hover:bg-white/30">
          Back to home
        </Link>
      </header>
      <main id="main" className="relative z-10 flex flex-1 items-start justify-center px-4 pt-3 pb-[calc(3rem_+_env(safe-area-inset-bottom))] sm:px-8 sm:pt-8">
        <h1 className="sr-only">LiftClub account access</h1>
        <div className="w-full max-w-6xl">{children}</div>
      </main>
      <footer className="relative z-10 pb-6 text-center text-xs text-white/85">
        <Link href="/terms" className="hover:text-white">Terms</Link>
        <span className="mx-2">·</span>
        <Link href="/location-privacy" className="hover:text-white">Location privacy</Link>
        <span className="mx-2">·</span>
        <Link href="/refund-policy" className="hover:text-white">Refund policy</Link>
      </footer>
    </div>
  );
}
