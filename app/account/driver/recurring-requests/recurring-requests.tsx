"use client";

import { useState } from "react";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { respondToRecurringBooking, type RequestState } from "@/lib/driver/actions";
import { formatRand } from "@/lib/pricing";

type SeriesRequest = {
  id: string;
  riderName: string;
  startDate: string;
  endDate: string;
  periodWeeks: number;
  selectedWeekdays: string[];
  direction: string;
  seats: number;
  pickupAddress: string;
  dropoffAddress: string;
  notes: string | null;
  legs: {
    id: string;
    seats: number;
    riderName: string;
    ride: {
      id: string;
      originAddress: string;
      destinationAddress: string;
      departureTime: string;
      pricePerSeatCents: number;
    } | null;
  }[];
};

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: "Africa/Johannesburg",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function RecurringRequests({ requests: initialRequests }: { requests: SeriesRequest[] }) {
  const [requests, setRequests] = useState(initialRequests);
  const [actionState, setActionState] = useState<RequestState | null>(null);
  const [pendingSeriesId, setPendingSeriesId] = useState<string | null>(null);

  async function respond(seriesId: string, decision: "accept" | "reject") {
    setPendingSeriesId(seriesId);
    const result = await respondToRecurringBooking(seriesId, decision);
    setActionState(result);
    setPendingSeriesId(null);
    if (result.status === "success") {
      setRequests((current) => current.filter((request) => request.id !== seriesId));
    }
  }

  return (
    <div className="space-y-4">
      {actionState?.message && (
        <Alert tone={actionState.status === "success" ? "success" : "error"}>
          {actionState.message}
        </Alert>
      )}
      {requests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="font-medium text-slate-900">No pending recurring requests</p>
          <p className="mt-1 text-sm text-slate-600">New standing-seat requests will appear here.</p>
        </div>
      ) : (
        requests.map((request) => {
          const estimatedTotal = request.legs.reduce(
            (total, leg) => total + (leg.ride?.pricePerSeatCents ?? 0) * leg.seats,
            0,
          );
          return (
            <section key={request.id} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">{request.riderName}</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {request.direction === "return" ? "Return journey" : "One way"} · {request.seats} seat{request.seats === 1 ? "" : "s"} · {request.periodWeeks} week{request.periodWeeks === 1 ? "" : "s"}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {request.selectedWeekdays.join(", ")} · {request.startDate} to {request.endDate}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={pendingSeriesId !== null}
                    onClick={() => respond(request.id, "accept")}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {pendingSeriesId === request.id ? "Updating..." : "Accept series"}
                  </button>
                  <button
                    type="button"
                    disabled={pendingSeriesId !== null}
                    onClick={() => respond(request.id, "reject")}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Decline
                  </button>
                </div>
              </div>

              <div className="mt-4 grid gap-2 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                <p><span className="font-medium text-slate-700">Pickup:</span> {request.pickupAddress}</p>
                <p><span className="font-medium text-slate-700">Drop-off:</span> {request.dropoffAddress}</p>
              </div>

              <ol className="mt-4 space-y-3">
                {request.legs.map((leg) => (
                  <li key={leg.id} className="rounded-xl border border-slate-200 p-3">
                    {leg.ride ? (
                      <>
                        <p className="font-medium text-slate-900">{formatDateTime(leg.ride.departureTime)}</p>
                        <p className="mt-1 text-sm text-slate-600">
                          {leg.ride.originAddress} → {leg.ride.destinationAddress}
                        </p>
                        <p className="mt-1 text-sm text-slate-600">
                          {formatRand(leg.ride.pricePerSeatCents * leg.seats)} · {leg.seats} seat{leg.seats === 1 ? "" : "s"}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm text-red-700">This trip is no longer available.</p>
                    )}
                  </li>
                ))}
              </ol>

              {request.notes && (
                <p className="mt-3 text-sm text-slate-600">
                  <span className="font-medium">Rider note:</span> {request.notes}
                </p>
              )}
              <p className="mt-3 text-sm font-semibold text-slate-900">
                Estimated value: {formatRand(estimatedTotal)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Payments are not collected through LiftClub yet. Each accepted trip can still be cancelled separately.
              </p>
            </section>
          );
        })
      )}
    </div>
  );
}
