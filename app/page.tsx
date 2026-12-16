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
    <main className="mx-auto flex min-h-screen w-full max-w-[560px] flex-col overflow-x-hidden bg-white px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-3">
      <div aria-hidden="true" className="h-5 w-full shrink-0 bg-[#111111]" />

      <section className="relative mt-1.5">
        <WelcomeIllustration />
        <header className="absolute inset-x-0 top-[4%] z-10 px-[4%]">
          <Logo size="large" />
          <p className="ml-12 -mt-1 text-[9px] font-medium tracking-wide text-slate-600 min-[420px]:ml-16 min-[420px]:-mt-4 sm:text-[10px]">
            Share the Ride. Save Together.
          </p>
        </header>
        <div className="absolute left-[4%] top-[23%] z-10 w-[47%]">
          <h1 className="text-[clamp(1.2rem,5.2vw,1.8rem)] font-extrabold leading-[1.03] tracking-tight text-slate-900">
            Join the{" "}
            <span className="text-brand-700">Lift</span>
            <span className="text-leaf-600">Club</span>
          </h1>
          <p className="mt-2 text-[clamp(0.55rem,2.4vw,0.75rem)] font-semibold leading-snug text-emerald-800">
            Drivers and customers, register today
          </p>
        </div>
      </section>

      <section
        aria-label="Create an account"
        className="w-full pt-2"
      >
        <div className="grid grid-cols-2 gap-3">
          <Link
            href="/sign-up?role=driver"
            className="group flex min-h-11 flex-col items-center justify-center rounded-lg bg-brand-600 px-2 py-1.5 text-center text-white shadow-md shadow-brand-900/10 transition hover:-translate-y-0.5 hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-brand-600"
          >
            <span className="text-[10px] font-medium text-white/85">
              Register as a
            </span>
            <span className="text-base font-extrabold leading-tight tracking-wide sm:text-lg">
              DRIVER
            </span>
          </Link>
          <Link
            href="/sign-up?role=rider"
            className="group flex min-h-11 flex-col items-center justify-center rounded-lg bg-emerald-700 px-2 py-1.5 text-center text-white shadow-md shadow-emerald-900/10 transition hover:-translate-y-0.5 hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-emerald-700"
          >
            <span className="text-[10px] font-medium text-white/85">
              Register as a
            </span>
            <span className="text-base font-extrabold leading-tight tracking-wide sm:text-lg">
              CUSTOMER
            </span>
          </Link>
        </div>
        <p className="mt-2.5 text-center text-[11px] font-semibold text-slate-700 sm:text-xs">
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
