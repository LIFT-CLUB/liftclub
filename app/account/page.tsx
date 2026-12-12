import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { signOut } from "@/lib/auth/actions";
import { createClient } from "@/lib/supabase/server";
import { SiteFooter } from "../_components/site-footer";
import { SiteHeader } from "../_components/site-header";

export const metadata: Metadata = {
  title: "Your account | LiftClub",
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

const statusLabel: Record<string, string> = {
  not_submitted: "Documents not submitted yet",
  pending: "Documents in review",
  approved: "Approved to drive",
  rejected: "Changes needed",
  suspended: "Suspended",
};

async function AccountDetails() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  // proxy.ts already sends signed-out visitors to /sign-in; this covers a session that ended mid-request.
  if (!userId) redirect("/sign-in?next=/account");

  const [{ data: profile }, { data: privateDetails }] = await Promise.all([
    supabase.from("profiles").select("full_name, role, driver_status").eq("id", userId).maybeSingle(),
    supabase.from("profiles_private").select("phone").eq("id", userId).maybeSingle(),
  ]);

  // Before the database migrations run, fall back to what was given at sign-up.
  const meta = (claims.claims.user_metadata ?? {}) as Record<string, string | undefined>;
  const name = profile?.full_name || meta.full_name || "there";
  const role = profile?.role ?? meta.role ?? "rider";
  const phone = privateDetails?.phone ?? meta.phone;

  const rows = [
    { label: "Email", value: claims.claims.email },
    { label: "Mobile number", value: phone },
    { label: "Account type", value: role === "driver" ? "Driver" : "Rider" },
    ...(role === "driver"
      ? [{ label: "Driver status", value: statusLabel[profile?.driver_status ?? "not_submitted"] }]
      : []),
  ];

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Hi {name.split(" ")[0]}</h1>
      <p className="mt-2 text-slate-600">You&apos;re signed in to LiftClub.</p>

      <dl className="mt-8 divide-y divide-slate-100 border-y border-slate-100">
        {rows.map((row) => (
          <div key={row.label} className="flex flex-col gap-1 py-3.5 sm:flex-row sm:justify-between">
            <dt className="text-sm text-slate-500">{row.label}</dt>
            <dd className="text-sm font-medium text-slate-900">{row.value ?? "Not set"}</dd>
          </div>
        ))}
      </dl>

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
