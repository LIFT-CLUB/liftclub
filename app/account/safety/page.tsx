import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMySafetyIncidents, getTrustedContacts } from "@/lib/safety/actions";
import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
import { TrustedContactsManager } from "./trusted-contacts-manager";

export const metadata: Metadata = {
  title: "Safety | LiftClub",
};

export const instant = false;

export default async function SafetyPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/sign-in?next=/account/safety");

  const [contacts, incidents] = await Promise.all([getTrustedContacts(), getMySafetyIncidents()]);
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (error || !profile) throw new Error("Could not load your account role.");

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
          <TrustedContactsManager contacts={contacts} incidents={incidents} userRole={profile.role} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
