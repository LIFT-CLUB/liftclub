import Link from "next/link";
import type { ReactNode } from "react";

const policies = [
  { href: "/terms", label: "Terms & Conditions" },
  { href: "/refund-policy", label: "Refund Policy" },
  { href: "/location-privacy", label: "Location privacy" },
];

export function LegalPage({
  title,
  updated,
  summary,
  current,
  children,
}: {
  title: string;
  updated: string;
  summary: string;
  current: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
      <nav aria-label="Policies" className="mb-8">
        <ul className="flex flex-wrap gap-2 text-sm">
          {policies.map((p) => (
            <li key={p.href}>
              <Link
                href={p.href}
                aria-current={p.href === current ? "page" : undefined}
                className={`inline-flex rounded-full px-3.5 py-1.5 font-medium transition-colors ${
                  p.href === current
                    ? "bg-brand-600 text-white"
                    : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-brand-700"
                }`}
              >
                {p.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <article className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">Last updated {updated}</p>
        <p className="mt-6 rounded-2xl bg-brand-50 px-5 py-4 text-slate-700">{summary}</p>
        <div className="mt-4 text-[15px] leading-relaxed text-slate-700 [&_a]:font-medium [&_a]:text-brand-700 [&_a]:underline [&_a]:underline-offset-4 [&_li]:mt-2 [&_p]:mt-3 [&_strong]:font-semibold [&_strong]:text-slate-900 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
          {children}
        </div>
      </article>
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold tracking-tight text-slate-900">{title}</h2>
      {children}
    </section>
  );
}
