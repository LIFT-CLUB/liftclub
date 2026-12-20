import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { io } from "next/cache";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { DashboardHeader } from "./_components/dashboard-header";
import { BecomeDriverCard } from "./_components/become-driver-card";
import {
  BellIcon,
  CarIcon,
  CheckIcon,
  SearchIcon,
  ShieldCheckIcon,
  UserIcon,
} from "../_components/icons";

export const metadata: Metadata = {
  title: "Customer Dashboard | LiftClub",
};

export default function AccountPage() {
  return (
    <main id="main" className="flex-1 bg-slate-50">
      <div className="mx-auto max-w-5xl px-4 py-4 sm:px-8 sm:py-8">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-white" />}>
          <AccountDetails />
        </Suspense>
      </div>
    </main>
  );
}

async function AccountDetails() {
  await io();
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
  const name = profile.full_name || meta.full_name || "there";
  const role = profile.role;
  if (role === "driver") redirect("/account/driver");
  if (role !== "rider" && role !== "admin") throw new Error("Your account type is not supported.");
  const phone = privateDetails?.phone ?? meta.phone;
  const firstName = name.split(" ")[0];

  return (
    <>
      <DashboardHeader role={role} />
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-linear-to-br from-brand-50 via-white to-emerald-50 px-5 py-7 sm:px-8 sm:py-9">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">
            {role === "admin" ? "LiftClub administration" : "Your ride, your way"}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Hi {firstName}
          </h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            {role === "admin"
              ? "Choose an area to manage."
              : "What would you like to do today?"}
          </p>
        </div>

        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:gap-4 sm:p-6 lg:grid-cols-4">
          {role === "admin" ? (
            <>
              <DashboardAction
                href="/admin"
                title="Admin dashboard"
                description="View platform queues and activity"
                icon={<ShieldCheckIcon className="size-6" />}
                tone="blue"
              />
              <DashboardAction
                href="/admin/driver-verification"
                title="Driver verification"
                description="Review driver documents"
                icon={<CheckIcon className="size-6" />}
                tone="blue"
              />
              <DashboardAction
                href="/admin/incidents"
                title="Safety reports"
                description="Review incident reports"
                icon={<ShieldCheckIcon className="size-6" />}
                tone="green"
              />
            </>
          ) : (
            <>
              <DashboardAction
                href="/search"
                title="Find a ride"
                description="Search lifts near your route"
                icon={<SearchIcon className="size-6" />}
                tone="blue"
              />
              <DashboardAction
                href="/account/rides"
                title="My bookings"
                description="View your upcoming rides"
                icon={<CarIcon className="size-6" />}
                tone="green"
              />
              <DashboardAction
                href="/account/notifications"
                title="Ride updates"
                description="Messages and notifications"
                icon={<BellIcon className="size-6" />}
                tone="purple"
              />
              <DashboardAction
                href="/account/profile"
                title="My account"
                description="Manage your personal details and settings"
                icon={<UserIcon className="size-6" />}
                tone="purple"
              />
            </>
          )}
        </div>

        {role === "rider" && (
          <div className="px-4 pb-5 sm:px-6 sm:pb-6">
            <BecomeDriverCard />
          </div>
        )}

        <div
          id="account-details"
          className="border-t border-slate-100 px-5 py-5 sm:px-8"
        >
          <h2 className="text-sm font-bold text-slate-800">Account details</h2>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-slate-500">Email</dt>
              <dd className="mt-0.5 break-words font-medium text-slate-800">
                {claims.claims.email}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Mobile number</dt>
              <dd className="mt-0.5 font-medium text-slate-800">{phone ?? "Not set"}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Account type</dt>
              <dd className="mt-0.5 font-medium text-slate-800">
                {role === "rider" ? "Customer" : "Administrator"}
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </>
  );
}

function DashboardAction({
  href,
  title,
  description,
  icon,
  tone,
}: {
  href: string;
  title: string;
  description: string;
  icon: ReactNode;
  tone: "blue" | "green" | "purple";
}) {
  const tones = {
    blue: "bg-brand-100 text-brand-700 group-hover:bg-brand-600 group-hover:text-white",
    green: "bg-emerald-100 text-emerald-700 group-hover:bg-emerald-700 group-hover:text-white",
    purple: "bg-violet-100 text-violet-700 group-hover:bg-violet-600 group-hover:text-white",
  };

  return (
    <Link
      href={href}
      className="group flex min-h-28 items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:min-h-36 sm:flex-col sm:items-start sm:justify-between sm:p-5"
    >
      <span className={`grid size-12 shrink-0 place-items-center rounded-2xl transition ${tones[tone]}`}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-slate-900">{title}</span>
        <span className="mt-1 block text-sm text-slate-500">{description}</span>
      </span>
      <span aria-hidden="true" className="text-xl text-slate-400 transition group-hover:translate-x-1 group-hover:text-brand-600">
        →
      </span>
    </Link>
  );
}
