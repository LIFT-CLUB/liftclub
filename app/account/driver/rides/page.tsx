import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
import { MyRidesList } from "./my-rides-list";

export const metadata: Metadata = {
  title: "My Rides | LiftClub",
};

export default function MyRidesPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-16">
          <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-white" />}>
            <MyRidesContent />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

async function MyRidesContent() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    redirect("/sign-in?next=/account/driver/rides");
  }

  const { data: profile } = await supabase.from("profiles").select("role, driver_status").eq("id", userId).maybeSingle();

  if (profile?.role !== "driver" || profile?.driver_status !== "approved") {
    redirect("/account/driver");
  }

  const { data: vehicles } = await supabase.from("vehicles").select("id, make, model, year, colour, seat_count").eq("driver_id", userId);

  const { data: rides } = await supabase
    .from("rides")
    .select(
      `id, origin_address, destination_address, departure_time, available_seats, price_per_seat, status, notes,
       vehicles(id, make, model, year, colour)`
    )
    .eq("driver_id", userId)
    .order("departure_time", { ascending: true });

  return <MyRidesList vehicles={vehicles || []} rides={rides || []} />;
}
