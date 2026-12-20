import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getProfileRole } from "@/lib/auth/access";
import { getAdminIncidentReports } from "@/lib/admin/actions";
import { createClient } from "@/lib/supabase/server";
import { DashboardHeader } from "@/app/account/_components/dashboard-header";
import { SiteFooter } from "@/app/_components/site-footer";
import { IncidentQueue } from "./incident-queue";

export const metadata: Metadata = {
  title: "Safety Reports | LiftClub",
};

export const instant = false;

export default async function AdminIncidentsPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/sign-in?next=/admin/incidents");

  const { role, error } = await getProfileRole(supabase, userId);
  if (error) throw new Error("Could not verify administrator access.");
  if (role !== "admin") redirect("/account");

  const incidents = await getAdminIncidentReports();
  return (
    <>
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8 sm:py-20">
          <DashboardHeader role="admin" />
          <IncidentQueue incidents={incidents} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
