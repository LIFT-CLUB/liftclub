import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: claims } = await supabase.auth.getClaims();
    const riderId = claims?.claims.sub;
    if (!riderId) {
      return NextResponse.json({ error: "Sign in to choose cash payment." }, { status: 401 });
    }

    const { bookingId } = await request.json();
    if (typeof bookingId !== "string" || !bookingId) {
      return NextResponse.json({ error: "Booking is required." }, { status: 400 });
    }

    const { data: booking, error: bookingError } = await supabase
      .from("ride_requests")
      .select("id, rider_id, seats_requested, status, rides(id, departure_time, price_per_seat_cents, status)")
      .eq("id", bookingId)
      .eq("rider_id", riderId)
      .maybeSingle();
    if (bookingError || !booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }
    if (booking.status !== "accepted") {
      return NextResponse.json({ error: "Cash payment is available after the driver accepts your booking." }, { status: 409 });
    }

    const ride = Array.isArray(booking.rides) ? booking.rides[0] : booking.rides;
    if (!ride || ride.status !== "scheduled" || new Date(ride.departure_time) <= new Date()) {
      return NextResponse.json({ error: "This ride is no longer available for payment." }, { status: 409 });
    }

    const amountCents = ride.price_per_seat_cents * booking.seats_requested;
    const { data: paid } = await supabase
      .from("payment_transactions")
      .select("id")
      .eq("booking_id", bookingId)
      .in("status", ["paid", "cash_paid"])
      .maybeSingle();
    if (paid) {
      return NextResponse.json({ error: "This booking has already been paid." }, { status: 409 });
    }

    const { data: existing } = await supabase
      .from("payment_transactions")
      .select("id")
      .eq("booking_id", bookingId)
      .eq("provider", "cash")
      .eq("status", "cash_pending")
      .maybeSingle();
    if (existing) {
      return NextResponse.json({ status: "cash_pending" });
    }

    const { error: insertError } = await supabase
      .from("payment_transactions")
      .insert({
        booking_id: bookingId,
        rider_id: riderId,
        provider: "cash",
        reference: `CASH-${bookingId.replaceAll("-", "").slice(0, 16)}-${Date.now()}`,
        amount_cents: amountCents,
        currency: "ZAR",
        status: "cash_pending",
      });
    if (insertError) {
      return NextResponse.json({ error: "Could not save the cash payment choice." }, { status: 500 });
    }

    return NextResponse.json({ status: "cash_pending" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not select cash payment.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
