import type { Metadata } from "next";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { getProfileRole } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
import { TripDetails } from "./trip-details";

export const metadata: Metadata = {
  title: "Trip Details | LiftClub",
};

export const instant = false;

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    redirect("/sign-in");
  }

  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) throw new Error("Could not verify your account type.");
  if (role !== "driver") redirect("/account");

  const { data: ride } = await supabase
    .from("rides")
    .select(
      `id, origin_address, destination_address, departure_time, available_seats, price_per_seat, status, notes, created_at,
       vehicles(id, make, model, year, colour, registration_number),
       profiles!driver_id(id, full_name)`
    )
    .eq("id", id)
    .eq("driver_id", userId)
    .maybeSingle();

  if (!ride) {
    notFound();
  }

  const { data: requests } = await supabase
    .from("ride_requests")
    .select(
      `id, seats_requested, pickup_address, notes, status, created_at,
       profiles!rider_id(id, full_name)`
    )
    .eq("ride_id", id)
    .order("created_at", { ascending: false });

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
        <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-16">
          <div className="mb-6">
            <Link href="/account/driver/rides" className="text-sm text-slate-500 hover:text-slate-700">
              Back to my rides
            </Link>
          </div>
          <TripDetails
            ride={ride}
            requests={requests || []}
            contacts={contacts ?? []}
            currentUserId={userId}
          />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
