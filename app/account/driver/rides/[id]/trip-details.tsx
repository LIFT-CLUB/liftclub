"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { acceptRequest, rejectRequest } from "@/lib/driver/actions";
import { completeRide, startRide, type RideState } from "@/lib/rides/actions";
import type { RequestState } from "@/lib/driver/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { MapPinIcon, ClockIcon, CarIcon, BanknoteIcon, UserIcon, CheckIcon, XIcon } from "@/app/_components/icons";
import { LiveLocationSharing } from "@/app/account/_components/live-location-sharing";
import { TripSafetyTools } from "@/app/account/_components/trip-safety-tools";
import { BookingConversation } from "@/app/account/_components/booking-conversation";
import { BookingCall } from "@/app/account/_components/booking-call";
import { PickupPinEntry } from "./pickup-pin-entry";
import type { TrustedContact } from "@/lib/safety/actions";
import { formatRand } from "@/lib/pricing";
import { RiderRatingForm } from "./rider-rating-form";

type Ride = {
  id: string;
  origin_address: string;
  destination_address: string;
  departure_time: string;
  available_seats: number;
  price_per_seat: number;
  price_per_seat_cents: number;
  route_distance_meters: number | null;
  status: string;
  notes: string | null;
  created_at: string;
  vehicles: {
    id: string;
    make: string;
    model: string;
    year: number;
    colour: string;
    registration_number: string;
  }[] | null;
  profiles: {
    id: string;
    full_name: string;
  }[] | null;
};

type OptimizedStop = {
  requestId: string;
  riderName: string;
  type: "pickup" | "dropoff";
  address: string;
  latitude: number;
  longitude: number;
};

type Request = {
  id: string;
  rider_id: string;
  recurring_series_id: string | null;
  seats_requested: number;
  pickup_address: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  dropoff_address: string | null;
  dropoff_lat: number | null;
  dropoff_lng: number | null;
  notes: string | null;
  status: string;
  created_at: string;
  profiles: {
    id: string;
    full_name: string;
  }[] | null;
  ratingRevealed: boolean;
  riderRating: { rating: number; tags: string[]; review: string | null } | null;
  driverRating: { rating: number; tags: string[]; review: string | null } | null;
  riderRatingSummary: { average: number; count: number };
  paymentStatus: "pending" | "paid" | "failed" | "abandoned" | "refunded" | "cash_pending" | "cash_paid" | null;
};

type Props = {
  ride: Ride;
  requests: Request[];
  optimizedStops: OptimizedStop[];
  stopOrderError: string | null;
  mapsDemoMode: boolean;
  contacts: TrustedContact[];
  currentUserId: string;
};

