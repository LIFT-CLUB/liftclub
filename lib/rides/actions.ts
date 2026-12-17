"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getProfileRole } from "@/lib/auth/access";
import {
  geocodeAddress,
  GoogleMapsError,
  type Coordinates,
} from "@/lib/maps/google";
import { createClient } from "@/lib/supabase/server";

export type RideState = { status?: "error" | "success"; message?: string; errors?: Partial<Record<"vehicleId" | "originAddress" | "destinationAddress" | "departureTime" | "availableSeats" | "pricePerSeat" | "pickupAddress" | "dropoffAddress" | "notes", string>> };

export async function getAvailableRideSuggestions() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("rides")
    .select("origin_address, destination_address")
    .eq("status", "scheduled")
    .gt("available_seats", 0)
    .gte("departure_time", new Date().toISOString())
    .order("departure_time", { ascending: true })
    .limit(100);

  if (error) throw new Error("Could not load available ride locations.");

  const rides = data ?? [];
  const locations = Array.from(
    new Set(
      rides.flatMap((ride) => [ride.origin_address, ride.destination_address]),
    ),
  ).sort((first, second) => first.localeCompare(second));
  const routeCounts = new Map<string, {
    origin_address: string;
    destination_address: string;
    count: number;
  }>();
  for (const ride of rides) {
    const key = `${ride.origin_address}\u0000${ride.destination_address}`;
    const route = routeCounts.get(key);
    if (route) route.count += 1;
    else {
      routeCounts.set(key, {
        origin_address: ride.origin_address,
        destination_address: ride.destination_address,
        count: 1,
      });
    }
  }
  const routes = Array.from(routeCounts.values())
    .sort((first, second) => second.count - first.count)
    .slice(0, 3)
    .map(({ origin_address, destination_address }) => ({
      origin_address,
      destination_address,
    }));

  return { locations, routes };
}

export async function getDriverRides() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return [];
  const { role, error } = await getProfileRole(supabase, userId);
  if (error) throw new Error("Could not verify your account type.");
  if (role !== "driver") return [];
  const { data } = await supabase.from("rides").select(`id, origin_address, destination_address, departure_time, available_seats, price_per_seat, status, notes, created_at, vehicles(id, make, model, year, colour, registration_number)`).eq("driver_id", userId).order("departure_time", { ascending: true });
  return data || [];
}

export async function getAvailableRides(params?: {
  origin?: string;
  destination?: string;
  date?: string;
  time?: string;
  seats?: number;
}) {
  const supabase = await createClient();
  let query = supabase.from("rides").select(`id, origin_address, destination_address, departure_time, available_seats, price_per_seat, notes, profiles!driver_id(id, full_name), vehicles(id, make, model, year, colour)`).eq("status", "scheduled").gt("available_seats", 0).gte("departure_time", new Date().toISOString()).order("departure_time", { ascending: true });
  if (params?.origin) query = query.ilike("origin_address", `%${params.origin}%`);
  if (params?.destination) query = query.ilike("destination_address", `%${params.destination}%`);
  if (params?.seats) query = query.gte("available_seats", params.seats);
  if (params?.date) {
    const start = new Date(params.date); start.setHours(0, 0, 0, 0);
    const end = new Date(params.date); end.setHours(23, 59, 59, 999);
    query = query.gte("departure_time", start.toISOString()).lte("departure_time", end.toISOString());
  }
  const { data, error } = await query.limit(50);
  if (error) throw new Error("Could not load available rides.");

  const rides = data ?? [];
  if (!params?.time) return rides;

  const formatTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Johannesburg",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return rides.filter((ride) => formatTime.format(new Date(ride.departure_time)) >= params.time!);
}

