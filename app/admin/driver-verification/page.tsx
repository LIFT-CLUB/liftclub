import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getProfileRole } from "@/lib/auth/access";
import { getDriverVerificationQueue } from "@/lib/admin/actions";
import { createClient } from "@/lib/supabase/server";
import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
import { ReviewQueue } from "./review-queue";

export const metadata: Metadata = {
  title: "Driver Verification | LiftClub",
};

export const instant = false;

export default async function DriverVerificationPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/sign-in?next=/admin/driver-verification");

  const { role, error } = await getProfileRole(supabase, userId);
  if (error) throw new Error("Could not verify administrator access.");
  if (role !== "admin") redirect("/account");

  const drivers = await getDriverVerificationQueue();
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8 sm:py-20">
          <ReviewQueue drivers={drivers} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
