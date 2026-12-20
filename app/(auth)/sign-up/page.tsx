import type { Metadata } from "next";
import { AuthPanels } from "../_components/auth-panels";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Create an account | LiftClub",
};

export const instant = false;

export default async function SignUpPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (claims?.claims.sub) redirect("/account");

  return <AuthPanels />;
}