export async function createRide(_prev: RideState, formData: FormData): Promise<RideState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to publish a ride." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "driver") return { status: "error", message: "Only driver accounts can publish rides." };

  const vehicleId = formData.get("vehicleId") as string;
  const originAddress = (formData.get("originAddress") as string)?.trim();
  const destinationAddress = (formData.get("destinationAddress") as string)?.trim();
  const departureTime = formData.get("departureTime") as string;
  const availableSeats = parseInt(formData.get("availableSeats") as string, 10);
  const pricePerSeat = parseInt(formData.get("pricePerSeat") as string, 10);
  const notes = (formData.get("notes") as string)?.trim() || null;

  const errors: RideState["errors"] = {};
  if (!vehicleId) errors.vehicleId = "Choose a vehicle.";
  if (!originAddress) errors.originAddress = "Enter the pickup location.";
  if (!destinationAddress) errors.destinationAddress = "Enter the destination.";
  if (originAddress && originAddress.length > 250) errors.originAddress = "Use 250 characters or fewer.";
  if (destinationAddress && destinationAddress.length > 250) errors.destinationAddress = "Use 250 characters or fewer.";
  if (!departureTime) errors.departureTime = "Pick a departure time.";
  if (!availableSeats || availableSeats < 1) errors.availableSeats = "Enter available seats.";
  if (!pricePerSeat || pricePerSeat < 1) errors.pricePerSeat = "Enter a price per seat.";
  if (Object.keys(errors).length > 0) return { status: "error", errors };
  if (new Date(departureTime) < new Date()) return { status: "error", message: "Departure time must be in the future." };

  let originCoordinates: Coordinates;
  let destinationCoordinates: Coordinates;
  try {
    [originCoordinates, destinationCoordinates] = await Promise.all([
      geocodeAddress(originAddress),
      geocodeAddress(destinationAddress),
    ]);
  } catch (error) {
    if (error instanceof GoogleMapsError) return { status: "error", message: error.message };
    throw error;
  }

  const { data: vehicle, error: vehicleError } = await supabase
    .from("vehicles")
    .select("id, vehicle_photo_path")
    .eq("id", vehicleId)
    .eq("driver_id", userId)
    .maybeSingle();
  if (vehicleError) {
    return {
      status: "error",
      message: "Vehicle photo storage is not set up yet. Apply migration 0014_vehicle_photos.sql in Supabase.",
    };
  }
  if (!vehicle) return { status: "error", message: "Choose one of your vehicles." };
  if (!vehicle.vehicle_photo_path) {
    return { status: "error", message: "Add a clear car photo to this vehicle before publishing a ride." };
  }

  const { error } = await supabase.from("rides").insert({
    driver_id: userId,
    vehicle_id: vehicleId,
    origin_address: originAddress,
    origin_lat: originCoordinates.latitude,
    origin_lng: originCoordinates.longitude,
    destination_address: destinationAddress,
    destination_lat: destinationCoordinates.latitude,
    destination_lng: destinationCoordinates.longitude,
    departure_time: departureTime,
    available_seats: availableSeats,
    price_per_seat: pricePerSeat,
    notes,
  });
  if (error) return { status: "error", message: "Could not publish ride. Try again." };
  revalidatePath("/account/driver/rides");
  redirect("/account/driver/rides");
}

export async function startRide(rideId: string): Promise<RideState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in first." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "driver") return { status: "error", message: "Only driver accounts can start rides." };

  const { data, error } = await supabase
    .from("rides")
    .update({ status: "in_progress", updated_at: new Date().toISOString() })
    .eq("id", rideId)
    .eq("driver_id", userId)
    .eq("status", "scheduled")
    .select("id")
    .maybeSingle();

  if (error) return { status: "error", message: "Could not start this ride. Try again." };
  if (!data) return { status: "error", message: "This ride is no longer scheduled." };
  revalidateRidePages(rideId);
  return { status: "success", message: "Ride started. Location sharing is available if you opt in." };
}

export async function completeRide(rideId: string): Promise<RideState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in first." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "driver") return { status: "error", message: "Only driver accounts can manage rides." };

  const { data: completed, error } = await supabase.rpc("complete_driver_ride", {
    target_ride_id: rideId,
  });
  if (error) return { status: "error", message: "Could not mark ride as completed." };
  if (!completed) return { status: "error", message: "Start the ride before completing it." };
  revalidateRidePages(rideId);
  return { status: "success", message: "Ride marked as completed." };
}

