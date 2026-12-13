"use client";

import { useState } from "react";
import Link from "next/link";
import { requestToJoinRide, type RideState } from "@/lib/rides/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { MapPinIcon, ClockIcon, CarIcon, BanknoteIcon, UserIcon, CheckIcon, XIcon } from "@/app/_components/icons";

type Ride = {
  id: string;
  origin_address: string;
  destination_address: string;
  departure_time: string;
  available_seats: number;
  price_per_seat: number;
  notes: string | null;
  profiles: {
    id: string;
    full_name: string;
  } | null;
  vehicles: {
    id: string;
    make: string;
    model: string;
    year: number;
    colour: string;
  } | null;
};

type Props = {
  rides: Ride[];
  searchParams: { origin?: string; destination?: string; date?: string };
};

export function SearchResults({ rides, searchParams }: Props) {
  if (rides.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center">
        <CarIcon className="mx-auto size-10 text-slate-400" />
        <p className="mt-3 text-sm text-slate-600">No rides found for your search.</p>
        <p className="mt-1 text-sm text-slate-500">Try different locations or dates.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">{rides.length} ride{rides.length > 1 ? "s" : ""} found</p>

      <div className="space-y-3">
        {rides.map((ride) => (
          <RideCard key={ride.id} ride={ride} searchParams={searchParams} />
        ))}
      </div>
    </div>
  );
}

function RideCard({ ride, searchParams }: { ride: Ride; searchParams: { origin?: string; destination?: string; date?: string } }) {
  const [showBookingForm, setShowBookingForm] = useState(false);
  const [state, setState] = useState<RideState | null>(null);
  const [seats, setSeats] = useState(1);
  const [pickupAddress, setPickupAddress] = useState(searchParams.origin || "");
  const [notes, setNotes] = useState("");

  const departure = new Date(ride.departure_time);

  async function handleBooking() {
    const result = await requestToJoinRide(ride.id, seats, pickupAddress, notes);
    setState(result);
    if (result.status === "success") {
      setShowBookingForm(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      {state?.message && (
        <Alert tone={state.status === "success" ? "success" : "error"} className="mb-4">
          {state.message}
        </Alert>
      )}

      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            {ride.vehicles && (
              <span className="text-xs text-slate-500">
                {ride.vehicles.year} {ride.vehicles.make} {ride.vehicles.model} ({ride.vehicles.colour})
              </span>
            )}
          </div>

          <div className="mt-2 space-y-1">
            <div className="flex items-start gap-2">
              <MapPinIcon className="mt-0.5 size-4 text-brand-600 shrink-0" />
              <p className="text-sm text-slate-900">{ride.origin_address}</p>
            </div>
            <div className="flex items-start gap-2">
              <MapPinIcon className="mt-0.5 size-4 text-emerald-600 shrink-0" />
              <p className="text-sm text-slate-900">{ride.destination_address}</p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
            <span className="flex items-center gap-1.5 text-slate-600">
              <ClockIcon className="size-4" />
              {departure.toLocaleDateString()} at {departure.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
            <span className="flex items-center gap-1.5 text-slate-600">
              <UserIcon className="size-4" />
              {ride.available_seats} seat{ride.available_seats > 1 ? "s" : ""} left
            </span>
            <span className="flex items-center gap-1.5 font-medium text-slate-900">
              <BanknoteIcon className="size-4" />
              R{ride.price_per_seat}/seat
            </span>
          </div>

          {ride.profiles && (
            <p className="mt-2 text-sm text-slate-500">Driver: {ride.profiles.full_name}</p>
          )}

          {ride.notes && (
            <p className="mt-2 text-sm text-slate-500 italic">"{ride.notes}"</p>
          )}
        </div>
      </div>

      {!showBookingForm ? (
        <button
          onClick={() => setShowBookingForm(true)}
          disabled={state?.status === "success"}
          className="mt-4 w-full rounded-lg bg-brand-600 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          Book This Ride
        </button>
      ) : (
        <div className="mt-4 space-y-4 rounded-lg border border-slate-200 p-4">
          <h4 className="font-medium text-slate-900">Book this ride</h4>

          <div>
            <label htmlFor={`seats-${ride.id}`} className="block text-sm font-medium text-slate-700">
              Number of Seats
            </label>
            <select
              id={`seats-${ride.id}`}
              value={seats}
              onChange={(e) => setSeats(parseInt(e.target.value, 10))}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            >
              {Array.from({ length: Math.min(ride.available_seats, 8) }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>{n} seat{n > 1 ? "s" : ""}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`pickup-${ride.id}`} className="block text-sm font-medium text-slate-700">
              Your Pickup Location
            </label>
            <input
              type="text"
              id={`pickup-${ride.id}`}
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              placeholder="Where should the driver pick you up?"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <div>
            <label htmlFor={`notes-${ride.id}`} className="block text-sm font-medium text-slate-700">
              Notes for the Driver (optional)
            </label>
            <textarea
              id={`notes-${ride.id}`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Any special requests..."
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleBooking}
              className="flex-1 rounded-lg bg-brand-600 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              Send Request
            </button>
            <button
              onClick={() => setShowBookingForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
