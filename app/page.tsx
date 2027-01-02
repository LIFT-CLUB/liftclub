import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Lift Club | Share the Ride. Save Together.",
  description:
    "LiftClub connects drivers who have spare seats with people going the same way.",
};

export default function Home() {
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 sm:px-6">
        <Link href="/" aria-label="LiftClub home" className="shrink-0">
          <Image
            src="/liftclub-home-logo.png"
            alt="LiftClub. Share the Ride. Save Together."
            width={563}
            height={164}
            unoptimized
            priority
            className="block h-auto w-[190px] max-w-full sm:w-[230px]"
          />
        </Link>
        <nav aria-label="Account" className="flex flex-wrap gap-2">
          <Link
            href="/sign-in"
            className="inline-flex min-h-10 items-center justify-center rounded-full border-2 border-[#0b5cab] bg-white px-4 text-sm font-semibold text-[#0b5cab] hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b5cab]"
          >
            Log in
          </Link>
          <Link
            href="/sign-up?role=driver"
            className="inline-flex min-h-10 items-center justify-center rounded-full border-2 border-[#0b5cab] bg-[#0b5cab] px-4 text-sm font-semibold text-white hover:bg-[#094d91] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b5cab]"
          >
            Driver sign up
          </Link>
          <Link
            href="/sign-up?role=rider"
            className="inline-flex min-h-10 items-center justify-center rounded-full border-2 border-[#2f7d2a] bg-[#2f7d2a] px-4 text-sm font-semibold text-white hover:bg-[#256522] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2f7d2a]"
          >
            Customer sign up
          </Link>
        </nav>
      </header>
      <main
        id="home"
        className="home-shell mx-auto w-full max-w-[1000px] px-4 py-6 sm:px-6 sm:py-8"
      >
        <section className="home-glass relative isolate overflow-hidden text-center">
          <span className="home-shine" aria-hidden="true" />
          <div className="home-float home-float-one" aria-hidden="true" />
          <div className="home-float home-float-two" aria-hidden="true" />
          <h1 className="mb-1 text-[clamp(26px,5vw,42px)] font-bold leading-tight text-[#0b5cab]">
            Share the Ride. <span className="text-[#3c9a35]">Save Together.</span>
          </h1>
          <p className="my-1 text-base text-slate-600">
            LiftClub connects drivers who have spare seats with people going the same way.
          </p>
          <div className="home-image-stage mx-auto my-4 max-w-[860px]">
            <div className="home-image-glow" aria-hidden="true" />
            <Image
              src="/liftclub-home-vehicles.jpeg"
              alt="White taxi, LiftClub ride app on a phone, and white minibus"
              width={1544}
              height={744}
              unoptimized
              priority
              className="relative mx-auto block h-auto w-full"
            />
          </div>
          <div className="home-route-decor mx-auto" aria-hidden="true">
            <span className="home-route-line" />
            <span className="home-route-node home-route-node-start" />
            <span className="home-route-node home-route-node-mid" />
            <span className="home-route-node home-route-node-end" />
            <span className="home-route-car" />
          </div>
          <div className="home-scenic-backdrop" aria-hidden="true">
            <span className="home-scenic-haze" />
          </div>
        </section>
      </main>
    </>
  );
}
