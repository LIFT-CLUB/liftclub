"use client";

import { useState } from "react";
import Link from "next/link";
import { requestToJoinRide, type RideState } from "@/lib/rides/actions";
import { MapPinIcon, ClockIcon, CarIcon, BanknoteIcon, UserIcon } from "@/app/_components/icons";
import { RecurringBookingForm } from "./recurring-booking-form";
import { formatRand } from "@/lib/pricing";

type Ride = {
  id: string;
  origin_address: string;
  destination_address: string;
  departure_time: string;
  available_seats: number;
  price_per_seat_cents: number;
  route_distance_meters: number | null;
  notes: string | null;
  profiles: { id: string; full_name: string } | { id: string; full_name: string }[] | null;
  vehicles: {
    id: string;
    make: string;
    model: string;
    year: number;
    colour: string;
    registration_number: string;
    is_active: boolean;
  } | {
    id: string;
    make: string;
    model: string;
    year: number;
    colour: string;
    registration_number: string;
    is_active: boolean;
  }[] | null;
  driverRatingSummary: { average: number; count: number };
};

export function SearchResults({ rides }: { rides: Ride[] }) {
  if (rides.length === 0) {
    return (
      <section aria-labelledby="no-rides-heading" className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <CarIcon className="mx-auto size-10 text-slate-400" />
        <h2 id="no-rides-heading" className="mt-3 text-lg font-semibold text-slate-900">No rides found for this search</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
          Try a different date or departure time, adjust your route, or browse all upcoming rides.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <a href="#ride-search-form" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Change search
          </a>
          <Link href="/search?seats=1" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
            Browse upcoming rides
          </Link>
        </div>
      </section>
    );
  }
  return <div className="space-y-4"><p className="text-sm text-slate-600">{rides.length} ride{rides.length > 1 ? "s" : ""} found</p><div className="space-y-3">{rides.map((ride) => <RideCard key={ride.id} ride={ride} />)}</div></div>;
}

