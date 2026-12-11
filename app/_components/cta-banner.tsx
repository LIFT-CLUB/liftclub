import Link from "next/link";

export function CtaBanner() {
  return (
    <section className="bg-canvas pb-20 sm:pb-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-brand-700 via-brand-800 to-brand-950 px-6 py-12 sm:px-12 sm:py-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-brand-500/30 blur-3xl"
          />
          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-bold tracking-tight text-balance text-white sm:text-4xl">
                Ready for a calmer morning commute?
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-brand-100">
                Join LiftClub to share the ride and split the cost, whether
                you&apos;re riding or driving.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/sign-up?role=rider"
                className="inline-flex items-center rounded-full bg-white px-6 py-3 text-sm font-semibold text-brand-800 shadow-sm transition-colors hover:bg-brand-50"
              >
                Find a ride
              </Link>
              <Link
                href="/sign-up?role=driver"
                className="inline-flex items-center rounded-full border border-white/40 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                Offer a lift
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
