"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateIncidentStatus, type AdminIncidentRecord, type IncidentStatus } from "@/lib/admin/actions";

const statuses: IncidentStatus[] = ["open", "reviewing", "resolved"];

export function IncidentQueue({ incidents }: { incidents: AdminIncidentRecord[] }) {
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Complaints and safety reports</h1>
        <p className="mt-2 text-slate-600">Only administrators can view and update these reports.</p>
      </div>
      {incidents.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">No complaints or safety reports have been submitted.</p>
      ) : (
        <div className="space-y-4">
          {incidents.map((incident) => <IncidentCard key={incident.id} incident={incident} />)}
        </div>
      )}
    </section>
  );
}

function IncidentCard({ incident }: { incident: AdminIncidentRecord }) {
  const router = useRouter();
  const [status, setStatus] = useState<IncidentStatus>(incident.status as IncidentStatus);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function saveStatus(nextStatus: IncidentStatus) {
    setIsPending(true);
    const result = await updateIncidentStatus(incident.id, nextStatus);
    setIsPending(false);
    setMessage(result.message ?? null);
    if (result.status === "success") {
      setStatus(nextStatus);
      router.refresh();
    }
  }

  return (
    <article className="rounded-3xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold capitalize text-slate-900">{formatIncidentCategory(incident.category)}</h2>
          <p className="mt-1 text-sm text-slate-600">Reported by {incident.reporter_name || "LiftClub user"}</p>
          <time className="text-xs text-slate-400" dateTime={incident.created_at}>{new Date(incident.created_at).toLocaleString()}</time>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize text-slate-700">{status}</span>
      </div>
      <p className="mt-4 whitespace-pre-wrap text-sm text-slate-700">{incident.description}</p>
      {(incident.ride_id || incident.booking_id) && (
        <p className="mt-3 break-all text-xs text-slate-400">Ride {incident.ride_id ?? "—"} · Booking {incident.booking_id ?? "—"}</p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {statuses.map((nextStatus) => (
          <button key={nextStatus} type="button" onClick={() => void saveStatus(nextStatus)} disabled={isPending || nextStatus === status} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium capitalize text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            {nextStatus}
          </button>
        ))}
      </div>
      {message && <p role="status" className="mt-2 text-sm text-slate-600">{message}</p>}
    </article>
  );
}

function formatIncidentCategory(category: string) {
  if (category === "customer_complaint") return "Customer complaint";
  if (category === "driver_complaint") return "Driver complaint";
  return category.replaceAll("_", " ");
}
