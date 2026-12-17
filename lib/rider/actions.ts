"use server";

import { revalidatePath } from "next/cache";
import { getProfileRole } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";

export type BookingState = { status?: "error" | "success"; message?: string; errors?: Partial<Record<"seats" | "pickupAddress" | "notes", string>> };
export type RefundState = { status?: "error" | "success"; message?: string; errors?: Partial<Record<"reason" | "notes", string>> };

export async function getRiderBookings() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return [];
  const { role, error } = await getProfileRole(supabase, userId);
  if (error) throw new Error("Could not verify your account type.");
  if (role !== "rider" && role !== "driver") return [];

  const { data, error: bookingsError } = await supabase.from("ride_requests").select(`id, seats_requested, pickup_address, dropoff_address, notes, status, created_at, rides(id, origin_address, destination_address, departure_time, price_per_seat, price_per_seat_cents, status, vehicles(id, make, model, year, colour, registration_number), profiles!driver_id(id, full_name))`).eq("rider_id", userId).order("created_at", { ascending: false });
  if (bookingsError) throw new Error("Could not load your bookings.");
  return data ?? [];
}

export async function cancelBooking(bookingId: string): Promise<BookingState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to cancel your booking." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "rider" && role !== "driver") return { status: "error", message: "Only signed-in passengers can manage bookings." };

  const { data: booking } = await supabase.from("ride_requests").select("status, ride_id, seats_requested, rides!inner(status, departure_time)").eq("id", bookingId).eq("rider_id", userId).maybeSingle();
  if (!booking) return { status: "error", message: "Booking not found." };
  if (booking.status === "cancelled") return { status: "error", message: "This booking is already cancelled." };
  if (booking.status === "completed") return { status: "error", message: "Cannot cancel a completed ride." };

  const ride = Array.isArray(booking.rides) ? booking.rides[0] : booking.rides as { status: string; departure_time: string };
  if (!ride) return { status: "error", message: "Ride not found." };
  if (ride.status === "cancelled") return { status: "error", message: "This ride has been cancelled by the driver." };
  if (new Date(ride.departure_time) < new Date()) return { status: "error", message: "Cannot cancel a ride that has already departed." };

  const { data: cancelled, error } = await supabase.rpc("cancel_ride_request", {
    target_request_id: bookingId,
  });
  if (error || !cancelled) return { status: "error", message: "Could not cancel booking. Try again." };

  revalidatePath("/account/rides");
  return { status: "success", message: "Booking cancelled successfully." };
}

export async function submitRefundRequest(_prev: RefundState, formData: FormData): Promise<RefundState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to request a refund." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "rider" && role !== "driver") return { status: "error", message: "Only signed-in passengers can request refunds." };

  const bookingId = formData.get("bookingId") as string;
  const reason = (formData.get("reason") as string)?.trim();
  const notes = (formData.get("notes") as string)?.trim() || null;

  if (!reason) return { status: "error", errors: { reason: "Select a reason for your refund request." } };
  if (!bookingId) return { status: "error", message: "Booking ID missing." };

  const { data: existing } = await supabase.from("refund_requests").select("id").eq("booking_id", bookingId).maybeSingle();
  if (existing) return { status: "error", message: "A refund request already exists for this booking." };

  const { error } = await supabase.from("refund_requests").insert({ booking_id: bookingId, rider_id: userId, reason, notes });
  if (error) return { status: "error", message: "Could not submit refund request. Try again." };

  revalidatePath("/account/rides");
  return { status: "success", message: "Refund request submitted. We will review it within 24 to 48 hours." };
}

export async function updateBookingNotes(bookingId: string, notes: string): Promise<BookingState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to update notes." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "rider" && role !== "driver") return { status: "error", message: "Only signed-in passengers can update booking notes." };

  const { error } = await supabase.from("ride_requests").update({ notes: notes.trim() || null, updated_at: new Date().toISOString() }).eq("id", bookingId).eq("rider_id", userId);
  if (error) return { status: "error", message: "Could not update notes. Try again." };
  revalidatePath("/account/rides");
  return { status: "success", message: "Notes updated." };
}
