import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardHeader } from "../_components/dashboard-header";
import { ProfileForm } from "./profile-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Profile Settings | LiftClub",
};

export const instant = false;

export default async function ProfileSettingsPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/sign-in?next=/account/profile");

  const [{ data: profile, error: profileError }, { data: privateDetails, error: privateError }] =
    await Promise.all([
      supabase.from("profiles").select("full_name, role, driver_status").eq("id", userId).maybeSingle(),
      supabase.from("profiles_private").select("phone").eq("id", userId).maybeSingle(),
    ]);

  if (profileError) throw new Error("Could not load your profile.");
  if (privateError) throw new Error("Could not load your mobile number.");
  if (!profile) throw new Error("Your account profile could not be found.");
  if (!["rider", "driver", "admin"].includes(profile.role)) {
    throw new Error("Your account type is not supported.");
  }

  const email = claims.claims.email;
  return (
    <main id="main" className="flex-1 bg-slate-50">
      <div className="mx-auto max-w-5xl px-4 py-4 sm:px-8 sm:py-8">
        <DashboardHeader
          role={profile.role}
          driverApproved={profile.driver_status === "approved"}
        />
        <section className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand-700">Account</p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
            Profile settings
          </h1>
          <p className="mb-6 mt-2 text-sm text-slate-600">
            Update the name and mobile number associated with your LiftClub account.
          </p>
          <ProfileForm
            fullName={profile.full_name ?? ""}
            phone={privateDetails?.phone ?? ""}
            email={typeof email === "string" ? email : ""}
          />
        </section>
      </div>
    </main>
  );
}
