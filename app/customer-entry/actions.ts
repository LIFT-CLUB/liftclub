"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function signOutAndRedirect(destination: string) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error("Could not sign out of your driver account.");
  redirect(destination);
}

export async function signOutAndRegisterCustomer() {
  await signOutAndRedirect("/sign-up?role=rider");
}

export async function signOutAndSignInCustomer() {
  await signOutAndRedirect("/sign-in?next=/account");
}
