"use client";

import { useState } from "react";
import Link from "next/link";
import { cancelBooking, updateBookingNotes, type BookingState } from "@/lib/rider/actions";
import { submitRefundRequest, type RefundState } from "@/lib/rider/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { MapPinIcon, ClockIcon, BanknoteIcon, UserIcon, XIcon } from "@/app/_components/icons";
import { BookingConversation } from "@/app/account/_components/booking-conversation";
import { BookingCall } from "@/app/account/_components/booking-call";
import { LiveLocationSharing } from "@/app/account/_components/live-location-sharing";
import { TripSafetyTools } from "@/app/account/_components/trip-safety-tools";
import type { TrustedContact } from "@/lib/safety/actions";
import { formatRand } from "@/lib/pricing";
import { RatingForm } from "./rating-form";
import { PaystackPaymentButton } from "./paystack-payment-button";

type Booking = {
  id: string;
  seats_requested: number;
  pickup_address: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  dropoff_address: string | null;
  notes: string | null;
  status: string;
  created_at: string;
  rides: {
    id: string;
    origin_address: string;
    destination_address: string;
    departure_time: string;
    price_per_seat_cents: number;
    status: string;
    notes: string | null;
    available_seats: number;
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
  }[] | null;
};

type RefundRequest = {
  id: string;
  status: string;
  reason: string;
  notes: string | null;
  created_at: string;
  reviewed_at: string | null;
} | null;

type Props = {
  booking: Booking;
  pickupCode: string | null;
  refundRequest: RefundRequest;
  contacts: TrustedContact[];
  currentUserId: string;
  existingRating: { rating: number; tags: string[]; review: string | null } | null;
  ratingRevealed: boolean;
  driverRating: { rating: number; tags: string[]; review: string | null } | null;
  paymentStatus: "pending" | "paid" | "failed" | "abandoned" | "refunded" | "cash_pending" | "cash_paid" | null;
};

