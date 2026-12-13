"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type RideState = {
  status?: "error" | "success";
  message?: string;
  errors?: Partial<Record<"vehicleId" | "originAddress" | "destinationAddress" | "departureTime" | "availableSeats" | "pricePerSeat", string>>;
};

export async function getDriverRides() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) return [];

  const { data } = await supabase
    .from("rides")
    .select(
      `id, origin_address, destination_address, departure_time, available_seats, price_per_seat, status, notes, created_at,
       vehicles(id, make, model, year, colour, registration_number)`
    )
    .eq("driver_id", userId)
    .order("departure_time", { ascending: true });

  return data || [];
}

export async function getAvailableRides(params?: { origin?: string; destination?: string; date?: string }) {
  const supabase = await createClient();

  let query = supabase
    .from("rides")
    .select(
      `id, origin_address, destination_address, departure_time, available_seats, price_per_seat, notes,
       profiles!driver_id(id, full_name),
       vehicles(id, make, model, year, colour)`
    )
    .eq("status", "scheduled")
    .gte("departure_time", new Date().toISOString())
    .order("departure_time", { ascending: true });

  if (params?.origin) {
    query = query.ilike("origin_address", `%${params.origin}%`);
  }
  if (params?.destination) {
    query = query.ilike("destination_address", `%${params.destination}%`);
  }
  if (params?.date) {
    const start = new Date(params.date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(params.date);
    end.setHours(23, 59, 59, 999);
    query = query.gte("departure_time", start.toISOString()).lte("departure_time", end.toISOString());
  }

  const { data } = await query.limit(50);
  return data || [];
}

export async function getRideById(rideId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("rides")
    .select(
      `id, origin_address, destination_address, departure_time, available_seats, price_per_seat, notes, status,
       profiles!driver_id(id, full_name),
       vehicles(id, make, model, year, colour, registration_number)`
    )
    .eq("id", rideId)
    .maybeSingle();

  return data;
}

export async function createRide(_prev: RideState, formData: FormData): Promise<RideState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    return { status: "error", message: "Sign in to publish a ride." };
  }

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
  if (!departureTime) errors.departureTime = "Pick a departure time.";
  if (!availableSeats || availableSeats < 1) errors.availableSeats = "Enter available seats.";
  if (!pricePerSeat || pricePerSeat < 1) errors.pricePerSeat = "Enter a price per seat.";

  if (Object.keys(errors).length > 0) {
    return { status: "error", errors };
  }

  if (new Date(departureTime) < new Date()) {
    return { status: "error", message: "Departure time must be in the future." };
  }

  const { error } = await supabase.from("rides").insert({
    driver_id: userId,
    vehicle_id: vehicleId,
    origin_address: originAddress,
    destination_address: destinationAddress,
    departure_time: departureTime,
    available_seats: availableSeats,
    price_per_seat: pricePerSeat,
    notes,
  });

  if (error) {
    console.error("Create ride error:", error);
    return { status: "error", message: "Could not publish ride. Try again." };
  }

  revalidatePath("/account/driver/rides");
  redirect("/account/driver/rides");
}

export async function updateRide(rideId: string, _prev: RideState, formData: FormData): Promise<RideState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    return { status: "error", message: "Sign in first." };
  }

  const { data: ride } = await supabase.from("rides").select("driver_id").eq("id", rideId).maybeSingle();
  if (!ride || ride.driver_id !== userId) {
    return { status: "error", message: "Ride not found." };
  }

  const originAddress = (formData.get("originAddress") as string)?.trim();
  const destinationAddress = (formData.get("destinationAddress") as string)?.trim();
  const departureTime = formData.get("departureTime") as string;
  const availableSeats = parseInt(formData.get("availableSeats") as string, 10);
  const pricePerSeat = parseInt(formData.get("pricePerSeat") as string, 10);
  const notes = (formData.get("notes") as string)?.trim() || null;

  const errors: RideState["errors"] = {};
  if (!originAddress) errors.originAddress = "Enter the pickup location.";
  if (!destinationAddress) errors.destinationAddress = "Enter the destination.";
  if (!departureTime) errors.departureTime = "Pick a departure time.";
  if (!availableSeats || availableSeats < 1) errors.availableSeats = "Enter available seats.";
  if (!pricePerSeat || pricePerSeat < 1) errors.pricePerSeat = "Enter a price per seat.";

  if (Object.keys(errors).length > 0) {
    return { status: "error", errors };
  }

  const { error } = await supabase
    .from("rides")
    .update({
      origin_address: originAddress,
      destination_address: destinationAddress,
      departure_time: departureTime,
      available_seats: availableSeats,
      price_per_seat: pricePerSeat,
      notes,
      updated_at: new Date().toISOString(),
    })
    .eq("id", rideId);

  if (error) {
    return { status: "error", message: "Could not update ride." };
  }

  revalidatePath("/account/driver/rides");
  return { status: "success", message: "Ride updated." };
}

