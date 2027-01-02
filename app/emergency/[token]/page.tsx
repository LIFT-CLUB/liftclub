import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getEmergencyLocationByToken } from "@/lib/safety/location-actions";
import { EmergencyLocationViewer } from "./viewer";

export const metadata: Metadata = {
  title: "Emergency location | LiftClub",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function EmergencyLocationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await connection();
  const { token } = await params;
  const location = await getEmergencyLocationByToken(token);
  if (!location) notFound();

  return (
    <main className="min-h-screen bg-canvas px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">LiftClub emergency share</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">Shared live location</h1>
        <p className="mt-2 text-sm text-slate-600">
          This link only shows location while the account owner has emergency sharing active.
        </p>
        <EmergencyLocationViewer initialLocation={location} token={token} />
      </div>
    </main>
  );
}
