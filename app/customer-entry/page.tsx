import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { io } from "next/cache";
import { signOutAndRegisterCustomer, signOutAndSignInCustomer } from "./actions";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Customer account | LiftClub",
};

export default function CustomerEntryPage() {
  return (
    <main id="main" className="flex-1 bg-canvas px-4 py-8 sm:px-8 sm:py-12">
      <Suspense fallback={<div className="mx-auto h-72 max-w-xl animate-pulse rounded-3xl bg-white" />}>
        <CustomerEntryContent />
      </Suspense>
    </main>
  );
}

async function CustomerEntryContent() {
  await io();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) redirect("/sign-up?role=rider");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw new Error("Could not verify your account type.");
  if (!profile) throw new Error("Your account profile could not be found.");
  if (profile.role === "rider") redirect("/account");
  if (profile.role !== "driver") throw new Error("Your account type is not supported.");

  return (
      <section className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">
          One role per account
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Use a customer account
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          You&apos;re signed in with a driver account. LiftClub accounts have one role, so this
          account can&apos;t also be a customer account. Sign out to use an existing customer
          account, or register a separate account with an email address not already in use.
        </p>
        <div className="mt-6 grid gap-3">
          <form action={signOutAndSignInCustomer}>
            <button
              type="submit"
              className="w-full rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              Sign out and sign in as a customer
            </button>
          </form>
          <form action={signOutAndRegisterCustomer}>
            <button
              type="submit"
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              Sign out and register as a customer
            </button>
          </form>
        </div>
      </section>
  );
}
