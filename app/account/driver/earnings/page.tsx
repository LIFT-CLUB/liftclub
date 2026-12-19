import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
import { EarningsDisplay } from "./earnings-display";

export const metadata: Metadata = {
  title: "Earnings | LiftClub",
};

export const instant = false;

export default function EarningsPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-16">
          <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-white" />}>
            <EarningsContent />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

async function EarningsContent() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    redirect("/sign-in?next=/account/driver/earnings");
  }

  const { data: profile, error: profileError } = await supabase.from("profiles").select("role, driver_status").eq("id", userId).maybeSingle();
  if (profileError) throw new Error("Could not verify your driver account.");

  if (profile?.role !== "driver" || profile?.driver_status !== "approved") {
    redirect("/account/driver");
  }

  const { data: payout, error: payoutError } = await supabase.from("driver_payouts").select("*").eq("driver_id", userId).maybeSingle();
  if (payoutError) throw new Error("Could not load your payout details.");

  const { data: rides, error: ridesError } = await supabase
    .from("rides")
    .select(
      `id, origin_address, destination_address, departure_time, price_per_seat_cents, driver_payout_per_seat_cents, status,
       ride_requests!ride_id(seats_requested, status)`
    )
    .eq("driver_id", userId)
    .in("status", ["completed", "scheduled"])
    .order("departure_time", { ascending: false });
  if (ridesError) throw new Error("Could not load your earnings history.");

  const completedRides = (rides || []).filter((r) => r.status === "completed");
  
  let totalEarnings = 0;
  completedRides.forEach((ride) => {
    const requests = ride.ride_requests as Array<{ seats_requested: number; status: string }> | null;
    const completedRequests = requests?.filter((r) => r.status === "completed") || [];
    completedRequests.forEach((r) => {
      totalEarnings += ride.driver_payout_per_seat_cents * r.seats_requested;
    });
  });

  return <EarningsDisplay totalEarnings={totalEarnings} payout={payout} rides={rides || []} />;
}
