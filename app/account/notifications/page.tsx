import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getNotifications } from "@/lib/communications/actions";
import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
import { NotificationList } from "../_components/notification-list";

export const metadata: Metadata = {
  title: "Notifications | LiftClub",
};

export const instant = false;

export default async function NotificationsPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/sign-in?next=/account/notifications");

  const [{ data: profile, error: profileError }, notifications] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", userId).maybeSingle(),
    getNotifications(),
  ]);
  if (profileError) throw new Error("Could not load your account type.");
  if (!profile) throw new Error("Your account profile could not be found.");

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
          <h1 className="mb-6 text-3xl font-bold tracking-tight text-slate-900">Notifications</h1>
          <NotificationList notifications={notifications} role={profile.role} userId={userId} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
