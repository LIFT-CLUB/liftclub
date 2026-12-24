"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getDrivingDurationSeconds, GoogleMapsError, type Coordinates } from "@/lib/maps/google";

export type TripLocation = {
  user_id: string;
  latitude: number;
  longitude: number;
  accuracy_meters: number | null;
  updated_at: string;
};

export type LocationState = {
  status?: "error" | "success";
  message?: string;
};

async function getActiveRideAccess(rideId: string) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { supabase, userId: null, allowed: false, error: null };

  const { data: allowed, error } = await supabase.rpc("is_active_ride_participant", {
    target_ride_id: rideId,
  });
  return { supabase, userId, allowed: allowed === true, error };
}

export async function getRideLocations(rideId: string): Promise<TripLocation[]> {
  const { supabase, userId, allowed, error } = await getActiveRideAccess(rideId);
  if (!userId) throw new Error("Sign in to view trip locations.");
  if (error) throw new Error("Could not verify access to this trip.");
  if (!allowed) throw new Error("Trip location sharing is only available to participants of an active ride.");

  const { data, error: locationsError } = await supabase
    .from("trip_locations")
    .select("user_id, latitude, longitude, accuracy_meters, updated_at")
    .eq("ride_id", rideId)
    .order("updated_at", { ascending: false });

  if (locationsError) throw new Error("Could not load shared trip locations.");
  return data ?? [];
}

export async function getRideEta(
  rideId: string,
  driverLocation: Coordinates,
  pickupLocation: Coordinates,
): Promise<{ durationSeconds?: number; message?: string }> {
  const { userId, allowed, error } = await getActiveRideAccess(rideId);
  if (!userId) return { message: "Sign in to view the trip ETA." };
  if (error) return { message: "Could not verify access to this trip." };
  if (!allowed) return { message: "The ETA is only available to trip participants." };

  try {
    return {
      durationSeconds: await getDrivingDurationSeconds(driverLocation, pickupLocation),
    };
  } catch (etaError) {
    if (etaError instanceof GoogleMapsError) return { message: etaError.message };
    throw etaError;
  }
}

export async function verifyBookingPickupPin(
  bookingId: string,
  pin: string,
): Promise<LocationState> {
  if (!/^[0-9]{6}$/.test(pin)) {
    return { status: "error", message: "Enter the six-digit pickup PIN from the rider." };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) {
    return { status: "error", message: "Sign in to verify the pickup PIN." };
  }
  const { data, error } = await supabase.rpc("verify_booking_pickup_pin", {
    target_booking_id: bookingId,
    provided_pin: pin,
  });
  if (error) return { status: "error", message: "Could not verify the pickup PIN. Try again." };
  if (data === "locked") {
    return { status: "error", message: "Too many incorrect PINs. Wait 15 minutes before trying again." };
  }
  if (data === "not_found") {
    return { status: "error", message: "This accepted booking is not available for pickup verification." };
  }
  if (data !== "verified") {
    return { status: "error", message: "That pickup PIN does not match. Check with the rider and try again." };
  }
  return { status: "success", message: "Pickup verified. You can start the ride once all accepted riders are verified." };
}

export async function shareRideLocation(
  rideId: string,
  latitude: number,
  longitude: number,
  accuracyMeters: number | null
): Promise<LocationState> {
  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180 ||
    (accuracyMeters !== null && (!Number.isFinite(accuracyMeters) || accuracyMeters < 0 || accuracyMeters > 10000))
  ) {
    return { status: "error", message: "The device returned an invalid location." };
  }

  const { supabase, userId, allowed, error } = await getActiveRideAccess(rideId);
  if (!userId) return { status: "error", message: "Sign in before sharing your location." };
  if (error) return { status: "error", message: "Could not verify access to this trip." };
  if (!allowed) return { status: "error", message: "Location sharing is only available to participants of an active ride." };

  const { error: saveError } = await supabase.from("trip_locations").upsert(
    {
      ride_id: rideId,
      user_id: userId,
      latitude,
      longitude,
      accuracy_meters: accuracyMeters,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "ride_id,user_id" }
  );
  if (saveError) return { status: "error", message: "Could not share your location. Try again." };

  revalidatePath("/account/rides/[id]", "page");
  revalidatePath("/account/driver/rides/[id]", "page");
  return { status: "success", message: "Your location is being shared with trip participants." };
}

export async function stopSharingRideLocation(rideId: string): Promise<LocationState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to manage location sharing." };

  const { error } = await supabase
    .from("trip_locations")
    .delete()
    .eq("ride_id", rideId)
    .eq("user_id", userId);

  if (error) return { status: "error", message: "Could not stop sharing your location." };
  revalidatePath("/account/rides/[id]", "page");
  revalidatePath("/account/driver/rides/[id]", "page");
  return { status: "success", message: "Location sharing stopped and your saved point was removed." };
}
