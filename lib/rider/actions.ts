"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type BookingState = {
  status?: "error" | "success";
  message?: string;
  errors?: Partial<Record<"seats" | "pickupAddress" | "notes", string>>;
};

export type RefundState = {
  status?: "error" | "success";
  message?: string;
  errors?: Partial<Record<"reason" | "notes", string>>;
};

export async function getRiderBookings() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) return [];

  const { data } = await supabase
    .from("ride_requests")
    .select(
      `id, seats_requested, pickup_address, notes, status, created_at,
       rides(
         id, origin_address, destination_address, departure_time, price_per_seat, status, notes,
         vehicles(id, make, model, year, colour, registration_number),
         profiles!driver_id(id, full_name)
       )`
    )
    .eq("rider_id", userId)
    .in("status", ["pending", "accepted", "completed", "cancelled"])
    .order("created_at", { ascending: false });

  return data || [];
}

export async function getBookingById(bookingId: string) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) return null;

  const { data } = await supabase
    .from("ride_requests")
    .select(
      `id, seats_requested, pickup_address, notes, status, created_at,
       rides(
         id, origin_address, destination_address, departure_time, price_per_seat, status, notes, available_seats,
         vehicles(id, make, model, year, colour, registration_number),
         profiles!driver_id(id, full_name)
       )`
    )
    .eq("id", bookingId)
    .eq("rider_id", userId)
    .maybeSingle();

  return data;
}

export async function cancelBooking(bookingId: string): Promise<BookingState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    return { status: "error", message: "Sign in to cancel your booking." };
  }

  const { data: booking } = await supabase
    .from("ride_requests")
    .select("status, ride_id, seats_requested, rides!inner(status, departure_time, driver_id)")
    .eq("id", bookingId)
    .eq("rider_id", userId)
    .maybeSingle();

  if (!booking) {
    return { status: "error", message: "Booking not found." };
  }

  if (booking.status === "cancelled") {
    return { status: "error", message: "This booking is already cancelled." };
  }

  if (booking.status === "completed") {
    return { status: "error", message: "Cannot cancel a completed ride." };
  }

  const ride = booking.rides as { status: string; departure_time: string };
  if (ride.status === "cancelled") {
    return { status: "error", message: "This ride has been cancelled by the driver." };
  }

  if (new Date(ride.departure_time) < new Date()) {
    return { status: "error", message: "Cannot cancel a ride that has already departed." };
  }

  const { error } = await supabase
    .from("ride_requests")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", bookingId);

  if (error) {
    return { status: "error", message: "Could not cancel booking. Try again." };
  }

  if (booking.status === "accepted") {
    await supabase.rpc("increment_available_seats", {
      ride_id: booking.ride_id,
      seats: booking.seats_requested,
    });
  }

  revalidatePath("/account/rides");
  return { status: "success", message: "Booking cancelled successfully." };
}

export async function submitRefundRequest(_prev: RefundState, formData: FormData): Promise<RefundState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    return { status: "error", message: "Sign in to request a refund." };
  }

  const bookingId = formData.get("bookingId") as string;
  const reason = (formData.get("reason") as string)?.trim();
  const notes = (formData.get("notes") as string)?.trim() || null;

  const errors: RefundState["errors"] = {};
  if (!reason) errors.reason = "Select a reason for your refund request.";
  if (!bookingId) return { status: "error", message: "Booking ID missing." };

  if (Object.keys(errors).length > 0) {
    return { status: "error", errors };
  }

  const { data: booking } = await supabase
    .from("ride_requests")
    .select("status, rides!inner(status)")
    .eq("id", bookingId)
    .eq("rider_id", userId)
    .maybeSingle();

  if (!booking) {
    return { status: "error", message: "Booking not found." };
  }

  const ride = booking.rides as { status: string };
  if (booking.status !== "completed" && ride.status !== "completed") {
    return { status: "error", message: "Refunds are only available for completed rides." };
  }

  const { data: existingRefund } = await supabase
    .from("refund_requests")
    .select("id")
    .eq("booking_id", bookingId)
    .maybeSingle();

  if (existingRefund) {
    return { status: "error", message: "A refund request already exists for this booking." };
  }

  const { error } = await supabase.from("refund_requests").insert({
    booking_id: bookingId,
    rider_id: userId,
    reason,
    notes,
  });

  if (error) {
    return { status: "error", message: "Could not submit refund request. Try again." };
  }

  revalidatePath("/account/rides");
  return { status: "success", message: "Refund request submitted. We will review it within 24 to 48 hours." };
}

export async function getRefundRequests() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) return [];

  const { data } = await supabase
    .from("refund_requests")
    .select(
      `id, reason, notes, status, created_at, reviewed_at,
       ride_requests(id, seats_requested, rides(origin_address, destination_address, departure_time, price_per_seat))`
    )
    .eq("rider_id", userId)
    .order("created_at", { ascending: false });

  return data || [];
}

export async function updateBookingNotes(bookingId: string, notes: string): Promise<BookingState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    return { status: "error", message: "Sign in to update notes." };
  }

  const { data: booking } = await supabase
    .from("ride_requests")
    .select("status, rides!inner(status, departure_time)")
    .eq("id", bookingId)
    .eq("rider_id", userId)
    .maybeSingle();

  if (!booking) {
    return { status: "error", message: "Booking not found." };
  }

  const ride = booking.rides as { status: string; departure_time: string };
  if (ride.status === "cancelled" || booking.status === "cancelled") {
    return { status: "error", message: "Cannot update notes on a cancelled booking." };
  }

  if (new Date(ride.departure_time) < new Date()) {
    return { status: "error", message: "Cannot update notes after the ride has departed." };
  }

  const { error } = await supabase
    .from("ride_requests")
    .update({ notes: notes.trim() || null, updated_at: new Date().toISOString() })
    .eq("id", bookingId);

  if (error) {
    return { status: "error", message: "Could not update notes. Try again." };
  }

  revalidatePath("/account/rides");
  return { status: "success", message: "Notes updated." };
}
