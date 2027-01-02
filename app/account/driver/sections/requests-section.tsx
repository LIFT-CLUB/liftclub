"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { acceptRequest, rejectRequest, getRideRequests, type RequestState } from "@/lib/driver/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { CheckIcon, XIcon, ClockIcon, UserIcon } from "@/app/_components/icons";

type RideRequest = {
  id: string;
  recurring_series_id: string | null;
  seats_requested: number;
  pickup_address: string | null;
  notes: string | null;
  created_at: string;
  rides: {
    id: string;
    origin_address: string;
    destination_address: string;
    departure_time: string;
    driver_id: string;
  }[];
  profiles: {
    id: string;
    full_name: string;
  }[] | null;
};

export function RequestsSection() {
  const [requests, setRequests] = useState<RideRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionState, setActionState] = useState<RequestState | null>(null);

  useEffect(() => {
    let mounted = true;
    async function fetchRequests() {
      setLoading(true);
      const data = await getRideRequests();
      if (mounted) {
        setRequests(data as RideRequest[]);
        setLoading(false);
      }
    }
    fetchRequests().catch(() => {
      if (mounted) setLoading(false);
    });
    return () => { mounted = false; };
  }, []);

  async function handleAccept(requestId: string) {
    const result = await acceptRequest(requestId);
    setActionState(result);
    if (result.status === "success") {
      setRequests((prev) => prev.filter((r) => r.id !== requestId));
    }
  }

  async function handleReject(requestId: string) {
    const result = await rejectRequest(requestId);
    setActionState(result);
    if (result.status === "success") {
      setRequests((prev) => prev.filter((r) => r.id !== requestId));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Ride Requests</h2>
        <p className="mt-1 text-sm text-slate-600">People asking to join your rides.</p>
      </div>

      {actionState?.message && (
        <Alert tone={actionState.status === "success" ? "success" : "error"}>{actionState.message}</Alert>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center">
          <ClockIcon className="mx-auto size-10 text-slate-400" />
          <p className="mt-3 text-sm text-slate-600">No pending requests right now.</p>
          <p className="mt-1 text-sm text-slate-500">When someone asks to join your ride, it&apos;ll show up here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((request) => (
            <div key={request.id} className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100">
                    <UserIcon className="size-5 text-brand-600" />
                  </div>
                  <div>
                    <p className="font-medium text-slate-900">{request.profiles?.[0]?.full_name || "Someone"}</p>
                    <p className="text-sm text-slate-500">
                      wants {request.seats_requested} seat{request.seats_requested > 1 ? "s" : ""}
                    </p>
                  </div>
                </div>
                {request.recurring_series_id ? (
                  <Link
                    href="/account/driver/recurring-requests"
                    className="rounded-lg border border-brand-200 px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50"
                  >
                    Review series
                  </Link>
                ) : (
                  <div className="flex gap-2">
                    <button onClick={() => handleAccept(request.id)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700">
                      <CheckIcon className="size-4" />Accept
                    </button>
                    <button onClick={() => handleReject(request.id)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                      <XIcon className="size-4" />Decline
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-4 rounded-lg bg-slate-50 p-3">
                <p className="text-sm text-slate-600">
                  <span className="font-medium">Route:</span> {request.rides?.[0]?.origin_address} to {request.rides?.[0]?.destination_address}
                </p>
                <p className="text-sm text-slate-600">
                  <span className="font-medium">Departure:</span> {new Date(request.rides?.[0]?.departure_time || "").toLocaleString()}
                </p>
                {request.pickup_address && (
                  <p className="text-sm text-slate-600">
                    <span className="font-medium">Pickup:</span> {request.pickup_address}
                  </p>
                )}
                {request.notes && (
                  <p className="mt-2 text-sm text-slate-600">
                    <span className="font-medium">Message:</span> {request.notes}
                  </p>
                )}
              </div>

              <p className="mt-2 text-xs text-slate-400">
                Requested {new Date(request.created_at).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
