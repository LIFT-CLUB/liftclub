import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
import { BookingDetails } from "./booking-details";
import { createClient } from "@/lib/supabase/server";
import { canRateBooking } from "@/lib/ratings/actions";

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

  const { data: booking } = await supabase
    .from("ride_requests")
    .select(
      `id, seats_requested, pickup_address, notes, status, created_at,
       rides(
         id, origin_address, destination_address, departure_time, price_per_seat, status, notes, available_seats,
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

  const { data: refundRequest } = await supabase
    .from("refund_requests")
    .select("id, status, reason, notes, created_at, reviewed_at")
    .eq("booking_id", id)
    .maybeSingle();

  const ratingStatus = await canRateBooking(id);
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
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
          <BookingDetails
            booking={booking}
            refundRequest={refundRequest}
            canRate={ratingStatus.canRate}
            existingRating={ratingStatus.existingRating}
            contacts={contacts ?? []}
          />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
