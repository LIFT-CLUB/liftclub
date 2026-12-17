import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAvailableRideSuggestions } from "@/lib/rides/actions";
import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
import { PublishRideForm } from "./publish-ride-form";

export const metadata: Metadata = {
  title: "Publish a Ride | LiftClub",
};

export const instant = false;

export default async function PublishRidePage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    redirect("/sign-in?next=/account/driver/rides/publish");
  }

  const { data: profile } = await supabase.from("profiles").select("role, driver_status").eq("id", userId).maybeSingle();

  if (profile?.role !== "driver" || profile?.driver_status !== "approved") {
    redirect("/account/driver");
  }

  await io();
  const asOf = new Date().toISOString();
  const [{ data: vehicles, error: vehiclesError }, suggestions] = await Promise.all([
    supabase.from("vehicles").select("id, make, model, year, colour, seat_count").eq("driver_id", userId),
    getAvailableRideSuggestions(asOf),
  ]);
  if (vehiclesError) throw new Error("Could not load your vehicles.");
  const locations = suggestions.status === "success" ? suggestions.locations : [];

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-2xl px-5 py-10 sm:px-8 sm:py-16">
          <div className="mb-6">
            <Link href="/account/driver/rides" className="text-sm text-slate-500 hover:text-slate-700">
              Back to my rides
            </Link>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Publish a Ride</h1>
            <p className="mt-1 text-slate-600">Fill in the details below to offer a ride.</p>
            <PublishRideForm
              vehicles={vehicles || []}
              locations={locations}
              suggestionsError={suggestions.status === "error" ? suggestions.message : undefined}
            />
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
