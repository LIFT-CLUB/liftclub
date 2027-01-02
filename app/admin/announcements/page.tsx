import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getAppAdminStatus } from "@/lib/auth/access";
import { getAnnouncements } from "@/lib/admin/actions";
import { createClient } from "@/lib/supabase/server";
import { DashboardHeader } from "@/app/account/_components/dashboard-header";
import { SiteFooter } from "@/app/_components/site-footer";
import { AnnouncementForm } from "./announcement-form";

export const metadata: Metadata = {
  title: "Announcements | LiftClub Admin",
};

export const instant = false;

export default async function AnnouncementsPage() {
  await connection();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/sign-in?next=/admin/announcements");

  const { isAdmin, error } = await getAppAdminStatus(supabase);
  if (error) throw new Error("Could not verify administrator access.");
  if (!isAdmin) redirect("/account");

  const announcements = await getAnnouncements();

  return (
    <>
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
          <DashboardHeader role="admin" />
          <div className="mb-6">
            <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand-700">
              LiftClub administration
            </p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Announcements
            </h1>
            <p className="mt-1 text-slate-600">
              Publish important updates to all users or to a specific role.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,.8fr)]">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="mb-5 text-lg font-bold text-slate-900">Create announcement</h2>
              <AnnouncementForm />
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-bold text-slate-900">Recent announcements</h2>
              {announcements.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No announcements have been published.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {announcements.map((announcement) => (
                    <article
                      key={announcement.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-semibold text-slate-900">{announcement.title}</h3>
                        <span className="shrink-0 rounded-full bg-brand-100 px-2 py-1 text-xs font-bold text-brand-700">
                          {announcement.audience === "all" ? "Everyone" : `${announcement.audience}s`}
                        </span>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{announcement.body}</p>
                      <time className="mt-3 block text-xs text-slate-400" dateTime={announcement.created_at}>
                        {new Date(announcement.created_at).toLocaleString()}
                      </time>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
