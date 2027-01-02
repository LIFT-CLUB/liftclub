import Link from "next/link";
import { Logo } from "./logo";

const nav = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#commuters", label: "For commuters" },
  { href: "/#drivers", label: "For drivers" },
  { href: "/#safety", label: "Safety & costs" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-3 z-40 mx-auto w-[calc(100%-1.5rem)] max-w-7xl rounded-2xl border border-white/80 bg-white/70 shadow-lg shadow-slate-900/5 backdrop-blur-2xl">
      <div className="flex h-16 items-center justify-between gap-6 px-4 sm:px-7">
        <Logo />

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-8 text-sm font-medium text-slate-600">
            {nav.map((item) => (
              <li key={item.href}>
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- native fragment navigation fires hashchange, which switches the How it works tab */}
                <a
                  href={item.href}
                  className="transition-colors hover:text-brand-600"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/sign-in"
            className="hidden rounded-full px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:text-brand-600 sm:inline-flex"
          >
            Sign in
          </Link>
          <Link
            href="/sign-up"
            className="inline-flex items-center rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 transition-colors hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}
