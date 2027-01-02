import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getAppAdminStatus } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { getAllUsers } from "@/lib/admin/actions";
import { DashboardHeader } from "@/app/account/_components/dashboard-header";
import { SiteFooter } from "@/app/_components/site-footer";
import { UsersList } from "./users-list";

export const metadata: Metadata = {
  title: "User Management | LiftClub Admin",
};

export const instant = false;

export default async function AdminUsersPage() {
  await connection();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/sign-in?next=/admin/users");

  const { isAdmin, error } = await getAppAdminStatus(supabase);
  if (error) throw new Error("Could not verify administrator access.");
  if (!isAdmin) redirect("/account");

  const users = await getAllUsers();

  return (
    <>
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
          <DashboardHeader role="admin" />

          <div className="mb-6">
            <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand-700">
              LiftClub administration
            </p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              User Management
            </h1>
            <p className="mt-1 text-slate-600">
              Review accounts, send drivers in-app warnings, and reversibly suspend or reinstate approved drivers.
              For non-urgent issues, send a warning first; suspension remains available for urgent safety cases.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <UsersList users={users} currentAdminId={userId} />
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
