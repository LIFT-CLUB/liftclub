"use client";

import { useActionState } from "react";
import { createRide } from "@/lib/rides/actions";
import type { RideState } from "@/lib/rides/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { CarIcon } from "@/app/_components/icons";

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
};

export function PublishRideForm({ vehicles }: Props) {
  const [state, action, isPending] = useActionState(createRide, {});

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
        <label htmlFor="originAddress" className="block text-sm font-medium text-slate-700">Pickup Location</label>
        <input
          type="text"
          id="originAddress"
          name="originAddress"
          required
          placeholder="e.g., Sandton City Mall, Johannesburg"
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />
        {state.errors?.originAddress && <p className="mt-1 text-sm text-red-600">{state.errors.originAddress}</p>}
      </div>

      <div>
        <label htmlFor="destinationAddress" className="block text-sm font-medium text-slate-700">Destination</label>
        <input
          type="text"
          id="destinationAddress"
          name="destinationAddress"
          required
          placeholder="e.g., Menlyn Shopping Centre, Pretoria"
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />
        {state.errors?.destinationAddress && <p className="mt-1 text-sm text-red-600">{state.errors.destinationAddress}</p>}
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

      <div className="grid gap-4 sm:grid-cols-2">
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

        <div>
          <label htmlFor="pricePerSeat" className="block text-sm font-medium text-slate-700">Price per Seat (R)</label>
          <input
            type="number"
            id="pricePerSeat"
            name="pricePerSeat"
            required
            min="1"
            placeholder="50"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
          {state.errors?.pricePerSeat && <p className="mt-1 text-sm text-red-600">{state.errors.pricePerSeat}</p>}
        </div>
      </div>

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