export function BookingDetails({
  booking,
  pickupCode,
  refundRequest,
  contacts,
  currentUserId,
  existingRating,
  ratingRevealed,
  driverRating,
  paymentStatus,
}: Props) {
  const ride = booking.rides?.[0];

  const [actionState, setActionState] = useState<BookingState | null>(null);
  const [refundState, setRefundState] = useState<RefundState | null>(null);
  const [showRefundForm, setShowRefundForm] = useState(false);
  const [notesValue, setNotesValue] = useState(booking.notes || "");
  const [localNotes, setLocalNotes] = useState(booking.notes);
  const [bookingStatus, setBookingStatus] = useState(booking.status);

  if (!ride) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
        <p className="text-slate-600">Ride details unavailable.</p>
      </div>
    );
  }

  const driverId = ride.profiles?.[0]?.id;
  const departure = new Date(ride.departure_time);

  function shareRideOnWhatsApp(rideDetails: NonNullable<Booking["rides"]>[number]) {
    const vehicle = rideDetails.vehicles?.[0];
    const details = [
      "LiftClub ride details",
      `Booking reference: ${booking.id.slice(0, 8).toUpperCase()}`,
      `Status: ${bookingStatus}`,
      `Driver: ${rideDetails.profiles?.[0]?.full_name || "Not listed"}`,
      `Route: ${rideDetails.origin_address} to ${rideDetails.destination_address}`,
      `Departure: ${departure.toLocaleString()}`,
      booking.pickup_address && `Pickup: ${booking.pickup_address}`,
      booking.dropoff_address && `Drop-off: ${booking.dropoff_address}`,
      booking.notes && `Your note: ${booking.notes}`,
      rideDetails.notes && `Driver's note: ${rideDetails.notes}`,
      `Seats: ${booking.seats_requested}`,
      `Total: ${formatRand(rideDetails.price_per_seat_cents * booking.seats_requested)}`,
      vehicle && `Vehicle: ${vehicle.year} ${vehicle.make} ${vehicle.model}, ${vehicle.colour}, registration ${vehicle.registration_number}`,
      `LiftClub: ${window.location.origin}`,
    ].filter((line): line is string => Boolean(line));

    window.open(
      `https://wa.me/?text=${encodeURIComponent(details.join("\n"))}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  const isPast = departure < new Date();
  const isCancelled = bookingStatus === "cancelled" || ride.status === "cancelled";
  const isCompleted = bookingStatus === "completed" || ride.status === "completed";
  const canCancel = !isPast && !isCancelled && !isCompleted;
  const canEditNotes = !isPast && !isCancelled && bookingStatus !== "completed";
  const canRequestRefund = isCompleted && !refundRequest;

  async function handleCancel() {
    if (!confirm("Are you sure you want to cancel this booking?")) return;
    const result = await cancelBooking(booking.id);
    setActionState(result);
    if (result.status === "success") {
      setBookingStatus("cancelled");
    }
  }

  async function handleSaveNotes() {
    const result = await updateBookingNotes(booking.id, notesValue);
    setActionState(result);
    if (result.status === "success") {
      setLocalNotes(notesValue || null);
    }
  }

  const statusColor = isCancelled
    ? "bg-slate-100 text-slate-600"
    : isCompleted
    ? "bg-emerald-100 text-emerald-700"
    : bookingStatus === "accepted"
    ? "bg-brand-100 text-brand-700"
    : "bg-yellow-100 text-yellow-700";

  return (
    <div className="space-y-6">
      {actionState?.message && (
        <Alert tone={actionState.status === "success" ? "success" : "error"}>{actionState.message}</Alert>
      )}

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Booking Details</h1>
            <p className="mt-1 text-slate-600">
              {departure.toLocaleDateString()} at {departure.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>
          <span className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-medium ${statusColor}`}>
            {isCancelled ? "Cancelled" : isCompleted ? "Completed" : bookingStatus}
          </span>
        </div>

        <div className="mt-6 space-y-4">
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

          {bookingStatus === "accepted" && ride.status === "scheduled" && (
            <div className="mt-5 flex flex-col items-start gap-2 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-900">Ride payment</p>
                <p className="mt-1 text-xs text-slate-500">
                  Secure checkout is processed by Paystack.
                </p>
              </div>
              <PaystackPaymentButton
                bookingId={booking.id}
                amountLabel={formatRand(ride.price_per_seat_cents * booking.seats_requested)}
                paymentStatus={paymentStatus}
              />
            </div>
          )}

          <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-3">
            <UserIcon className="size-5 text-slate-500" />
            <div>
              <p className="text-xs text-slate-500">Seats</p>
              <p className="text-sm font-medium text-slate-900">{booking.seats_requested}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-3">
            <BanknoteIcon className="size-5 text-slate-500" />
            <div>
              <p className="text-xs text-slate-500">Total</p>
              <p className="text-sm font-medium text-slate-900">{formatRand(ride.price_per_seat_cents * booking.seats_requested)}</p>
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
            <p className="mt-2 text-xs font-medium text-amber-800">Before boarding, confirm the vehicle and registration plate match this booking.</p>
          </div>
        )}

        {ride.profiles && ride.profiles[0] && (
          <div className="mt-4 rounded-lg border border-slate-200 p-4">
            <p className="text-sm text-slate-500">Driver</p>
            <p className="font-medium text-slate-900">{ride.profiles[0].full_name}</p>
          </div>
        )}

        {booking.pickup_address && (
          <div className="mt-4">
            <p className="text-sm text-slate-500">Pickup Location</p>
            <p className="mt-1 text-slate-700">{booking.pickup_address}</p>
          </div>
        )}
        {bookingStatus === "accepted" && pickupCode && (
          <section className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <h2 className="text-sm font-semibold text-slate-900">Your pickup verification PIN</h2>
            <p className="mt-1 text-sm text-slate-700">
              Share this six-digit code with your driver when you meet. The driver must verify it before starting the trip.
            </p>
            <p className="mt-2 text-2xl font-bold tracking-[0.35em] text-slate-900" aria-label={`Pickup PIN ${pickupCode}`}>
              {pickupCode}
            </p>
          </section>
        )}
        {booking.dropoff_address && (
          <div className="mt-4">
            <p className="text-sm text-slate-500">Drop-off Location</p>
            <p className="mt-1 text-slate-700">{booking.dropoff_address}</p>
          </div>
        )}
        <div className="mt-6 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => shareRideOnWhatsApp(ride)}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            Share ride details on WhatsApp
          </button>
          <p className="mt-2 text-xs text-slate-500">
            The WhatsApp message includes the route, schedule, addresses, fare, vehicle, and any booking notes.
          </p>
        </div>
      </div>

      {(ride.status === "scheduled" || ride.status === "in_progress")
        && bookingStatus === "accepted"
        && driverId && (
        <LiveLocationSharing
          rideId={ride.id}
          currentUserId={currentUserId}
          driverId={driverId}
          pickupLocation={
            booking.pickup_address && booking.pickup_lat !== null && booking.pickup_lng !== null
              ? {
                  address: booking.pickup_address,
                  latitude: booking.pickup_lat,
                  longitude: booking.pickup_lng,
                  label: "Your pickup",
                }
              : undefined
          }
        />
      )}

      {(bookingStatus === "accepted" || bookingStatus === "completed") && (
        <BookingConversation bookingId={booking.id} currentUserId={currentUserId} />
      )}
      {bookingStatus === "accepted" && (ride.status === "scheduled" || ride.status === "in_progress") && (
        <BookingCall bookingId={booking.id} />
      )}

      <TripSafetyTools
        rideId={ride.id}
        bookingId={booking.id}
        origin={ride.origin_address}
        destination={ride.destination_address}
        departureTime={ride.departure_time}
        contacts={contacts}
      />

      {booking.status === "completed" && ride.status === "completed" && (
        <>
          <RatingForm
            bookingId={booking.id}
            driverName={ride.profiles?.[0]?.full_name || "your driver"}
            existingRating={existingRating}
            locked={ratingRevealed}
          />
          {driverRating && (
            <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
              <h2 className="text-lg font-semibold text-slate-900">Your driver&apos;s rating of you</h2>
              <p className="mt-2 text-sm text-slate-600">{driverRating.rating}/5 stars</p>
              {driverRating.tags.length > 0 && <p className="mt-1 text-sm text-slate-600">Tags: {driverRating.tags.join(", ")}</p>}
              {driverRating.review && <p className="mt-3 text-sm text-slate-700">{driverRating.review}</p>}
            </section>
          )}
        </>
      )}

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-slate-900">Notes for the Driver</h2>
        <p className="mt-1 text-sm text-slate-600">Any special requests or messages for your driver.</p>

        {canEditNotes ? (
          <div className="mt-4">
            <textarea
              value={notesValue}
              onChange={(e) => setNotesValue(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="e.g., Please wait at the main entrance. I have a small bag."
              className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
            <button
              onClick={handleSaveNotes}
              className="mt-3 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              Save Notes
            </button>
          </div>
        ) : (
          <p className="mt-4 text-slate-700">{localNotes || "No notes added."}</p>
        )}
      </div>

      {canCancel && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-slate-900">Cancel Booking</h2>
          <p className="mt-1 text-sm text-slate-600">You can cancel your booking before the ride departs.</p>
          <button
            onClick={handleCancel}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            <XIcon className="size-4" />Cancel Booking
          </button>
        </div>
      )}

      {canRequestRefund && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-slate-900">Request Refund</h2>
          <p className="mt-1 text-sm text-slate-600">If there was an issue with your ride, you can request a refund.</p>

          {refundState?.message && (
            <Alert tone={refundState.status === "success" ? "success" : "error"}>{refundState.message}</Alert>
          )}

          {!showRefundForm ? (
            <button
              onClick={() => setShowRefundForm(true)}
              className="mt-4 rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200"
            >
              Request Refund
            </button>
          ) : (
            <form action={async (formData) => {
              const result = await submitRefundRequest(refundState || {}, formData);
              setRefundState(result);
              if (result.status === "success") {
                setShowRefundForm(false);
              }
            }} className="mt-4 space-y-4">
              <input type="hidden" name="bookingId" value={booking.id} />

              <div>
                <label htmlFor="reason" className="block text-sm font-medium text-slate-700">Reason</label>
                <select
                  id="reason"
                  name="reason"
                  required
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                >
                  <option value="">Select a reason</option>
                  <option value="driver_no_show">Driver did not show up</option>
                  <option value="wrong_pickup">Pickup location was wrong</option>
                  <option value="late_arrival">Driver was significantly late</option>
                  <option value="safety_concern">Safety concern during ride</option>
                  <option value="vehicle_mismatch">Vehicle was different from listing</option>
                  <option value="other">Other</option>
                </select>
                {refundState?.errors?.reason && (
                  <p className="mt-1 text-sm text-red-600">{refundState.errors.reason}</p>
                )}
              </div>

              <div>
                <label htmlFor="notes" className="block text-sm font-medium text-slate-700">Details (optional)</label>
                <textarea
                  id="notes"
                  name="notes"
                  rows={3}
                  placeholder="Please provide more details about your refund request..."
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="submit"
                  className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
                >
                  Submit Request
                </button>
                <button
                  type="button"
                  onClick={() => setShowRefundForm(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {refundRequest && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-slate-900">Refund Request</h2>

          <div className="mt-4 space-y-3">
            <div>
              <p className="text-sm text-slate-500">Status</p>
              <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                refundRequest.status === "approved" ? "bg-emerald-100 text-emerald-700" :
                refundRequest.status === "rejected" ? "bg-red-100 text-red-700" :
                "bg-yellow-100 text-yellow-700"
              }`}>
                {refundRequest.status}
              </span>
            </div>
            <div>
              <p className="text-sm text-slate-500">Reason</p>
              <p className="text-slate-700">{refundRequest.reason}</p>
            </div>
            {refundRequest.notes && (
              <div>
                <p className="text-sm text-slate-500">Details</p>
                <p className="text-slate-700">{refundRequest.notes}</p>
              </div>
            )}
            <div>
              <p className="text-sm text-slate-500">Submitted</p>
              <p className="text-slate-700">{new Date(refundRequest.created_at).toLocaleDateString()}</p>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center gap-3">
        <Link
          href="/account/rides"
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Back to My Rides
        </Link>
      </div>
    </div>
  );
}
