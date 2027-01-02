"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { EmergencyLocationRecord } from "@/lib/admin/actions";

export function EmergencyLocationQueue({ locations }: { locations: EmergencyLocationRecord[] }) {
  const router = useRouter();
  const [currentTime, setCurrentTime] = useState<number | null>(null);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => setCurrentTime(Date.now()), 0);
    const intervalId = window.setInterval(() => {
      setCurrentTime(Date.now());
      router.refresh();
    }, 15000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, [router]);

  return (
    <section className="space-y-6">
      <div>
        <p className="text-sm font-bold uppercase tracking-[0.14em] text-red-700">Emergency safety</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Active emergency locations</h1>
        <p className="mt-2 text-sm text-slate-600">
          This administrator-only queue refreshes every 15 seconds. Location updates may be stale if a user loses
          connectivity or closes the sharing page.
        </p>
      </div>
      {locations.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">
          No one is sharing an emergency location right now.
        </p>
      ) : (
        <div className="space-y-4">
          {locations.map((location) => {
            const stale = currentTime !== null
              && currentTime - new Date(location.location_updated_at).getTime() > 60000;
            const mapUrl = location.latitude !== null && location.longitude !== null
              ? `https://maps.google.com/?q=${location.latitude},${location.longitude}`
              : null;

            return (
              <article key={location.id} className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-slate-900">{location.full_name || "LiftClub user"}</h2>
                    <p className={`mt-1 text-sm font-medium ${stale ? "text-amber-700" : "text-emerald-700"}`}>
                      {stale ? "Latest update may be stale" : "Location recently updated"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Last update: {new Date(location.location_updated_at).toLocaleString("en-ZA")}
                    </p>
                  </div>
                  {mapUrl && (
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
                    >
                      Open map
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      <p className="text-xs text-slate-500">
        <Link href="/admin" className="font-semibold text-brand-700 underline underline-offset-2">Return to admin dashboard</Link>
        {" "}· Treat precise location as sensitive information and only use it to coordinate a response.
      </p>
    </section>
  );
}
