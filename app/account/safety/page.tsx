import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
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

  const { data: contacts, error } = await supabase
    .from("trusted_contacts")
    .select("id, name, phone")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) throw new Error("Could not load trusted contacts.");

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
          <TrustedContactsManager contacts={contacts ?? []} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
