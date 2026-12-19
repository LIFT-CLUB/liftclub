import type { Metadata } from "next";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { getProfileRole } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import {
  GoogleMapsError,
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
      `id, seats_requested, pickup_address, pickup_lat, pickup_lng, dropoff_address, dropoff_lat, dropoff_lng, notes, status, created_at,
       profiles!rider_id(id, full_name)`
    )
    .eq("ride_id", id)
    .order("created_at", { ascending: false });
  if (requestsError) throw new Error("Could not load ride requests.");

  const acceptedRequests = (requests ?? []).filter((request) => request.status === "accepted");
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

      const stops: RideStop[] = acceptedRequests.flatMap((request) => {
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
            requests={requests || []}
            optimizedStops={optimizedStops}
            stopOrderError={stopOrderError}
            contacts={contacts ?? []}
            currentUserId={userId}
          />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
