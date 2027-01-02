import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getAppAdminStatus } from "@/lib/auth/access";
import { getAdminDashboardStats } from "@/lib/admin/actions";
import { createClient } from "@/lib/supabase/server";
import { DashboardHeader } from "@/app/account/_components/dashboard-header";
import { SiteFooter } from "@/app/_components/site-footer";
import { InviteUserForm } from "./_components/invite-user-form";

export const metadata: Metadata = {
  title: "Admin Dashboard | LiftClub",
};

export const instant = false;

const dashboardLinks = [
  {
    href: "/admin/users",
    title: "User Management",
    description: "View all registered accounts and assign roles.",
    stat: "totalUsers" as const,
    statLabel: "users",
    tone: "text-slate-700 bg-slate-100",
  },
  {
    href: "/admin/announcements",
    title: "Announcements",
    description: "Publish platform updates to everyone or selected roles.",
    stat: "totalUsers" as const,
    statLabel: "users",
    tone: "text-violet-700 bg-violet-100",
  },
  {
    href: "/admin/driver-verification",
    title: "Driver verification",
    description: "Review driver documents and approve eligible drivers.",
    stat: "pendingDrivers" as const,
    statLabel: "pending",
    tone: "text-brand-700 bg-brand-50",
  },
  {
    href: "/admin/incidents",
    title: "Complaints & safety",
    description: "Triage SOS alerts and manage reported incidents.",
    stat: "openIncidents" as const,
    statLabel: "open or reviewing",
    tone: "text-red-700 bg-red-50",
  },
  {
    href: "/admin/emergency-locations",
    title: "Emergency locations",
    description: "View live locations shared by users who requested emergency help.",
    stat: "activeEmergencyShares" as const,
    statLabel: "active",
    tone: "text-red-700 bg-red-50",
  },
  {
    href: "/account/notifications",
    title: "Notifications",
    description: "Check updates sent to your administrator account.",
    stat: "unreadNotifications" as const,
    statLabel: "unread",
    tone: "text-violet-700 bg-violet-50",
  },
];

export default async function AdminDashboardPage() {
  await connection();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/sign-in?next=/admin");

  const { isAdmin, error } = await getAppAdminStatus(supabase);
  if (error) throw new Error("Could not verify administrator access.");
  if (!isAdmin) redirect("/account");

  const stats = await getAdminDashboardStats();

  return (
    <>
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
          <DashboardHeader role="admin" />
          <div className="mb-8">
            <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand-700">
              LiftClub administration
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Admin dashboard
            </h1>
            <p className="mt-2 text-slate-600">
              Monitor key queues and continue reviewing platform activity.
            </p>
          </div>

          <section aria-label="Platform overview" className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard label="Registered accounts" value={stats.totalUsers} />
            <StatCard label="Drivers awaiting review" value={stats.pendingDrivers} />
            <StatCard label="Open incidents" value={stats.openIncidents} />
            <StatCard label="Unread notifications" value={stats.unreadNotifications} />
            <StatCard label="Active emergency shares" value={stats.activeEmergencyShares} />
          </section>

          <section aria-label="Administration work queues" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {dashboardLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-bold text-slate-900">{item.title}</h2>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${item.tone}`}>
                    {stats[item.stat]} {item.statLabel}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{item.description}</p>
                <span className="mt-5 inline-block text-sm font-semibold text-brand-700 group-hover:underline">
                  Open queue <span aria-hidden="true">→</span>
                </span>
              </Link>
            ))}
          </section>
          <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-lg font-bold text-slate-900">Invite a regular user</h2>
            <p className="mt-1 text-sm text-slate-600">
              Invitations create standard rider accounts only. Admin access is assigned separately by an existing owner.
            </p>
            <InviteUserForm />
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">{value}</p>
    </article>
  );
}
