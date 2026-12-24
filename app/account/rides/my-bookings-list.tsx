"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ClockIcon, CarIcon, UserIcon, BanknoteIcon } from "@/app/_components/icons";
import { formatRand } from "@/lib/pricing";

type Booking = {
  id: string;
  seats_requested: number;
  pickup_address: string | null;
  notes: string | null;
  status: string;
  created_at: string;
  rides: {
    id: string;
    origin_address: string;
    destination_address: string;
    departure_time: string;
    price_per_seat_cents: number;
    status: string;
    vehicles: {
      id: string;
      make: string;
      model: string;
      year: number;
      colour: string;
      registration_number: string;
    }[] | null;
    profiles: {
      id: string;
      full_name: string;
    }[] | null;
  }[] | null;
};

type Props = {
  bookings: Booking[];
};

export function MyBookingsList({ bookings }: Props) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setNow(Date.now()));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const upcomingBookings = now === null
    ? []
    : bookings.filter(
        (b) =>
          (b.status === "pending" || b.status === "accepted")
          && b.rides
          && b.rides[0]
          && new Date(b.rides[0].departure_time).getTime() >= now
          && b.rides[0].status === "scheduled",
      );

  const pastBookings = now === null
    ? []
    : bookings.filter((b) => !upcomingBookings.includes(b));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Rides</h1>
        <p className="mt-1 text-slate-600">View and manage your bookings.</p>
      </div>

      {bookings.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center">
          <CarIcon className="mx-auto size-10 text-slate-400" />
          <p className="mt-3 text-sm text-slate-600">No rides booked yet.</p>
          <p className="mt-1 text-sm text-slate-500">Search for a ride to get started.</p>
        </div>
      )}

      {now === null && bookings.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-medium text-slate-700">Your bookings</h2>
          {bookings.map((booking) => (
            <BookingCard key={booking.id} booking={booking} />
          ))}
        </div>
      )}

      {upcomingBookings.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-medium text-slate-700">Upcoming</h2>
          {upcomingBookings.map((booking) => (
            <BookingCard key={booking.id} booking={booking} />
          ))}
        </div>
      )}

      {pastBookings.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-medium text-slate-700">Past</h2>
          {pastBookings.map((booking) => (
            <BookingCard key={booking.id} booking={booking} />
          ))}
        </div>
      )}
    </div>
  );
}

function BookingCard({ booking }: { booking: Booking }) {
  const ride = booking.rides?.[0];

  if (!ride) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-sm text-slate-500">Ride details unavailable</p>
      </div>
    );
  }

  const departure = new Date(ride.departure_time);
  const isCancelled = booking.status === "cancelled" || ride.status === "cancelled";

  const statusColor = isCancelled
    ? "bg-slate-100 text-slate-600"
    : booking.status === "completed"
    ? "bg-emerald-100 text-emerald-700"
    : booking.status === "accepted"
    ? "bg-brand-100 text-brand-700"
    : "bg-yellow-100 text-yellow-700";

  return (
    <div className={`rounded-xl border p-4 ${isCancelled ? "border-slate-200 bg-slate-50" : "border-slate-200 bg-white"}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${statusColor}`}>
              {booking.status}
            </span>
            {ride.vehicles && ride.vehicles[0] && (
              <span className="text-xs text-slate-500">
                {ride.vehicles[0].year} {ride.vehicles[0].make} {ride.vehicles[0].model}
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
              <UserIcon className="size-4" />
              {booking.seats_requested} seat{booking.seats_requested > 1 ? "s" : ""}
            </span>
            <span className="flex items-center gap-1.5 text-slate-600">
              <BanknoteIcon className="size-4" />
              {formatRand(ride.price_per_seat_cents * booking.seats_requested)} total
            </span>
          </div>

          {ride.profiles && ride.profiles[0] && (
            <p className="mt-2 text-sm text-slate-500">Driver: {ride.profiles[0].full_name}</p>
          )}

          {booking.pickup_address && (
            <p className="mt-2 text-sm text-slate-500">Pickup: {booking.pickup_address}</p>
          )}

          {booking.notes && (
            <p className="mt-2 text-sm text-slate-500 italic">&ldquo;{booking.notes}&rdquo;</p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Link
            href={`/account/rides/${booking.id}`}
            className="inline-flex items-center justify-center rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
          >
            View Details
          </Link>
        </div>
      </div>
    </div>
  );
}
