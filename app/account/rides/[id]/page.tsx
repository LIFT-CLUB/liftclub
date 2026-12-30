import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
import { BookingDetails } from "./booking-details";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Booking Details | LiftClub",
};

export const instant = false;

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    notFound();
  }

  const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (profileError) throw new Error("Could not verify your account type.");
  if (profile?.role !== "rider" && profile?.role !== "driver") redirect("/account");

  const { data: booking } = await supabase
    .from("ride_requests")
    .select(
      `id, seats_requested, pickup_address, pickup_lat, pickup_lng, dropoff_address, notes, status, created_at,
       rides(
         id, origin_address, destination_address, departure_time, price_per_seat, price_per_seat_cents, status, notes, available_seats,
         vehicles(id, make, model, year, colour, registration_number),
         profiles!driver_id(id, full_name)
       )`
    )
    .eq("id", id)
    .eq("rider_id", userId)
    .maybeSingle();

  if (!booking) {
    notFound();
  }

  let pickupCode: string | null = null;
  if (booking.status === "accepted") {
    const { data: verification, error: pickupCodeError } = await supabase
      .from("pickup_verifications")
      .select("pickup_code")
      .eq("booking_id", id)
      .maybeSingle();
    if (pickupCodeError) throw new Error("Could not load your private pickup PIN.");
    pickupCode = verification?.pickup_code ?? null;
  }

  const [
    { data: refundRequest },
    { data: contacts, error: contactsError },
    { data: existingRating, error: existingRatingError },
    { data: ratingRevealed, error: ratingRevealError },
    { data: driverRating, error: driverRatingError },
    { data: payment, error: paymentError },
  ] = await Promise.all([
    supabase
      .from("refund_requests")
      .select("id, status, reason, notes, created_at, reviewed_at")
      .eq("booking_id", id)
      .maybeSingle(),
    supabase.from("trusted_contacts").select("id, name, phone").eq("user_id", userId).order("created_at", { ascending: true }),
    supabase.from("driver_ratings").select("rating, tags, review").eq("booking_id", id).maybeSingle(),
    supabase.rpc("is_ride_rating_revealed", { booking_uuid: id }),
    supabase.from("rider_ratings").select("rating, tags, review").eq("booking_id", id).maybeSingle(),
    supabase
      .from("payment_transactions")
      .select("status")
      .eq("booking_id", id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (contactsError) throw new Error("Could not load trusted contacts.");
  if (existingRatingError || ratingRevealError || driverRatingError || paymentError) {
    throw new Error("Could not load trip ratings or payment status.");
  }

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
          <BookingDetails
            booking={booking}
            pickupCode={pickupCode}
            refundRequest={refundRequest}
            contacts={contacts ?? []}
            currentUserId={userId}
            existingRating={existingRating}
            ratingRevealed={Boolean(ratingRevealed)}
            driverRating={driverRating}
            paymentStatus={payment?.status as "pending" | "paid" | "failed" | "abandoned" | "refunded" | "cash_pending" | "cash_paid" | null}
          />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