export async function getDriverEarnings() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { total: 0, pending: 0, paid: 0, rides: [] };
  const { role, error } = await getProfileRole(supabase, userId);
  if (error) throw new Error("Could not verify your account type.");
  if (role !== "driver") return { total: 0, pending: 0, paid: 0, rides: [] };

  const { data: rides } = await supabase.from("rides").select(`id, origin_address, destination_address, departure_time, price_per_seat, status, ride_requests!ride_id(seats_requested, status)`).eq("driver_id", userId).in("status", ["completed", "scheduled"]).order("departure_time", { ascending: false });
  const completedRides = (rides || []).filter((r) => r.status === "completed");
  let total = 0;
  completedRides.forEach((ride) => {
    const requests = ride.ride_requests as Array<{ seats_requested: number; status: string }> | null;
    const acceptedRequests = requests?.filter((r) => r.status === "completed") || [];
    acceptedRequests.forEach((r) => { total += ride.price_per_seat * r.seats_requested; });
  });
  return { total, pending: 0, paid: total, rides: rides || [] };
}

export async function requestToJoinRide(
  rideId: string,
  seats: number,
  pickupAddress: string,
  dropoffAddress: string,
  notes?: string,
): Promise<RideState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to request a ride." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "rider") return { status: "error", message: "Only customer accounts can request rides." };
  if (!Number.isInteger(seats) || seats < 1 || seats > 4) {
    return { status: "error", message: "Request between one and four seats." };
  }
  const cleanPickup = pickupAddress.trim();
  const cleanDropoff = dropoffAddress.trim();
  const cleanNotes = notes?.trim() || "";
  if (!cleanPickup || cleanPickup.length > 250) {
    return { status: "error", errors: { pickupAddress: "Enter a pickup address of 250 characters or fewer." } };
  }
  if (!cleanDropoff || cleanDropoff.length > 250) {
    return { status: "error", errors: { dropoffAddress: "Enter a drop-off address of 250 characters or fewer." } };
  }
  if (cleanNotes.length > 500) {
    return { status: "error", errors: { notes: "Use 500 characters or fewer." } };
  }

  let pickupCoordinates: Coordinates;
  let dropoffCoordinates: Coordinates;
  try {
    [pickupCoordinates, dropoffCoordinates] = await Promise.all([
      geocodeAddress(cleanPickup),
      geocodeAddress(cleanDropoff),
    ]);
  } catch (error) {
    if (error instanceof GoogleMapsError) return { status: "error", message: error.message };
    throw error;
  }

  const { data, error } = await supabase.rpc("request_to_join_ride", {
    target_ride_id: rideId,
    requested_seats: seats,
    requested_pickup_address: cleanPickup,
    requested_dropoff_address: cleanDropoff,
    requested_pickup_lat: pickupCoordinates.latitude,
    requested_pickup_lng: pickupCoordinates.longitude,
    requested_dropoff_lat: dropoffCoordinates.latitude,
    requested_dropoff_lng: dropoffCoordinates.longitude,
    requested_notes: cleanNotes || null,
  });
  if (error) {
    if (error.code === "23505") return { status: "error", message: "You already requested this ride." };
    return { status: "error", message: "Could not send request. Try again." };
  }
  if (data === "not_found") return { status: "error", message: "Ride not found." };
  if (data === "not_available") return { status: "error", message: "This ride is no longer available." };
  if (data === "own_ride") return { status: "error", message: "You cannot request a seat on your own ride." };
  if (data === "not_enough_seats") return { status: "error", message: "There are not enough seats available." };
  if (data === "invalid_seats") return { status: "error", message: "Request between one and four seats." };
  if (data === "invalid_details") return { status: "error", message: "Check your pickup location and notes." };
  if (data !== "sent") return { status: "error", message: "Could not confirm your ride request. Refresh and try again." };
  revalidatePath("/account/rides");
  return { status: "success", message: "Request sent. Wait for the driver to respond." };
}

function revalidateRidePages(rideId: string) {
  revalidatePath("/account/driver/rides");
  revalidatePath(`/account/driver/rides/${rideId}`);
  revalidatePath("/account/rides/[id]", "page");
}
