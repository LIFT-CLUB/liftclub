import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/lib/auth/actions";
import { createClient } from "@/lib/supabase/server";
import { SiteFooter } from "../_components/site-footer";
import { SiteHeader } from "../_components/site-header";
import { BellIcon, CarIcon, CheckIcon, ShieldCheckIcon } from "../_components/icons";

export const metadata: Metadata = {
  title: "Customer Dashboard | LiftClub",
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

  const [{ data: profile, error: profileError }, { data: privateDetails }] = await Promise.all([
    supabase.from("profiles").select("full_name, role").eq("id", userId).maybeSingle(),
    supabase.from("profiles_private").select("phone").eq("id", userId).maybeSingle(),
  ]);
  if (profileError) throw new Error("Could not load your account type.");
  if (!profile) throw new Error("Your account profile could not be found.");

  const meta = (claims.claims.user_metadata ?? {}) as Record<string, string | undefined>;
  const name = profile?.full_name || meta.full_name || "there";
  const role = profile.role;
  if (role === "driver") redirect("/account/driver");
  if (role !== "rider" && role !== "admin") throw new Error("Your account type is not supported.");
  const phone = privateDetails?.phone ?? meta.phone;
  const firstName = name.split(" ")[0];

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Hi {firstName}</h1>
      <p className="mt-2 text-slate-600">{role === "admin" ? "Administrator dashboard." : "Your customer dashboard."}</p>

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
          <dd className="text-sm font-medium text-slate-900">{role === "rider" ? "Customer" : "Administrator"}</dd>
        </div>
      </dl>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {role === "admin" ? (
          <>
            <DashboardLink href="/admin/driver-verification" title="Driver verification" description="Review driver documents" icon={<CheckIcon className="size-6 text-emerald-700" />} />
            <DashboardLink href="/admin/incidents" title="Safety reports" description="Review incident reports" icon={<ShieldCheckIcon className="size-6 text-red-700" />} />
          </>
        ) : (
          <>
            <DashboardLink href="/account/rides" title="My Rides" description="View and manage your bookings" icon={<CarIcon className="size-6 text-brand-600" />} />
            <DashboardLink href="/account/safety" title="Safety and trusted contacts" description="Manage emergency contacts and reports" icon={<ShieldCheckIcon className="size-6 text-red-700" />} />
            <DashboardLink href="/account/notifications" title="Notifications" description="Ride updates and messages" icon={<BellIcon className="size-6 text-brand-600" />} />
          </>
        )}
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

function DashboardLink({
  href,
  title,
  description,
  icon,
}: {
  href: string;
  title: string;
  description: string;
  icon: ReactNode;
}) {
  return (
    <Link href={href} className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:bg-slate-50">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100">{icon}</div>
      <div>
        <p className="font-medium text-slate-900">{title}</p>
        <p className="text-sm text-slate-500">{description}</p>
      </div>
    </Link>
  );
}
