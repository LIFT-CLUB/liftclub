import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getAppAdminStatus } from "@/lib/auth/access";
import { getDriverVerificationQueue, getVehicleComplianceQueue } from "@/lib/admin/actions";
import { createClient } from "@/lib/supabase/server";
import { DashboardHeader } from "@/app/account/_components/dashboard-header";
import { SiteFooter } from "@/app/_components/site-footer";
import { ReviewQueue } from "./review-queue";

export const metadata: Metadata = {
  title: "Driver Verification | LiftClub",
};

export const instant = false;

export default async function DriverVerificationPage() {
  await connection();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/sign-in?next=/admin/driver-verification");

  const { isAdmin, error } = await getAppAdminStatus(supabase);
  if (error) throw new Error("Could not verify administrator access.");
  if (!isAdmin) redirect("/account");

  const [drivers, vehicleDocuments] = await Promise.all([
    getDriverVerificationQueue(),
    getVehicleComplianceQueue(),
  ]);
  return (
    <>
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8 sm:py-20">
          <DashboardHeader role="admin" />
          <ReviewQueue drivers={drivers} vehicleDocuments={vehicleDocuments} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
