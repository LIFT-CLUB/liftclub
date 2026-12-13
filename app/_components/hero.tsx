import Link from "next/link";
import { CheckIcon, PinIcon, SearchIcon, ShieldCheckIcon, SparkIcon } from "./icons";
import { RouteMap } from "./route-map";

const facts = [
  { value: "R0", label: "Subscription fees. Pay per trip", tone: "text-brand-700" },
  { value: "15 min", label: "For a driver to answer your request", tone: "text-emerald-700" },
  { value: "7", label: "Documents checked before a driver goes live", tone: "text-slate-900" },
];

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-160 bg-linear-to-b from-brand-50 via-white to-white"
      />
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-5 pt-14 pb-20 sm:px-8 lg:grid-cols-2 lg:gap-10 lg:pt-20">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-medium text-brand-800">
            <SparkIcon className="size-3.5" />
            Share the ride. Save together.
          </p>
          <h1 className="mt-5 text-4xl font-bold tracking-tight text-balance text-slate-900 sm:text-5xl lg:text-6xl lg:leading-[1.05]">
            Your daily commute, organised together.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">
            LiftClub connects commuters with verified drivers who already drive
            your route. Book a seat at a fixed price, split the cost of the
            trip, and get to work on time.
          </p>

          <form
            action="/search"
            method="get"
            className="mt-8 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-lg shadow-brand-900/5 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          >
            <label className="block">
              <span className="text-xs font-medium text-slate-500">From</span>
              <span className="mt-1.5 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 focus-within:border-brand-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-100">
                <span className="size-3 shrink-0 rounded-full border-[3px] border-brand-600" />
                <input
                  name="from"
                  placeholder="e.g. Braamfontein"
                  autoComplete="off"
                  className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
                />
              </span>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-500">To</span>
              <span className="mt-1.5 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 focus-within:border-brand-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-100">
                <PinIcon className="size-4 shrink-0 text-slate-500" />
                <input
                  name="to"
                  placeholder="e.g. Sandton"
                  autoComplete="off"
                  className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
                />
              </span>
            </label>
            <button
              type="submit"
              className="inline-flex h-11.5 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white shadow-sm shadow-brand-600/30 transition-colors hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              <SearchIcon className="size-4" />
              Find rides
            </button>
          </form>

          <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-slate-200 pt-6">
            {facts.map((fact) => (
              <div key={fact.value}>
                <dt className="sr-only">{fact.label}</dt>
                <dd className={`text-2xl font-semibold tracking-tight sm:text-3xl ${fact.tone}`}>
                  {fact.value}
                </dd>
                <dd className="mt-1 text-xs leading-snug text-slate-500 sm:text-sm">
                  {fact.label}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative aspect-square w-full sm:aspect-5/4 overflow-hidden rounded-3xl border border-brand-100 shadow-2xl shadow-brand-900/10 lg:aspect-11/10">
          <RouteMap />

          <p className="absolute top-5 left-5 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm">
            <ShieldCheckIcon className="size-4 text-emerald-600" />
            Verified driver
          </p>

          <div className="absolute inset-x-4 bottom-4 flex flex-wrap items-center gap-4 rounded-2xl bg-white/95 p-4 shadow-xl shadow-brand-900/10 backdrop-blur sm:inset-x-6 sm:bottom-6">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800">
              TM
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                Braamfontein <span className="text-slate-400">→</span> Sandton
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                  <CheckIcon className="size-3" />
                  3 seats open
                </span>
              </p>
              <p className="mt-0.5 text-sm text-slate-500">
                Thabo M. · Departs 07:45 · R42 / seat
              </p>
            </div>
            <Link
              href="/rides"
              className="hidden items-center rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700 sm:inline-flex"
            >
              Book seat
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
