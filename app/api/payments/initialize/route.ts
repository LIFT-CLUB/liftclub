import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { initializePaystackTransaction } from "@/lib/payments/paystack";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: claims } = await supabase.auth.getClaims();
    const riderId = claims?.claims.sub;
    if (!riderId) {
      return NextResponse.json({ error: "Sign in to pay for your booking." }, { status: 401 });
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
      return NextResponse.json({ error: "Payment is available after the driver accepts your booking." }, { status: 409 });
    }

    const ride = Array.isArray(booking.rides) ? booking.rides[0] : booking.rides;
    if (!ride || ride.status !== "scheduled" || new Date(ride.departure_time) <= new Date()) {
      return NextResponse.json({ error: "This ride is no longer available for payment." }, { status: 409 });
    }

    const { data: paid } = await supabase
      .from("payment_transactions")
      .select("id")
      .eq("booking_id", bookingId)
      .eq("status", "paid")
      .maybeSingle();
    if (paid) {
      return NextResponse.json({ error: "This booking has already been paid." }, { status: 409 });
    }

    const amountCents = ride.price_per_seat_cents * booking.seats_requested;
    if (!Number.isInteger(amountCents) || amountCents <= 0) {
      return NextResponse.json({ error: "The booking fare is invalid." }, { status: 409 });
    }

    const { data: user } = await supabase.auth.getUser();
    const email = user?.user?.email?.trim();
    if (!email) {
      return NextResponse.json({ error: "Your account has no payment email." }, { status: 400 });
    }

    const reference = `LIFT-${bookingId.replaceAll("-", "").slice(0, 16)}-${Date.now()}`;
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
    if (!siteUrl) {
      return NextResponse.json({ error: "The public site URL is not configured." }, { status: 500 });
    }

    const checkout = await initializePaystackTransaction({
      email,
      amountCents,
      reference,
      callbackUrl: `${siteUrl.replace(/\/$/, "")}/api/payments/callback?bookingId=${encodeURIComponent(bookingId)}`,
      bookingId,
      riderId,
    });

    const { error: paymentError } = await supabase
      .from("payment_transactions")
      .insert({
        booking_id: bookingId,
        rider_id: riderId,
        provider: "paystack",
        reference: checkout.reference,
        access_code: checkout.access_code,
        authorization_url: checkout.authorization_url,
        amount_cents: amountCents,
        currency: "ZAR",
        status: "pending",
      });
    if (paymentError) {
      return NextResponse.json({ error: "Could not record the pending payment." }, { status: 500 });
    }

    return NextResponse.json({ authorizationUrl: checkout.authorization_url });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not initialize payment.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
