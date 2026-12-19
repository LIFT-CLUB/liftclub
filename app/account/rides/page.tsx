import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
import { MyBookingsList } from "./my-bookings-list";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "My Rides | LiftClub",
};

export const instant = false;

export default async function RidesPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    return (
      <>
        <SiteHeader />
        <main id="main" className="flex-1 bg-canvas">
          <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
            <p className="text-slate-600">Sign in to view your rides.</p>
          </div>
        </main>
        <SiteFooter />
      </>
    );
  }

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
          <Suspense fallback={<div className="h-72 animate-pulse rounded-3xl bg-white" />}>
            <MyBookingsContent />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

async function MyBookingsContent() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) return null;

  const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (profileError) throw new Error("Could not verify your account type.");
  if (profile?.role !== "rider" && profile?.role !== "driver") redirect("/account");

  const { data: bookings, error: bookingsError } = await supabase
    .from("ride_requests")
    .select(
      `id, seats_requested, pickup_address, notes, status, created_at,
       rides(
         id, origin_address, destination_address, departure_time, price_per_seat, price_per_seat_cents, status,
         vehicles(id, make, model, year, colour, registration_number),
         profiles!driver_id(id, full_name)
       )`
    )
    .eq("rider_id", userId)
    .order("created_at", { ascending: false });

  if (bookingsError) throw new Error("Could not load your bookings.");
  return <MyBookingsList bookings={bookings || []} />;
}
