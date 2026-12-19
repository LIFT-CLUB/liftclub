"use client";

import Link from "next/link";
import { useRef, useSyncExternalStore, type KeyboardEvent } from "react";
import { ArrowRightIcon, CheckIcon, ClockIcon, StarIcon } from "./icons";

type Audience = "commuters" | "drivers";

const audiences: Audience[] = ["commuters", "drivers"];

const content: Record<
  Audience,
  { heading: string; intro: string; steps: { title: string; body: string }[]; cta: { label: string; href: string } }
> = {
  commuters: {
    heading: "Book a seat on a ride that's already going",
    intro: "Ride every morning or just a few days a week. Your bookings, updates and ratings live in one place.",
    steps: [
      { title: "Search your route", body: "Enter where you start and where you're going to see upcoming rides, seats left and the price per seat." },
      { title: "Request a seat", body: "Choose up to four seats, set your pickup point and add a note for the driver." },
      { title: "Get a quick answer", body: "Drivers have 15 minutes to reply. You're notified the moment they accept or decline." },
      { title: "Ride, then rate", body: "Rate your driver after the trip. Ratings stay hidden until you've both rated, so they stay honest." },
    ],
    cta: { label: "Create a rider account", href: "/sign-up?role=rider" },
  },
  drivers: {
    heading: "Share the seats you're already driving",
    intro: "Turn your daily drive into shared fuel money. You choose the route, the time, the seats and the price.",
    steps: [
      { title: "Sign up and add your car", body: "Create a driver account and add your vehicle's make, model, colour, plate and seats." },
      { title: "Upload your documents", body: "Driver's licence, PrDP, ID, vehicle registration, licence disc, roadworthy certificate and insurance." },
      { title: "Get approved", body: "Our team reviews each document. We'll notify you once you and your vehicle are approved." },
      { title: "Post rides, accept riders", body: "Set your departure time and seats. LiftClub calculates the fare from route distance at R6.50 per seat-kilometre." },
    ],
    cta: { label: "Become a driver", href: "/sign-up?role=driver" },
  },
};

// The selected tab lives in the URL hash (#commuters or #drivers), so the
// header and footer links can open a tab, on this page or from another one.
function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function readHash() {
  return window.location.hash.slice(1);
}

