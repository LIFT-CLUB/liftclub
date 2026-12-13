"use client";

import { useState } from "react";
import Link from "next/link";
import { useActionState } from "react";
import { createRide, updateRide, cancelRide, type RideState } from "@/lib/rides/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { PlusIcon, CarIcon, MapPinIcon, ClockIcon, BanknoteIcon, TrashIcon, EditIcon } from "@/app/_components/icons";

type Vehicle = {
  id: string;
  make: string;
  model: string;
  year: number;
  colour: string;
  seat_count: number;
};

type Ride = {
  id: string;
  origin_address: string;
  destination_address: string;
  departure_time: string;
  available_seats: number;
  price_per_seat: number;
  status: string;
  notes: string | null;
  vehicles: {
    id: string;
    make: string;
    model: string;
    year: number;
    colour: string;
  } | null;
};

type Props = {
  vehicles: Vehicle[];
  rides: Ride[];
};

export function MyRidesList({ vehicles, rides }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editingRide, setEditingRide] = useState<Ride | null>(null);
  const [state, action, isPending] = useActionState(createRide, {});

  const now = new Date();
  const upcomingRides = rides.filter((r) => r.status === "scheduled" && new Date(r.departure_time) >= now);
  const pastRides = rides.filter((r) => r.status !== "scheduled" || new Date(r.departure_time) < now);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Rides</h1>
          <p className="mt-1 text-slate-600">Manage your scheduled rides.</p>
        </div>
        {!showForm && (
          <Link href="/account/driver/rides/publish" className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
            <PlusIcon className="size-4" />Publish Ride
          </Link>
        )}
      </div>

      {state.message && <Alert tone={state.status === "success" ? "success" : "error"}>{state.message}</Alert>}

      {vehicles.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center">
          <CarIcon className="mx-auto size-10 text-slate-400" />
          <p className="mt-3 text-sm text-slate-600">Add a vehicle first before publishing rides.</p>
          <Link href="/account/driver" className="mt-4 inline-block text-sm font-medium text-brand-600 hover:text-brand-700">
            Add vehicle
          </Link>
        </div>
      )}

      {vehicles.length > 0 && rides.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center">
          <MapPinIcon className="mx-auto size-10 text-slate-400" />
          <p className="mt-3 text-sm text-slate-600">No rides published yet.</p>
          <Link href="/account/driver/rides/publish" className="mt-4 inline-block text-sm font-medium text-brand-600 hover:text-brand-700">
            Publish your first ride
          </Link>
        </div>
      )}

      {upcomingRides.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-medium text-slate-700">Upcoming</h2>
          {upcomingRides.map((ride) => (
            <RideCard key={ride.id} ride={ride} />
          ))}
        </div>
      )}

      {pastRides.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-medium text-slate-700">Past</h2>
          {pastRides.map((ride) => (
            <RideCard key={ride.id} ride={ride} />
          ))}
        </div>
      )}
    </div>
  );
}

function RideCard({ ride }: { ride: Ride }) {
  const [state, formAction, isPending] = useActionState(cancelRide.bind(null, ride.id), {});

  const departure = new Date(ride.departure_time);
  const isPast = departure < new Date();
  const isCancelled = ride.status === "cancelled";

  return (
    <div className={`rounded-xl border p-4 ${isCancelled ? "border-slate-200 bg-slate-50" : "border-slate-200 bg-white"}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
              ride.status === "scheduled" ? "bg-brand-100 text-brand-700" :
              ride.status === "completed" ? "bg-emerald-100 text-emerald-700" :
              "bg-slate-100 text-slate-600"
            }`}>
              {ride.status}
            </span>
            {ride.vehicles && (
              <span className="text-xs text-slate-500">
                {ride.vehicles.year} {ride.vehicles.make} {ride.vehicles.model}
              </span>
            )}
          </div>

          <div className="mt-2 space-y-1">
            <p className="text-sm text-slate-900">
              <span className="font-medium">From:</span> {ride.origin_address}
            </p>
            <p className="text-sm text-slate-900">
              <span className="font-medium">To:</span> {ride.destination_address}
            </p>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
            <span className="flex items-center gap-1.5 text-slate-600">
              <ClockIcon className="size-4" />
              {departure.toLocaleDateString()} at {departure.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
            <span className="flex items-center gap-1.5 text-slate-600">
              <CarIcon className="size-4" />
              {ride.available_seats} seats
            </span>
            <span className="flex items-center gap-1.5 text-slate-600">
              <BanknoteIcon className="size-4" />
              R{ride.price_per_seat}/seat
            </span>
          </div>

          {ride.notes && (
            <p className="mt-2 text-sm text-slate-500">{ride.notes}</p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <a
            href={`/account/driver/rides/${ride.id}`}
            className="inline-flex items-center justify-center rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
          >
            View Details
          </a>
          {!isPast && ride.status === "scheduled" && (
            <form action={formAction}>
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
              >
                Cancel
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
