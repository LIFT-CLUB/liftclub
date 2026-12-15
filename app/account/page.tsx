import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { signOut } from "@/lib/auth/actions";
import { createClient } from "@/lib/supabase/server";
import { SiteFooter } from "../_components/site-footer";
import { SiteHeader } from "../_components/site-header";
import { ArrowRightIcon, CarIcon } from "../_components/icons";

export const metadata: Metadata = {
  title: "Your Account | LiftClub",
};

export default function AccountPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
          <Suspense fallback={<div className="h-72 animate-pulse rounded-3xl bg-white" />}>
            <AccountDetails />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

async function AccountDetails() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) redirect("/sign-in?next=/account");

  const [{ data: profile }, { data: privateDetails }] = await Promise.all([
    supabase.from("profiles").select("full_name, role, driver_status").eq("id", userId).maybeSingle(),
    supabase.from("profiles_private").select("phone").eq("id", userId).maybeSingle(),
  ]);

  const meta = (claims.claims.user_metadata ?? {}) as Record<string, string | undefined>;
  const name = profile?.full_name || meta.full_name || "there";
  const role = profile?.role ?? meta.role ?? "rider";
  const phone = privateDetails?.phone ?? meta.phone;
  const firstName = name.split(" ")[0];

  const statusLabel: Record<string, string> = {
    not_submitted: "Documents not submitted",
    pending: "Documents in review",
    approved: "Verified driver",
    rejected: "Documents need updating",
    suspended: "Account suspended",
  };

  const statusAction: Record<string, { label: string; href: string }> = {
    not_submitted: { label: "Get verified", href: "/account/driver" },
    pending: { label: "Check status", href: "/account/driver" },
    approved: { label: "Manage profile", href: "/account/driver" },
    rejected: { label: "Fix documents", href: "/account/driver" },
    suspended: { label: "Contact support", href: "/account/driver" },
  };

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Hi {firstName}</h1>
      <p className="mt-2 text-slate-600">You&apos;re signed in to LiftClub.</p>

      <dl className="mt-8 divide-y divide-slate-100 border-y border-slate-100">
        <div className="flex flex-col gap-1 py-3.5 sm:flex-row sm:justify-between">
          <dt className="text-sm text-slate-500">Email</dt>
          <dd className="text-sm font-medium text-slate-900">{claims.claims.email}</dd>
        </div>
        <div className="flex flex-col gap-1 py-3.5 sm:flex-row sm:justify-between">
          <dt className="text-sm text-slate-500">Mobile number</dt>
          <dd className="text-sm font-medium text-slate-900">{phone ?? "Not set"}</dd>
        </div>
        <div className="flex flex-col gap-1 py-3.5 sm:flex-row sm:justify-between">
          <dt className="text-sm text-slate-500">Account type</dt>
          <dd className="text-sm font-medium text-slate-900">{role === "driver" ? "Driver" : "Rider"}</dd>
        </div>
      </dl>

      {role === "driver" && profile && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-700">Driver status</p>
              <p className="mt-1 text-sm text-slate-600">{statusLabel[profile.driver_status ?? "not_submitted"]}</p>
            </div>
            <Link
              href={statusAction[profile.driver_status ?? "not_submitted"].href}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
            >
              {statusAction[profile.driver_status ?? "not_submitted"].label}
              <ArrowRightIcon className="size-4" />
            </Link>
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Link
          href="/account/rides"
          className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:bg-slate-50"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-100">
            <CarIcon className="size-6 text-brand-600" />
          </div>
          <div>
            <p className="font-medium text-slate-900">My Rides</p>
            <p className="text-sm text-slate-500">View and manage your bookings</p>
          </div>
        </Link>
        <Link
          href="/account/safety"
          className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 hover:bg-slate-50"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-100">
            <ArrowRightIcon className="size-6 text-red-700" />
          </div>
          <div>
            <p className="font-medium text-slate-900">Safety and trusted contacts</p>
            <p className="text-sm text-slate-500">Manage contacts and emergency options</p>
          </div>
        </Link>
      </div>

      <form action={signOut} className="mt-8">
        <button
          type="submit"
          className="inline-flex items-center rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50"
        >
          Sign out
        </button>
      </form>
    </section>
  );
}
