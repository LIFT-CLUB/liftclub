import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "./_components/logo";
import { WelcomeIllustration } from "./_components/welcome-illustration";

export const metadata: Metadata = {
  title: "Join LiftClub | Share the ride. Save together.",
  description:
    "Join LiftClub as a driver or customer and share the ride with your community.",
};

export default function Home() {
  return (
    <main className="relative isolate flex min-h-full flex-col overflow-x-hidden bg-white px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 sm:px-8 sm:pt-7">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[44%] bg-linear-to-t from-emerald-50 via-emerald-50/50 to-transparent"
      />

      <header className="mx-auto flex w-full max-w-6xl items-center justify-between">
        <div>
          <Logo />
          <p className="ml-12 -mt-1 text-[10px] font-medium tracking-wide text-slate-500 sm:text-xs">
            Share the ride. Save together.
          </p>
        </div>
        <span className="hidden rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 sm:inline-flex">
          A better way to commute
        </span>
      </header>

      <section className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-0 pt-5 sm:pt-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-6 lg:pt-0">
        <div className="relative z-10 max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700 sm:text-sm">
            Drivers and customers, register today
          </p>
          <h1 className="mt-2 text-[2rem] font-extrabold leading-[1.05] tracking-tight text-slate-900 sm:text-5xl lg:text-[3.6rem]">
            Join the{" "}
            <span className="text-brand-700">Lift</span>
            <span className="text-leaf-600">Club</span>
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600 sm:text-base">
            Find your people, share your journey, and make every commute count.
          </p>
        </div>

        <div className="-mx-3 mt-1 min-w-0 sm:mx-0 sm:mt-3 lg:mt-0">
          <WelcomeIllustration />
        </div>
      </section>

      <section
        aria-label="Create an account"
        className="mx-auto w-full max-w-3xl pt-1 sm:pt-4 lg:pb-3"
      >
        <div className="grid grid-cols-2 gap-3 sm:gap-5">
          <Link
            href="/sign-up?role=driver"
            className="group flex min-h-14 flex-col items-center justify-center rounded-xl bg-brand-600 px-2 py-2.5 text-center text-white shadow-lg shadow-brand-900/10 transition hover:-translate-y-0.5 hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-brand-600 sm:min-h-18 sm:rounded-2xl"
          >
            <span className="text-[11px] font-medium text-white/85 sm:text-sm">
              Register as a
            </span>
            <span className="text-lg font-extrabold leading-tight tracking-wide sm:text-2xl">
              DRIVER
            </span>
          </Link>
          <Link
            href="/sign-up?role=rider"
            className="group flex min-h-14 flex-col items-center justify-center rounded-xl bg-emerald-700 px-2 py-2.5 text-center text-white shadow-lg shadow-emerald-900/10 transition hover:-translate-y-0.5 hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-emerald-700 sm:min-h-18 sm:rounded-2xl"
          >
            <span className="text-[11px] font-medium text-white/85 sm:text-sm">
              Register as a
            </span>
            <span className="text-lg font-extrabold leading-tight tracking-wide sm:text-2xl">
              CUSTOMER
            </span>
          </Link>
        </div>
        <p className="mt-4 text-center text-xs font-semibold text-slate-700 sm:mt-5 sm:text-sm">
          Already have an account?{" "}
          <Link
            href="/sign-in"
            className="text-brand-700 underline decoration-brand-300 underline-offset-2 hover:text-brand-900 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            Log in
          </Link>
        </p>
      </section>
    </main>
  );
}
