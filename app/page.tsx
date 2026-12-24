import type { Metadata } from "next";
import Link from "next/link";
import { CarIcon, SearchIcon, ShieldCheckIcon } from "./_components/icons";
import { Logo } from "./_components/logo";
import { WelcomeIllustration } from "./_components/welcome-illustration";

export const metadata: Metadata = {
  title: "Join LiftClub | Share the ride. Save together.",
  description:
    "Join LiftClub as a driver or customer and share the ride with your community.",
};

export default function Home() {
  const features = [
    { label: "Find a ride", icon: <SearchIcon className="size-5" /> },
    { label: "Share a seat", icon: <CarIcon className="size-5" /> },
    { label: "Ride safely", icon: <ShieldCheckIcon className="size-5" /> },
  ];

  return (
    <main className="relative isolate flex min-h-screen items-center overflow-hidden px-4 py-4 sm:px-8 sm:py-10">
      <div aria-hidden="true" className="pointer-events-none absolute -left-36 top-8 -z-10 size-[30rem] rounded-full bg-cyan-300/30 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 bottom-0 -z-10 size-[34rem] rounded-full bg-fuchsia-300/25 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -z-10 size-[22rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-300/20 blur-3xl" />

      <section className="mx-auto w-full max-w-6xl overflow-hidden rounded-[2rem] border border-white/75 bg-white/55 shadow-[0_35px_90px_-40px_rgba(39,44,92,0.42)] backdrop-blur-2xl">
        <header className="flex items-center justify-between gap-4 border-b border-white/80 px-5 py-3 sm:px-8 sm:py-5">
          <div>
            <Logo size="large" />
            <p className="ml-12 -mt-1 text-xs font-semibold tracking-wide text-emerald-800 sm:text-sm">
              Share the Ride. Save Together.
            </p>
          </div>
          <Link
            href="/sign-in"
            className="shrink-0 rounded-full border border-white/90 bg-white/75 px-4 py-2 text-sm font-bold text-brand-800 shadow-sm transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            Log in
          </Link>
        </header>

        <div className="px-4 pb-4 pt-4 sm:px-8 sm:pb-8 sm:pt-8">
          <div className="mx-auto max-w-3xl text-center">
            <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-white bg-white/75 px-3 py-1.5 text-xs font-semibold text-brand-800 shadow-sm">
              <span aria-hidden="true" className="size-2 rounded-full bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.75)]" />
              A safer way to share your commute
            </p>
            <h1 className="mt-3 text-4xl font-extrabold leading-tight tracking-tight text-slate-950 sm:mt-4 sm:text-5xl">
              One lift.{" "}
              <span className="bg-linear-to-r from-brand-700 via-violet-700 to-fuchsia-600 bg-clip-text text-transparent">
                Better commute.
              </span>
            </h1>
            <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-slate-700 sm:mt-3 sm:text-base">
              Find people travelling your way, share the ride, and save together.
              Drivers can offer spare seats on trips they already take.
            </p>

            <div className="mx-auto mt-3 grid max-w-xl grid-cols-3 gap-2 sm:mt-5 sm:gap-3">
              {features.map(({ label, icon }) => (
                <div
                  key={label}
                  className="flex min-h-16 items-center justify-center gap-2 rounded-2xl border border-white/90 bg-white/70 px-2 py-3 text-xs font-bold text-slate-700 shadow-sm sm:text-sm"
                >
                  <span className="text-brand-700">{icon}</span>
                  {label}
                </div>
              ))}
            </div>
          </div>

          <div className="mx-auto mt-3 max-w-5xl rounded-[1.8rem] border border-white/85 bg-white/55 p-2 shadow-[0_28px_65px_-30px_rgba(37,44,82,0.35)] backdrop-blur-xl sm:mt-7 sm:p-3">
            <WelcomeIllustration />
          </div>

          <div className="mx-auto mt-3 grid max-w-2xl gap-3 sm:mt-5 sm:grid-cols-2 sm:gap-4">
            <Link
              href="/sign-up?role=driver"
              className="group flex min-h-14 flex-col items-center justify-center rounded-2xl border border-white/35 bg-linear-to-br from-brand-600 to-violet-700 px-4 py-2 text-center text-white shadow-[0_14px_26px_-12px_rgba(37,71,180,0.7)] transition hover:-translate-y-1 hover:shadow-[0_22px_34px_-14px_rgba(37,71,180,0.72)] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-brand-600"
            >
              <span className="text-[11px] font-medium text-white/80">Register as a</span>
              <span className="text-base font-extrabold tracking-wide">DRIVER</span>
            </Link>
            <Link
              href="/customer-entry"
              className="group flex min-h-14 flex-col items-center justify-center rounded-2xl border border-white/35 bg-linear-to-br from-emerald-600 to-teal-800 px-4 py-2 text-center text-white shadow-[0_14px_26px_-12px_rgba(4,120,87,0.62)] transition hover:-translate-y-1 hover:shadow-[0_22px_34px_-14px_rgba(4,120,87,0.7)] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-emerald-700"
            >
              <span className="text-[11px] font-medium text-white/80">Register as a</span>
              <span className="text-base font-extrabold tracking-wide">CUSTOMER</span>
            </Link>
          </div>
          <p className="mt-2 text-center text-xs font-medium text-slate-600 sm:mt-4">
            No subscription · Verified drivers · South African routes
          </p>
        </div>
      </section>
    </main>
  );
}