export async function cancelRide(rideId: string): Promise<RideState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    return { status: "error", message: "Sign in first." };
  }

  const { data: ride } = await supabase.from("rides").select("driver_id, status").eq("id", rideId).maybeSingle();
  if (!ride || ride.driver_id !== userId) {
    return { status: "error", message: "Ride not found." };
  }

  if (ride.status !== "scheduled") {
    return { status: "error", message: "Can only cancel scheduled rides." };
  }

  const { error } = await supabase
    .from("rides")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", rideId);

  if (error) {
    return { status: "error", message: "Could not cancel ride." };
  }

  revalidatePath("/account/driver/rides");
  return { status: "success", message: "Ride cancelled." };
}

export async function completeRide(rideId: string): Promise<RideState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    return { status: "error", message: "Sign in first." };
  }

  const { data: ride } = await supabase.from("rides").select("driver_id, status, departure_time").eq("id", rideId).maybeSingle();
  if (!ride || ride.driver_id !== userId) {
    return { status: "error", message: "Ride not found." };
  }

  if (ride.status !== "scheduled") {
    return { status: "error", message: "Can only complete scheduled rides." };
  }

  const { error } = await supabase
    .from("rides")
    .update({ status: "completed", updated_at: new Date().toISOString() })
    .eq("id", rideId);

  if (error) {
    return { status: "error", message: "Could not mark ride as completed." };
  }

  await supabase
    .from("ride_requests")
    .update({ status: "completed", updated_at: new Date().toISOString() })
    .eq("ride_id", rideId)
    .eq("status", "accepted");

  revalidatePath("/account/driver/rides");
  return { status: "success", message: "Ride marked as completed." };
}

export async function getDriverEarnings() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) return { total: 0, pending: 0, paid: 0, rides: [] };

  const { data: rides } = await supabase
    .from("rides")
    .select(
      `id, origin_address, destination_address, departure_time, price_per_seat, status,
       ride_requests!ride_id(seats_requested, status)`
    )
    .eq("driver_id", userId)
    .in("status", ["completed", "scheduled"])
    .order("departure_time", { ascending: false });

  const completedRides = (rides || []).filter((r) => r.status === "completed");
  
  let total = 0;
  completedRides.forEach((ride) => {
    const requests = ride.ride_requests as Array<{ seats_requested: number; status: string }>;
    const acceptedRequests = requests?.filter((r) => r.status === "completed") || [];
    acceptedRequests.forEach((r) => {
      total += ride.price_per_seat * r.seats_requested;
    });
  });

  return {
    total,
    pending: 0,
    paid: total,
    rides: rides || [],
  };
}

export async function requestToJoinRide(rideId: string, seats: number, pickupAddress?: string, notes?: string): Promise<RideState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    return { status: "error", message: "Sign in to request a ride." };
  }

  const { data: ride } = await supabase.from("rides").select("available_seats, status").eq("id", rideId).maybeSingle();
  if (!ride) {
    return { status: "error", message: "Ride not found." };
  }

  if (ride.status !== "scheduled") {
    return { status: "error", message: "This ride is no longer available." };
  }

  if (seats > ride.available_seats) {
    return { status: "error", message: `Only ${ride.available_seats} seat(s) available.` };
  }

  const existingRequest = await supabase
    .from("ride_requests")
    .select("id")
    .eq("ride_id", rideId)
    .eq("rider_id", userId)
    .maybeSingle();

  if (existingRequest.data) {
    return { status: "error", message: "You already requested this ride." };
  }

  const { error } = await supabase.from("ride_requests").insert({
    ride_id: rideId,
    rider_id: userId,
    seats_requested: seats,
    pickup_address: pickupAddress || null,
    notes: notes || null,
  });

  if (error) {
    return { status: "error", message: "Could not send request. Try again." };
  }

  revalidatePath("/account/rides");
  return { status: "success", message: "Request sent. Wait for the driver to respond." };
}