export function HowItWorks() {
  const hash = useSyncExternalStore(subscribeToHash, readHash, () => "");
  const audience: Audience = hash === "drivers" ? "drivers" : "commuters";
  const tabRefs = useRef<Record<Audience, HTMLButtonElement | null>>({ commuters: null, drivers: null });

  function select(next: Audience) {
    // replaceState does not fire hashchange, so announce the change ourselves.
    window.history.replaceState(window.history.state, "", `#${next}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const index = audiences.indexOf(audience);
    const next = audiences[(index + (event.key === "ArrowRight" ? 1 : -1) + audiences.length) % audiences.length];
    select(next);
    tabRefs.current[next]?.focus();
  }

  const active = content[audience];

  return (
    <section id="how-it-works" className="relative scroll-mt-16 py-20 sm:py-24">
      <span id="commuters" className="absolute top-0 scroll-mt-16" aria-hidden="true" />
      <span id="drivers" className="absolute top-0 scroll-mt-16" aria-hidden="true" />

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              One platform for riders and drivers.
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-slate-600">
              See how LiftClub works for everyday commuters and for the drivers
              who share their seats.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Choose who LiftClub is for"
            className="inline-flex self-start rounded-full border border-slate-200 bg-slate-100 p-1 md:self-auto"
          >
            {audiences.map((value) => {
              const selected = value === audience;
              return (
                <button
                  key={value}
                  ref={(node) => {
                    tabRefs.current[value] = node;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${value}`}
                  aria-selected={selected}
                  aria-controls="audience-panel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => select(value)}
                  onKeyDown={onTabKeyDown}
                  className={`rounded-full px-5 py-2 text-sm font-medium capitalize transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                    selected ? "bg-white text-brand-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {value}
                </button>
              );
            })}
          </div>
        </div>

        <div
          id="audience-panel"
          role="tabpanel"
          aria-labelledby={`tab-${audience}`}
          className="mt-10 grid grid-cols-1 gap-10 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10 lg:grid-cols-2 lg:gap-14"
        >
          <div>
            <h3 className="text-2xl font-semibold tracking-tight text-slate-900">{active.heading}</h3>
            <p className="mt-3 text-slate-600">{active.intro}</p>

            <ol className="mt-8 space-y-6">
              {active.steps.map((step, i) => (
                <li key={step.title} className="flex gap-4">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-semibold text-white">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900">{step.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            <Link
              href={active.cta.href}
              className="mt-9 inline-flex items-center gap-2 rounded-full bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-brand-600/30 transition-colors hover:bg-brand-700"
            >
              {active.cta.label}
              <ArrowRightIcon className="size-4" />
            </Link>
          </div>

          <div className="grid place-items-center rounded-2xl bg-linear-to-br from-brand-50 to-brand-100/70 p-6 sm:p-10">
            {audience === "commuters" ? <BookingPreview /> : <DriverChecklist />}
          </div>
        </div>
      </div>
    </section>
  );
}

const bookingTimeline = [
  { label: "Seat requested", detail: "Mon 06:58", done: true },
  { label: "Accepted by Thabo M.", detail: "Mon 07:03", done: true },
  { label: "Pickup · Braamfontein", detail: "Tue 07:45", done: false },
  { label: "Rate your trip", detail: "After drop-off", done: false },
];

function BookingPreview() {
  return (
    <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl shadow-brand-900/10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-400 uppercase">Your booking</p>
          <p className="mt-1 font-semibold text-slate-900">Braamfontein → Sandton</p>
        </div>
        <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">
          Accepted
        </span>
      </div>

      <ol className="mt-5 space-y-4">
        {bookingTimeline.map((item) => (
          <li key={item.label} className="flex items-center gap-3">
            <span
              className={`grid size-6 shrink-0 place-items-center rounded-full ${
                item.done ? "bg-brand-600 text-white" : "border-2 border-slate-200 text-slate-300"
              }`}
            >
              {item.done ? <CheckIcon className="size-3.5" /> : <ClockIcon className="size-3.5" />}
            </span>
            <span className={`flex-1 text-sm ${item.done ? "text-slate-900" : "text-slate-500"}`}>{item.label}</span>
            <span className="text-xs text-slate-400">{item.detail}</span>
          </li>
        ))}
      </ol>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
        <span className="text-slate-500">1 seat × R42</span>
        <span className="font-semibold text-slate-900">R42</span>
      </div>
      <div className="mt-3 flex items-center gap-1 text-amber-400" aria-label="Driver rating 4.9 out of 5">
        {[0, 1, 2, 3, 4].map((i) => (
          <StarIcon key={i} className="size-4 fill-current" />
        ))}
        <span className="ml-1.5 text-xs text-slate-500">4.9 driver rating</span>
      </div>
    </div>
  );
}

const checklist = [
  { label: "Driver's licence", status: "Approved" },
  { label: "PrDP", status: "Approved" },
  { label: "ID document", status: "Approved" },
  { label: "Vehicle registration", status: "In review" },
  { label: "Roadworthy certificate", status: "In review" },
  { label: "Insurance", status: "To upload" },
] as const;

const statusStyle = {
  Approved: "bg-emerald-100 text-emerald-800",
  "In review": "bg-amber-100 text-amber-800",
  "To upload": "bg-slate-100 text-slate-600",
};

function DriverChecklist() {
  return (
    <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl shadow-brand-900/10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-400 uppercase">Driver checklist</p>
          <p className="mt-1 font-semibold text-slate-900">3 of 6 approved</p>
        </div>
        <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800">
          Pending review
        </span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full w-1/2 rounded-full bg-brand-600" />
      </div>
      <ul className="mt-5 space-y-3">
        {checklist.map((item) => (
          <li key={item.label} className="flex items-center justify-between gap-3 text-sm">
            <span className="text-slate-700">{item.label}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusStyle[item.status]}`}>
              {item.status}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
