import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getProfileRole } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { RecurringRequests } from "./recurring-requests";

export const metadata: Metadata = {
  title: "Recurring Requests | LiftClub",
};

export const instant = false;

const weekdayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default async function RecurringRequestsPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/sign-in?next=/account/driver/recurring-requests");

  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) throw new Error("Could not verify your account type.");
  if (role !== "driver") redirect("/account");

  const { data: series, error: seriesError } = await supabase
    .from("recurring_booking_series")
    .select("id, rider_id, start_date, end_date, period_weeks, selected_weekdays, trip_direction, seats_requested, pickup_address, dropoff_address, notes, created_at")
    .eq("driver_id", userId)
    .eq("status", "pending")
    .order("created_at", { ascending: false });
  if (seriesError) throw new Error("Could not load recurring requests.");

  const seriesIds = (series ?? []).map((item) => item.id);
  const { data: requests, error: requestsError } = seriesIds.length
    ? await supabase
        .from("ride_requests")
        .select("id, recurring_series_id, seats_requested, status, profiles!rider_id(full_name), rides!inner(id, origin_address, destination_address, departure_time, price_per_seat_cents)")
        .in("recurring_series_id", seriesIds)
        .eq("status", "pending")
        .order("created_at", { ascending: true })
    : { data: [], error: null };
  if (requestsError) throw new Error("Could not load trips in recurring requests.");

  const recurringRequests = (series ?? []).map((item) => {
    const legs = (requests ?? [])
      .filter((request) => request.recurring_series_id === item.id)
      .map((request) => {
        const ride = Array.isArray(request.rides) ? request.rides[0] : request.rides;
        const profile = Array.isArray(request.profiles) ? request.profiles[0] : request.profiles;
        return {
          id: request.id,
          seats: request.seats_requested,
          riderName: profile?.full_name ?? "Passenger",
          ride: ride
            ? {
                id: ride.id,
                originAddress: ride.origin_address,
                destinationAddress: ride.destination_address,
                departureTime: ride.departure_time,
                pricePerSeatCents: ride.price_per_seat_cents,
              }
            : null,
        };
      });

    return {
      id: item.id,
      riderName: legs[0]?.riderName ?? "Passenger",
      startDate: item.start_date,
      endDate: item.end_date,
      periodWeeks: item.period_weeks,
      selectedWeekdays: item.selected_weekdays.map((day: number) => weekdayNames[day - 1]),
      direction: item.trip_direction,
      seats: item.seats_requested,
      pickupAddress: item.pickup_address,
      dropoffAddress: item.dropoff_address,
      notes: item.notes,
      legs,
    };
  }).filter((item) => item.legs.length > 0);

  return (
    <main id="main" className="min-h-screen flex-1 bg-slate-50">
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-8 sm:py-12">
        <div>
          <Link href="/account/driver" className="text-sm font-medium text-brand-700 hover:text-brand-800">
            Back to driver dashboard
          </Link>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">Recurring requests</h1>
          <p className="mt-1 text-slate-600">
            Review and accept or decline each standing-seat series as a group.
          </p>
        </div>
        <RecurringRequests requests={recurringRequests} />
      </div>
    </main>
  );
}
