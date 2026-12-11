import Link from "next/link";
import { Logo } from "./logo";

const links = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#drivers", label: "For drivers" },
  { href: "/#safety", label: "Safety & costs" },
];

const policies = [
  { href: "/terms", label: "Terms & Conditions" },
  { href: "/refund-policy", label: "Refund Policy" },
  { href: "/location-privacy", label: "Location privacy" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-10 sm:px-8 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-3 text-sm text-slate-500">
            LiftClub matches commuters with drivers going the same way. We are
            not a transport operator.
          </p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-8 gap-y-3 text-sm text-slate-600">
            {links.map((link) => (
              <li key={link.href}>
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- native fragment navigation fires hashchange, which switches the How it works tab */}
                <a href={link.href} className="hover:text-brand-600">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-slate-100">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-5 text-sm text-slate-500 sm:px-8 md:flex-row md:items-center md:justify-between">
          <p>© 2026 LiftClub · Share the ride. Save together.</p>
          <nav aria-label="Policies">
            <ul className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {policies.map((policy, i) => (
                <li key={policy.href} className="flex items-center gap-2">
                  {i > 0 && <span aria-hidden="true" className="text-slate-300">·</span>}
                  <Link
                    href={policy.href}
                    className="underline decoration-slate-300 underline-offset-4 transition-colors hover:text-brand-600 hover:decoration-brand-600"
                  >
                    {policy.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
