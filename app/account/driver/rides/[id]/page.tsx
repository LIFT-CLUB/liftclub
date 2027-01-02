import type { Metadata } from "next";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { getProfileRole } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import {
  GoogleMapsError,
  isGoogleMapsDemoMode,
  optimizeRideStops,
  type Coordinates,
  type RideStop,
} from "@/lib/maps/google";
import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
import { TripDetails } from "./trip-details";

export const metadata: Metadata = {
  title: "Trip Details | LiftClub",
};

export const instant = false;

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    redirect("/sign-in");
  }

  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) throw new Error("Could not verify your account type.");
  if (role !== "driver") redirect("/account");

  const { data: ride } = await supabase
    .from("rides")
    .select(
      `id, origin_address, origin_lat, origin_lng, destination_address, destination_lat, destination_lng, departure_time, available_seats, price_per_seat, price_per_seat_cents, route_distance_meters, status, notes, created_at,
       vehicles(id, make, model, year, colour, registration_number),
       profiles!driver_id(id, full_name)`
    )
    .eq("id", id)
    .eq("driver_id", userId)
    .maybeSingle();

  if (!ride) {
    notFound();
  }

  const { data: requests, error: requestsError } = await supabase
    .from("ride_requests")
    .select(
      `id, rider_id, recurring_series_id, seats_requested, pickup_address, pickup_lat, pickup_lng, dropoff_address, dropoff_lat, dropoff_lng, notes, status, created_at,
       profiles!rider_id(id, full_name)`
    )
    .eq("ride_id", id)
    .order("created_at", { ascending: false });
  if (requestsError) throw new Error("Could not load ride requests.");

  const completedRequests = (requests ?? []).filter((request) => request.status === "completed");
  const completedRequestIds = completedRequests.map((request) => request.id);
  const bookingIds = (requests ?? []).map((request) => request.id);
  const paymentStatuses = new Map<string, "pending" | "paid" | "failed" | "abandoned" | "refunded" | "cash_pending" | "cash_paid">();
  if (bookingIds.length > 0) {
    const { data: payments, error: paymentsError } = await supabase
      .from("payment_transactions")
      .select("booking_id, status")
      .in("booking_id", bookingIds)
      .order("created_at", { ascending: false });
    if (paymentsError) throw new Error("Could not load booking payment statuses.");
    for (const payment of payments ?? []) {
      if (!paymentStatuses.has(payment.booking_id)) {
        paymentStatuses.set(payment.booking_id, payment.status as typeof paymentStatuses extends Map<string, infer T> ? T : never);
      }
    }
  }
  let riderRatings: Array<{ booking_id: string; rating: number; tags: string[]; review: string | null }> = [];
  let driverRatings: Array<{ booking_id: string; rating: number; tags: string[]; review: string | null }> = [];
  const ratingReveals = new Map<string, boolean>();
  const riderRatingSummaries = new Map<string, { average: number; count: number }>();
  if (completedRequestIds.length > 0) {
    const [
      { data: riderRatingRows, error: riderRatingsError },
      { data: driverRatingRows, error: driverRatingsError },
    ] = await Promise.all([
      supabase
        .from("rider_ratings")
        .select("booking_id, rating, tags, review")
        .in("booking_id", completedRequestIds),
      supabase
        .from("driver_ratings")
        .select("booking_id, rating, tags, review")
        .in("booking_id", completedRequestIds),
    ]);
    if (riderRatingsError || driverRatingsError) throw new Error("Could not load ride ratings.");
    riderRatings = riderRatingRows ?? [];
    driverRatings = driverRatingRows ?? [];

    const revealResults = await Promise.all(completedRequestIds.map(async (bookingId) => {
      const { data, error } = await supabase.rpc("is_ride_rating_revealed", { booking_uuid: bookingId });
      if (error) throw new Error("Could not check whether ride ratings are visible.");
      return [bookingId, Boolean(data)] as const;
    }));
    for (const [bookingId, revealed] of revealResults) ratingReveals.set(bookingId, revealed);

    const riderIds = [...new Set(completedRequests.map((request) => request.rider_id))];
    const summaryResults = await Promise.all(riderIds.map(async (riderId) => {
      const { data, error } = await supabase.rpc("get_rider_rating", { rider_uuid: riderId });
      if (error) throw new Error("Could not load passenger rating scores.");
      const summary = data?.[0];
      return [riderId, {
        average: Number(summary?.average_rating) || 3.5,
        count: Number(summary?.total_reviews) || 0,
      }] as const;
    }));
    for (const [riderId, summary] of summaryResults) riderRatingSummaries.set(riderId, summary);
  }

  const requestsWithRatings = (requests ?? []).map((request) => ({
    ...request,
    paymentStatus: paymentStatuses.get(request.id) ?? null,
    ratingRevealed: ratingReveals.get(request.id) ?? false,
    riderRating: riderRatings.find((rating) => rating.booking_id === request.id) ?? null,
    driverRating: driverRatings.find((rating) => rating.booking_id === request.id) ?? null,
    riderRatingSummary: riderRatingSummaries.get(request.rider_id) ?? { average: 3.5, count: 0 },
  }));

  const acceptedRequests = (requests ?? []).filter((request) => request.status === "accepted");
  const mapsDemoMode = isGoogleMapsDemoMode();
  const requestsForStopOrder = mapsDemoMode
    ? [...acceptedRequests].sort((a, b) => a.created_at.localeCompare(b.created_at))
    : acceptedRequests;
  let optimizedStops: RideStop[] = [];
  let stopOrderError: string | null = null;
  if (acceptedRequests.length > 0) {
    try {
      if (
        ride.origin_lat === null ||
        ride.origin_lng === null ||
        ride.destination_lat === null ||
        ride.destination_lng === null
      ) {
        throw new GoogleMapsError(
          "This ride is missing route coordinates. Re-publish it with valid start and destination addresses.",
        );
      }

      const stops: RideStop[] = requestsForStopOrder.flatMap((request) => {
        const riderName = request.profiles?.[0]?.full_name ?? "Passenger";
        if (
          request.pickup_lat === null ||
          request.pickup_lng === null ||
          request.dropoff_lat === null ||
          request.dropoff_lng === null ||
          !request.pickup_address ||
          !request.dropoff_address
        ) {
          throw new GoogleMapsError(
            "A confirmed passenger is missing a geocoded pickup or drop-off. Ask them to submit their addresses again.",
          );
        }
        return [
          {
            requestId: request.id,
            riderName,
            type: "pickup" as const,
            address: request.pickup_address,
            latitude: request.pickup_lat,
            longitude: request.pickup_lng,
          },
          {
            requestId: request.id,
            riderName,
            type: "dropoff" as const,
            address: request.dropoff_address,
            latitude: request.dropoff_lat,
            longitude: request.dropoff_lng,
          },
        ];
      });

      optimizedStops = await optimizeRideStops(
        {
          latitude: ride.origin_lat,
          longitude: ride.origin_lng,
        } satisfies Coordinates,
        {
          latitude: ride.destination_lat,
          longitude: ride.destination_lng,
        } satisfies Coordinates,
        stops,
      );
    } catch (error) {
      if (error instanceof GoogleMapsError) stopOrderError = error.message;
      else throw error;
    }
  }

  const { data: contacts, error: contactsError } = await supabase
    .from("trusted_contacts")
    .select("id, name, phone")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (contactsError) throw new Error("Could not load trusted contacts.");

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-16">
          <div className="mb-6">
            <Link href="/account/driver/rides" className="text-sm text-slate-500 hover:text-slate-700">
              Back to my rides
            </Link>
          </div>
          <TripDetails
            ride={ride}
            requests={requestsWithRatings}
            optimizedStops={optimizedStops}
            stopOrderError={stopOrderError}
            mapsDemoMode={mapsDemoMode}
            contacts={contacts ?? []}
            currentUserId={userId}
          />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
