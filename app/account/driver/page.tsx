import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
import { DriverDashboard } from "./driver-dashboard";

export const metadata: Metadata = {
  title: "Driver Dashboard | LiftClub",
};

export default function DriverPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-16">
          <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-white" />}>
            <DriverContent />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

async function DriverContent() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    redirect("/sign-in?next=/account/driver");
  }

  const { data: profile } = await supabase.from("profiles").select("full_name, role, driver_status").eq("id", userId).maybeSingle();

  if (profile?.role !== "driver") {
    redirect("/account");
  }

  const [{ data: documents }, { data: vehicles }, { data: payout }, { data: driverInfo }] = await Promise.all([
    supabase.from("driver_documents").select("document_type, file_name, uploaded_at, reviewed_at, rejection_reason").eq("user_id", userId),
    supabase.from("vehicles").select("*").eq("driver_id", userId),
    supabase.from("driver_payouts").select("*").eq("driver_id", userId).maybeSingle(),
    supabase.from("driver_info").select("*").eq("driver_id", userId).maybeSingle(),
  ]);

  const firstName = profile?.full_name?.split(" ")[0] || "there";
  const isApproved = profile?.driver_status === "approved";

  return (
    <DriverDashboard
      firstName={firstName}
      driverStatus={profile?.driver_status || "not_submitted"}
      documents={documents || []}
      vehicles={vehicles || []}
      payout={payout}
      driverInfo={driverInfo}
      isApproved={isApproved}
    />
  );
}
