import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { io } from "next/cache";
import { AuthCard } from "@/app/(auth)/_components/auth-card";
import { DashboardHeader } from "../_components/dashboard-header";
import { createClient } from "@/lib/supabase/server";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = {
  title: "Change Password | LiftClub",
};

export default function ChangePasswordPage() {
  return (
    <Suspense
      fallback={
        <main id="main" className="flex-1 bg-slate-50">
          <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
            <p className="text-sm text-slate-600">Loading account…</p>
          </div>
        </main>
      }
    >
      <ChangePasswordContent />
    </Suspense>
  );
}

async function ChangePasswordContent() {
  await io();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/sign-in?next=/account/change-password");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, driver_status")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error("Could not load your account type.");
  if (!profile || !["rider", "driver", "admin"].includes(profile.role)) {
    throw new Error("Your account type is not supported.");
  }

  const returnTo = profile.role === "driver" ? "/account/driver" : "/account";

  return (
    <main id="main" className="flex-1 bg-slate-50">
      <div className="mx-auto max-w-5xl px-4 py-4 sm:px-8 sm:py-8">
        <DashboardHeader
          role={profile.role}
          driverApproved={profile.driver_status === "approved"}
        />
        <div className="mx-auto max-w-md">
          <AuthCard title="Change your password" intro="Confirm your current password, then choose a new one.">
            <ChangePasswordForm returnTo={returnTo} />
          </AuthCard>
        </div>
      </div>
    </main>
  );
}
