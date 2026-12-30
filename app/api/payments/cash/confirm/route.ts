import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAdminSupabaseClient } from "@/lib/payments/paystack";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: claims } = await supabase.auth.getClaims();
    const driverId = claims?.claims.sub;
    if (!driverId) {
      return NextResponse.json({ error: "Sign in to confirm cash." }, { status: 401 });
    }

    const { bookingId } = await request.json();
    if (typeof bookingId !== "string" || !bookingId) {
      return NextResponse.json({ error: "Booking is required." }, { status: 400 });
    }

    const { data: booking } = await supabase
      .from("ride_requests")
      .select("id, rides(id, driver_id)")
      .eq("id", bookingId)
      .maybeSingle();
    const ride = Array.isArray(booking?.rides) ? booking.rides[0] : booking?.rides;
    if (!ride || ride.driver_id !== driverId) {
      return NextResponse.json({ error: "This booking is not on one of your rides." }, { status: 403 });
    }

    const admin = getAdminSupabaseClient();
    const { error } = await admin
      .from("payment_transactions")
      .update({
        status: "cash_paid",
        paystack_status: "cash_received",
        paid_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("booking_id", bookingId)
      .eq("provider", "cash")
      .eq("status", "cash_pending");
    if (error) {
      return NextResponse.json({ error: "Could not confirm the cash payment." }, { status: 500 });
    }

    return NextResponse.json({ status: "cash_paid" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not confirm cash payment.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