export function TripDetails({
  ride,
  requests,
  optimizedStops,
  stopOrderError,
  mapsDemoMode,
  contacts,
  currentUserId,
}: Props) {
  const router = useRouter();
  const [actionState, setActionState] = useState<RequestState | RideState | null>(null);
  const [localRequests, setLocalRequests] = useState(requests);
  const [rideStatus, setRideStatus] = useState(ride.status);
  const [availableSeats, setAvailableSeats] = useState(ride.available_seats);

  const departure = new Date(ride.departure_time);

  const pendingRequests = localRequests.filter((r) => r.status === "pending");
  const acceptedRequests = localRequests.filter((r) => r.status === "accepted");
  const rejectedRequests = localRequests.filter((r) => r.status === "rejected");
  const completedRequests = localRequests.filter((r) => r.status === "completed");

  async function handleStart() {
    const result = await startRide(ride.id);
    setActionState(result);
    if (result.status === "success") setRideStatus("in_progress");
  }

  async function handleAccept(requestId: string) {
    const result = await acceptRequest(requestId);
    setActionState(result);
    if (result.status === "success") {
      const accepted = localRequests.find((request) => request.id === requestId);
      if (accepted) setAvailableSeats((seats) => seats - accepted.seats_requested);
      setLocalRequests((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, status: "accepted" } : r))
      );
      router.refresh();
    }
  }

  async function handleReject(requestId: string) {
    const result = await rejectRequest(requestId);
    setActionState(result);
    if (result.status === "success") {
      setLocalRequests((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, status: "rejected" } : r))
      );
    }
  }

  async function handleComplete() {
    const result = await completeRide(ride.id);
    setActionState(result);
    if (result.status === "success") {
      setRideStatus("completed");
      setLocalRequests((prev) =>
        prev.map((r) => (r.status === "accepted" ? { ...r, status: "completed" } : r))
      );
    }
  }

  async function handleConfirmCash(requestId: string) {
    try {
      const response = await fetch("/api/payments/cash/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: requestId }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Could not confirm the cash payment.");
      }
      setLocalRequests((prev) =>
        prev.map((request) =>
          request.id === requestId ? { ...request, paymentStatus: "cash_paid" } : request
        )
      );
      setActionState({ status: "success", message: "Cash payment confirmed." });
      router.refresh();
    } catch (error) {
      setActionState({
        status: "error",
        message: error instanceof Error ? error.message : "Could not confirm the cash payment.",
      });
    }
  }

  const isPast = departure < new Date();
  const canComplete = rideStatus === "in_progress" || (rideStatus === "scheduled" && isPast);

  return (
    <div className="space-y-6">
      {actionState?.message && (
        <Alert tone={actionState.status === "success" ? "success" : "error"}>{actionState.message}</Alert>
      )}

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Trip Details</h1>
            <p className="mt-1 text-slate-600">
              {departure.toLocaleDateString()} at {departure.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>
          <span className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-medium ${
            rideStatus === "scheduled" ? "bg-brand-100 text-brand-700" :
            rideStatus === "completed" ? "bg-emerald-100 text-emerald-700" :
            rideStatus === "cancelled" ? "bg-slate-100 text-slate-600" :
            "bg-yellow-100 text-yellow-700"
          }`}>
            {rideStatus}
          </span>
        </div>

        {rideStatus === "scheduled" && (
          <button
            onClick={handleStart}
            className="mt-4 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            Start ride
          </button>
        )}
        {canComplete && (
          <button
            onClick={handleComplete}
            className="mt-4 ml-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Mark as Completed
          </button>
        )}
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <MapPinIcon className="mt-0.5 size-5 text-brand-600" />
            <div>
              <p className="text-sm text-slate-500">From</p>
              <p className="font-medium text-slate-900">{ride.origin_address}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <MapPinIcon className="mt-0.5 size-5 text-emerald-600" />
            <div>
              <p className="text-sm text-slate-500">To</p>
              <p className="font-medium text-slate-900">{ride.destination_address}</p>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-3">
            <ClockIcon className="size-5 text-slate-500" />
            <div>
              <p className="text-xs text-slate-500">Departure</p>
              <p className="text-sm font-medium text-slate-900">
                {departure.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-3">
            <CarIcon className="size-5 text-slate-500" />
            <div>
              <p className="text-xs text-slate-500">Seats left</p>
              <p className="text-sm font-medium text-slate-900">{availableSeats}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-3">
            <BanknoteIcon className="size-5 text-slate-500" />
            <div>
              <p className="text-xs text-slate-500">Price</p>
              <p className="text-sm font-medium text-slate-900">{formatRand(ride.price_per_seat_cents)}/seat</p>
            </div>
          </div>
        </div>

        {ride.vehicles && ride.vehicles[0] && (
          <div className="mt-6 rounded-lg border border-slate-200 p-4">
            <p className="text-sm text-slate-500">Vehicle</p>
            <p className="font-medium text-slate-900">
              {ride.vehicles[0].year} {ride.vehicles[0].make} {ride.vehicles[0].model}
            </p>
            <p className="text-sm text-slate-600">{ride.vehicles[0].colour} | {ride.vehicles[0].registration_number}</p>
          </div>
        )}

        {ride.notes && (
          <div className="mt-4">
            <p className="text-sm text-slate-500">Notes</p>
            <p className="mt-1 text-slate-700">{ride.notes}</p>
          </div>
        )}
      </div>

      {(rideStatus === "scheduled" || rideStatus === "in_progress") && acceptedRequests.length > 0 && (
        <LiveLocationSharing
          rideId={ride.id}
          currentUserId={currentUserId}
          driverId={ride.profiles?.[0]?.id ?? currentUserId}
          pickupLocations={acceptedRequests.flatMap((request) =>
            request.pickup_address && request.pickup_lat !== null && request.pickup_lng !== null
              ? [{
                  label: request.profiles?.[0]?.full_name || "Passenger",
                  address: request.pickup_address,
                  latitude: request.pickup_lat,
                  longitude: request.pickup_lng,
                }]
              : []
          )}
        />
      )}

      {acceptedRequests.length > 0 && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-slate-900">Passenger stop order</h2>
          <p className="mt-1 text-sm text-slate-600">
            {mapsDemoMode
              ? "The no-cost Demo Key lists stops in passenger-request order. Confirm the sequence before departure."
              : "Stops are ordered by driving time, with each passenger picked up before their drop-off."}
          </p>
          {stopOrderError ? (
            <Alert tone="error">{stopOrderError}</Alert>
          ) : optimizedStops.length > 0 ? (
            <ol className="mt-4 space-y-3">
              {optimizedStops.map((stop, index) => (
                <li key={`${stop.requestId}-${stop.type}`} className="flex items-start gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {stop.type === "pickup" ? "Pick up" : "Drop off"} {stop.riderName}
                    </p>
                    <p className="text-sm text-slate-600">{stop.address}</p>
                  </div>
                </li>
              ))}
            </ol>
          ) : null}
        </section>
      )}

      <TripSafetyTools
        rideId={ride.id}
        origin={ride.origin_address}
        destination={ride.destination_address}
        departureTime={ride.departure_time}
        contacts={contacts}
      />

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-slate-900">Requests</h2>

        {pendingRequests.length === 0 && acceptedRequests.length === 0 && rejectedRequests.length === 0 && completedRequests.length === 0 && (
          <p className="mt-4 text-sm text-slate-500">No requests yet.</p>
        )}

        {pendingRequests.length > 0 && (
          <div className="mt-4 space-y-3">
            <p className="text-sm font-medium text-slate-700">Pending ({pendingRequests.length})</p>
            {pendingRequests.map((request) => (
              <RequestCard
                key={request.id}
                request={request}
                onAccept={handleAccept}
                onReject={handleReject}
              />
            ))}
          </div>
        )}

        {acceptedRequests.length > 0 && (
          <div className="mt-6 space-y-3">
            <p className="text-sm font-medium text-emerald-700">Accepted ({acceptedRequests.length})</p>
            {acceptedRequests.map((request) => (
              <div key={request.id} className="space-y-3">
                <RequestCard
                  request={request}
                  showStatus
                  onConfirmCash={handleConfirmCash}
                />
                <PickupPinEntry bookingId={request.id} />
                <BookingConversation bookingId={request.id} currentUserId={currentUserId} />
                {(rideStatus === "scheduled" || rideStatus === "in_progress") && (
                  <BookingCall bookingId={request.id} />
                )}
              </div>
            ))}
          </div>
        )}

        {rejectedRequests.length > 0 && (
          <div className="mt-6 space-y-3">
            <p className="text-sm font-medium text-slate-500">Declined ({rejectedRequests.length})</p>
            {rejectedRequests.map((request) => (
              <RequestCard key={request.id} request={request} showStatus />
            ))}
          </div>
        )}

        {completedRequests.length > 0 && (
          <div className="mt-6 space-y-4">
            <p className="text-sm font-medium text-slate-700">Completed bookings ({completedRequests.length})</p>
            {completedRequests.map((request) => (
              <article key={request.id} className="space-y-3 rounded-xl border border-slate-200 p-4">
                <RequestCard
                  request={request}
                  showStatus
                  onConfirmCash={handleConfirmCash}
                />
                {request.riderRatingSummary.count > 0 && (
                  <p className="text-sm text-slate-600">
                    Passenger score: <strong>{request.riderRatingSummary.average.toFixed(1)}/5</strong>
                    <span className="ml-1 text-xs text-slate-500">(Bayesian score, {request.riderRatingSummary.count} revealed ratings)</span>
                  </p>
                )}
                {request.driverRating && (
                  <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                    <p className="font-medium">Passenger&apos;s rating of you: {request.driverRating.rating}/5</p>
                    {request.driverRating.tags.length > 0 && <p className="mt-1">Tags: {request.driverRating.tags.join(", ")}</p>}
                    {request.driverRating.review && <p className="mt-1">{request.driverRating.review}</p>}
                  </div>
                )}
                <RiderRatingForm
                  bookingId={request.id}
                  riderName={request.profiles?.[0]?.full_name || "this passenger"}
                  existingRating={request.riderRating}
                  locked={request.ratingRevealed}
                />
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

type RequestCardProps = {
  request: Request;
  onAccept?: (id: string) => void;
  onReject?: (id: string) => void;
  onConfirmCash?: (id: string) => void;
  showStatus?: boolean;
};

function RequestCard({ request, onAccept, onReject, onConfirmCash, showStatus }: RequestCardProps) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100">
          <UserIcon className="size-5 text-brand-600" />
        </div>
        <div>
          <p className="font-medium text-slate-900">{request.profiles?.[0]?.full_name || "Someone"}</p>
          <p className="text-sm text-slate-600">
            {request.seats_requested} seat{request.seats_requested > 1 ? "s" : ""}
          </p>
          {request.pickup_address && (
            <p className="mt-1 text-sm text-slate-500">Pickup: {request.pickup_address}</p>
          )}
          {request.dropoff_address && (
            <p className="mt-1 text-sm text-slate-500">Drop-off: {request.dropoff_address}</p>
          )}
          {request.notes && (
            <p className="mt-1 text-sm text-slate-500">&ldquo;{request.notes}&rdquo;</p>
          )}
        </div>
      </div>

      {request.recurring_series_id ? (
        <Link
          href="/account/driver/recurring-requests"
          className="shrink-0 rounded-lg border border-brand-200 px-3 py-1.5 text-sm font-medium text-brand-700 hover:bg-brand-50"
        >
          Review series
        </Link>
      ) : showStatus ? (
        <div className="flex shrink-0 flex-col items-end gap-2">
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${
            request.status === "accepted" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
          }`}>
            {request.status === "accepted" && <CheckIcon className="size-3" />}
            {request.status}
          </span>
          {request.paymentStatus === "cash_pending" && (
            <button
              type="button"
              onClick={() => onConfirmCash?.(request.id)}
              className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              Confirm cash received
            </button>
          )}
          {request.paymentStatus === "cash_paid" && (
            <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700">Cash received</span>
          )}
          {request.paymentStatus === "paid" && (
            <span className="rounded-full bg-brand-100 px-2 py-1 text-xs font-semibold text-brand-700">Paid online</span>
          )}
        </div>
      ) : (
        <div className="flex gap-2">
          <button
            onClick={() => onAccept?.(request.id)}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <CheckIcon className="size-4" />Accept
          </button>
          <button
            onClick={() => onReject?.(request.id)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <XIcon className="size-4" />Decline
          </button>
        </div>
      )}
    </div>
  );
}
