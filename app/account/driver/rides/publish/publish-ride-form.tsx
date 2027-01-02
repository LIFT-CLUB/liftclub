"use client";

import { useActionState, useState } from "react";
import { createRide, getRidePricingQuote, type RidePricingQuote } from "@/lib/rides/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { CarIcon } from "@/app/_components/icons";
import { LocationCombobox } from "@/app/_components/location-combobox";
import { formatRand } from "@/lib/pricing";

type Vehicle = {
  id: string;
  make: string;
  model: string;
  year: number;
  colour: string;
  seat_count: number;
};

type Props = {
  vehicles: Vehicle[];
  locations: string[];
  suggestionsError?: string;
};

export function PublishRideForm({ vehicles, locations, suggestionsError }: Props) {
  const [state, action, isPending] = useActionState(createRide, {});
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [quote, setQuote] = useState<RidePricingQuote | null>(null);
  const [quoteMessage, setQuoteMessage] = useState("");
  const [isQuoting, setIsQuoting] = useState(false);

  async function estimateFare() {
    setQuote(null);
    setQuoteMessage("");
    setIsQuoting(true);
    try {
      const result = await getRidePricingQuote(origin, destination);
      if (result.status === "success" && result.quote) setQuote(result.quote);
      else setQuoteMessage(result.message ?? "Could not calculate the fare.");
    } finally {
      setIsQuoting(false);
    }
  }

  if (vehicles.length === 0) {
    return (
      <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-6 text-center">
        <CarIcon className="mx-auto size-8 text-slate-400" />
        <p className="mt-3 text-sm text-slate-600">Add a vehicle first to publish rides.</p>
        <a href="/account/driver" className="mt-4 inline-block text-sm font-medium text-brand-600 hover:text-brand-700">
          Go to driver profile
        </a>
      </div>
    );
  }

  return (
    <form action={action} className="mt-6 space-y-5">
      {state.message && <Alert>{state.message}</Alert>}
      {suggestionsError && (
        <p role="status" className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {suggestionsError}
        </p>
      )}

      <div>
        <label htmlFor="vehicleId" className="block text-sm font-medium text-slate-700">Vehicle</label>
        <select
          id="vehicleId"
          name="vehicleId"
          required
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        >
          <option value="">Select a vehicle</option>
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.year} {v.make} {v.model} ({v.colour}) - {v.seat_count} seats
            </option>
          ))}
        </select>
        {state.errors?.vehicleId && <p className="mt-1 text-sm text-red-600">{state.errors.vehicleId}</p>}
      </div>

      <div>
        <LocationCombobox
          id="originAddress"
          name="originAddress"
          required
          label="Pickup Location"
          value={origin}
          onChange={setOrigin}
          options={locations}
          placeholder="Search a suburb, landmark, or address"
        />
        {state.errors?.originAddress && <p className="mt-1 text-sm text-red-600">{state.errors.originAddress}</p>}
      </div>

      <div>
        <LocationCombobox
          id="destinationAddress"
          name="destinationAddress"
          required
          label="Destination"
          value={destination}
          onChange={setDestination}
          options={locations}
          placeholder="Search a suburb, landmark, or address"
          accent="green"
        />
        {state.errors?.destinationAddress && <p className="mt-1 text-sm text-red-600">{state.errors.destinationAddress}</p>}
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-sm font-semibold text-slate-900">Fixed per-seat pricing</p>
        <p className="mt-1 text-sm text-slate-600">
          Total = driving distance × R6.50/km × passengers. Package prices are per seat, use one-way trips, and have no discount; multiply by passengers for the package total.
        </p>
        <button
          type="button"
          onClick={() => void estimateFare()}
          disabled={isQuoting || !origin.trim() || !destination.trim()}
          className="mt-3 rounded-lg border border-brand-200 bg-white px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isQuoting ? "Calculating fare…" : "Calculate route and package fares"}
        </button>
        {quoteMessage && <p role="alert" className="mt-3 text-sm text-red-700">{quoteMessage}</p>}
        {quote && (
          <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            <div className="rounded-lg bg-white p-3">
              <dt className="text-slate-500">Route distance</dt>
              <dd className="font-semibold text-slate-900">{(quote.distanceMeters / 1000).toFixed(2)} km</dd>
            </div>
            <div className="rounded-lg bg-white p-3">
              <dt className="text-slate-500">Estimated driving time</dt>
              <dd className="font-semibold text-slate-900">{formatDuration(quote.drivingDurationSeconds)}</dd>
            </div>
            <div className="rounded-lg bg-white p-3">
              <dt className="text-slate-500">One-way fare per seat</dt>
              <dd className="font-semibold text-slate-900">{formatRand(quote.farePerSeatCents)}</dd>
            </div>
            <div className="rounded-lg bg-white p-3">
              <dt className="text-slate-500">Driver payout per seat</dt>
              <dd className="font-semibold text-slate-900">{formatRand(quote.driverPayoutPerSeatCents)}</dd>
            </div>
            <div className="rounded-lg bg-white p-3">
              <dt className="text-slate-500">LiftClub gross contribution per seat</dt>
              <dd className="font-semibold text-slate-900">{formatRand(quote.companyMarginPerSeatCents)}</dd>
            </div>
            <div className="rounded-lg bg-white p-3">
              <dt className="text-slate-500">Weekly · 5 one-way trips</dt>
              <dd className="font-semibold text-slate-900">{formatRand(quote.packages.weeklyCents)} per seat</dd>
            </div>
            <div className="rounded-lg bg-white p-3">
              <dt className="text-slate-500">Two weeks · 10 one-way trips</dt>
              <dd className="font-semibold text-slate-900">{formatRand(quote.packages.twoWeekCents)} per seat</dd>
            </div>
            <div className="rounded-lg bg-white p-3 sm:col-span-2">
              <dt className="text-slate-500">Monthly · choose 20, 21 or 22 one-way trips</dt>
              <dd className="mt-1 flex flex-wrap gap-x-4 gap-y-1 font-semibold text-slate-900">
                {quote.packages.monthlyCents.map(({ days, total }) => (
                  <span key={days}>{days} days: {formatRand(total)} per seat</span>
                ))}
              </dd>
            </div>
          </dl>
        )}
      </div>

      <div>
        <label htmlFor="departureTime" className="block text-sm font-medium text-slate-700">Departure Time</label>
        <input
          type="datetime-local"
          id="departureTime"
          name="departureTime"
          required
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />
        {state.errors?.departureTime && <p className="mt-1 text-sm text-red-600">{state.errors.departureTime}</p>}
      </div>

      <div>
        <label htmlFor="availableSeats" className="block text-sm font-medium text-slate-700">Available Seats</label>
        <input
          type="number"
          id="availableSeats"
          name="availableSeats"
          required
          min="1"
          max="8"
          placeholder="4"
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />
        {state.errors?.availableSeats && <p className="mt-1 text-sm text-red-600">{state.errors.availableSeats}</p>}
      </div>

      <p className="rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-900">
        The fare is calculated automatically from the driving distance at R6.50 per seat-kilometre.
        Drivers receive R4.50 per seat-kilometre; LiftClub&apos;s R2.00 share is before operating costs.
      </p>

      <div>
        <label htmlFor="notes" className="block text-sm font-medium text-slate-700">Notes (optional)</label>
        <textarea
          id="notes"
          name="notes"
          rows={2}
          placeholder="Any additional info for passengers..."
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
      >
        {isPending ? "Publishing..." : "Publish Ride"}
      </button>
    </form>
  );
}

function formatDuration(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes ? `${hours} hr ${remainingMinutes} min` : `${hours} hr`;
}