function RideCard({ ride }: { ride: Ride }) {
  const [showForm, setShowForm] = useState(false);
  const [state, setState] = useState<RideState | null>(null);
  const [seats, setSeats] = useState(1);
  const [pickup, setPickup] = useState("");
  const [dropoff, setDropoff] = useState("");
  const [notes, setNotes] = useState("");
  const [showGoogleMap, setShowGoogleMap] = useState(false);
  const departure = new Date(ride.departure_time);
  const vehicle = Array.isArray(ride.vehicles) ? ride.vehicles[0] : ride.vehicles;
  const driver = Array.isArray(ride.profiles) ? ride.profiles[0] : ride.profiles;

  async function handleBooking() {
    const result = await requestToJoinRide(ride.id, seats, pickup, dropoff, notes);
    setState(result);
    if (result.status === "success") setShowForm(false);
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      {state?.message && <div className={`mb-4 rounded-lg px-4 py-3 text-sm ${state.status === "success" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{state.message}</div>}
      {state?.message === "Sign in to request a ride." && (
        <Link href="/sign-in?next=%2Fsearch" className="mb-4 inline-flex rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
          Sign in to book
        </Link>
      )}
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          {vehicle && (
            <div className="rounded-xl border border-brand-100 bg-brand-50/70 p-3">
              <p className="text-xs font-semibold text-slate-800">
                {vehicle.year} {vehicle.make} {vehicle.model} ({vehicle.colour})
              </p>
              <p className="mt-1 text-xs text-slate-700">Registration plate: <strong>{vehicle.registration_number}</strong></p>
              <p className="mt-1 text-[11px] text-slate-600">Before boarding, make sure the car and plate match these details.</p>
            </div>
          )}
          <div className="mt-2 space-y-1">
            <div className="flex items-start gap-2"><MapPinIcon className="mt-0.5 size-4 text-brand-600 shrink-0" /><p className="text-sm text-slate-900">{ride.origin_address}</p></div>
            <div className="flex items-start gap-2"><MapPinIcon className="mt-0.5 size-4 text-emerald-600 shrink-0" /><p className="text-sm text-slate-900">{ride.destination_address}</p></div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
            <span className="flex items-center gap-1.5 text-slate-600"><ClockIcon className="size-4" />{departure.toLocaleDateString()} at {departure.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
            <span className="flex items-center gap-1.5 text-slate-600"><UserIcon className="size-4" />{ride.available_seats} seat{ride.available_seats > 1 ? "s" : ""} left</span>
            <span className="flex items-center gap-1.5 font-medium text-slate-900"><BanknoteIcon className="size-4" />{formatRand(ride.price_per_seat_cents)}/seat for full route</span>
          </div>
          {ride.route_distance_meters && (
            <p className="mt-2 text-xs text-slate-500">
              {((ride.route_distance_meters ?? 0) / 1000).toFixed(1)} km route · R6.50 per passenger-km
            </p>
          )}
          {driver && (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="text-sm text-slate-500">Driver: {driver.full_name}</p>
              {ride.driverRatingSummary.count > 0 ? (
                <p className="text-xs font-medium text-violet-700">
                  {ride.driverRatingSummary.average.toFixed(1)}/5 Bayesian score · {ride.driverRatingSummary.count} revealed
                </p>
              ) : (
                <p className="text-xs text-slate-500">New driver · no revealed ratings yet</p>
              )}
            </div>
          )}
          <button
            type="button"
            aria-expanded={showGoogleMap}
            onClick={() => setShowGoogleMap((visible) => !visible)}
            className="mt-3 text-sm font-semibold text-brand-700 underline underline-offset-2"
          >
            {showGoogleMap ? "Hide Google Maps route" : "View route on Google Maps"}
          </button>
          {showGoogleMap && (
            <div className="mt-2">
              <p className="mb-2 text-xs text-slate-500">
                Loading this preview shares the route addresses with Google Maps.
              </p>
              <iframe
                title={`Google Maps route from ${ride.origin_address} to ${ride.destination_address}`}
                src={`https://maps.google.com/maps?saddr=${encodeURIComponent(ride.origin_address)}&daddr=${encodeURIComponent(ride.destination_address)}&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
                className="h-64 w-full rounded-xl border-0"
              />
            </div>
          )}
        </div>
      </div>
      {!showForm ? (
        <button onClick={() => setShowForm(true)} disabled={state?.status === "success"} className="mt-4 w-full rounded-lg bg-brand-600 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50">Book This Ride</button>
      ) : (
        <div className="mt-4 space-y-4 rounded-lg border border-slate-200 p-4">
          <h4 className="font-medium text-slate-900">Book this ride</h4>
          <div>
            <label className="block text-sm font-medium text-slate-700">Number of Seats</label>
            <select value={seats} onChange={(e) => setSeats(parseInt(e.target.value, 10))} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {Array.from({ length: Math.min(ride.available_seats, 4) }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} seat{n > 1 ? "s" : ""}</option>)}
            </select>
          </div>
          <p className="text-sm font-semibold text-slate-900">
            Estimated total: {formatRand(ride.price_per_seat_cents * seats)}
          </p>
          <div>
            <label className="block text-sm font-medium text-slate-700">Pickup Location</label>
            <input type="text" required value={pickup} onChange={(e) => setPickup(e.target.value)} maxLength={250} placeholder="Where should the driver pick you up?" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {state?.errors?.pickupAddress && <p className="mt-1 text-sm text-red-600">{state.errors.pickupAddress}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Drop-off Location</label>
            <input type="text" required value={dropoff} onChange={(e) => setDropoff(e.target.value)} maxLength={250} placeholder="Where should the driver drop you off?" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {state?.errors?.dropoffAddress && <p className="mt-1 text-sm text-red-600">{state.errors.dropoffAddress}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Notes (optional)</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={2} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex gap-3">
            <button onClick={handleBooking} className="flex-1 rounded-lg bg-brand-600 py-2 text-sm font-medium text-white hover:bg-brand-700">Send Request</button>
            <button onClick={() => setShowForm(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
          </div>
        </div>
      )}
      <RecurringBookingForm ride={ride} />
    </div>
  );
}
