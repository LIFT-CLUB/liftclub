"use client";

import { useState } from "react";
import {
  previewRecurringRide,
  requestRecurringRide,
  type RecurringRideOptions,
  type RecurringRideState,
} from "@/lib/rides/actions";
import { formatRand } from "@/lib/pricing";
import { isoWeekday, southAfricanDate } from "@/lib/rides/recurrence";

const weekdays = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 7, label: "Sun" },
];

type Props = {
  ride: {
    id: string;
    origin_address: string;
    destination_address: string;
    departure_time: string;
    available_seats: number;
  };
};

function formatTripDate(date: string) {
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: "Africa/Johannesburg",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(`${date}T12:00:00+02:00`));
}

export function RecurringBookingForm({ ride }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedWeekdays, setSelectedWeekdays] = useState([
    isoWeekday(southAfricanDate(ride.departure_time)),
  ]);
  const [periodWeeks, setPeriodWeeks] = useState(2);
  const [direction, setDirection] = useState<"one_way" | "return">("one_way");
  const [seats, setSeats] = useState(1);
  const [pickupAddress, setPickupAddress] = useState("");
  const [dropoffAddress, setDropoffAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [preview, setPreview] = useState<RecurringRideState | null>(null);
  const [isPending, setIsPending] = useState(false);

  const options = (): RecurringRideOptions => ({
    rideId: ride.id,
    selectedWeekdays: [...selectedWeekdays].sort((a, b) => a - b),
    periodWeeks,
    direction,
    seats,
  });

  function updateOptions(update: () => void) {
    update();
    setPreview(null);
  }

  async function handlePreview() {
    setIsPending(true);
    setPreview(await previewRecurringRide(options()));
    setIsPending(false);
  }

  async function handleRequest() {
    setIsPending(true);
    setPreview(await requestRecurringRide({
      ...options(),
      pickupAddress,
      dropoffAddress,
      notes,
    }));
    setIsPending(false);
  }

  const trips = preview?.status === "success" ? preview.trips ?? [] : [];
  const totalCents = trips.reduce((total, trip) => total + trip.pricePerSeatCents * seats, 0);

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        className="w-full rounded-lg border border-brand-200 px-4 py-2.5 text-sm font-medium text-brand-700 hover:bg-brand-50"
      >
        {isOpen ? "Close recurring options" : "Request recurring bookings"}
      </button>

      {isOpen && (
        <div className="mt-3 space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div>
            <h4 className="font-semibold text-slate-900">Set up a standing seat</h4>
            <p className="mt-1 text-sm text-slate-600">
              This ride sets the route, driver, and usual departure time. Every selected date must have a matching trip within 1 hour of this departure.
            </p>
          </div>

          <div>
            <p className="text-sm font-medium text-slate-700">Repeat on</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {weekdays.map((day) => {
                const checked = selectedWeekdays.includes(day.value);
                return (
                  <label
                    key={day.value}
                    className={`cursor-pointer rounded-lg border px-3 py-2 text-sm ${
                      checked
                        ? "border-brand-600 bg-brand-50 font-semibold text-brand-700"
                        : "border-slate-300 bg-white text-slate-600"
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={checked}
                      onChange={() => updateOptions(() => {
                        setSelectedWeekdays((current) =>
                          checked
                            ? current.filter((value) => value !== day.value)
                            : [...current, day.value],
                        );
                      })}
                    />
                    {day.label}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`period-${ride.id}`} className="block text-sm font-medium text-slate-700">
                Series length
              </label>
              <select
                id={`period-${ride.id}`}
                value={periodWeeks}
                onChange={(event) => updateOptions(() => setPeriodWeeks(Number(event.target.value)))}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value={1}>1 week</option>
                <option value={2}>2 weeks (pilot maximum)</option>
              </select>
            </div>
            <div>
              <label htmlFor={`seats-${ride.id}`} className="block text-sm font-medium text-slate-700">
                Number of seats
              </label>
              <select
                id={`seats-${ride.id}`}
                value={seats}
                onChange={(event) => updateOptions(() => setSeats(Number(event.target.value)))}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {Array.from({ length: Math.min(ride.available_seats, 4) }, (_, index) => index + 1).map((count) => (
                  <option key={count} value={count}>{count} seat{count === 1 ? "" : "s"}</option>
                ))}
              </select>
            </div>
          </div>

          <fieldset>
            <legend className="text-sm font-medium text-slate-700">Trip direction</legend>
            <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-700">
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name={`direction-${ride.id}`}
                  checked={direction === "one_way"}
                  onChange={() => updateOptions(() => setDirection("one_way"))}
                />
                One way
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name={`direction-${ride.id}`}
                  checked={direction === "return"}
                  onChange={() => updateOptions(() => setDirection("return"))}
                />
                Return (requires a later reverse-route trip each day)
              </label>
            </div>
          </fieldset>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`pickup-${ride.id}`} className="block text-sm font-medium text-slate-700">
                Pickup address
              </label>
              <input
                id={`pickup-${ride.id}`}
                required
                maxLength={250}
                value={pickupAddress}
                onChange={(event) => {
                  setPickupAddress(event.target.value);
                  setPreview(null);
                }}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor={`dropoff-${ride.id}`} className="block text-sm font-medium text-slate-700">
                Drop-off address
              </label>
              <input
                id={`dropoff-${ride.id}`}
                required
                maxLength={250}
                value={dropoffAddress}
                onChange={(event) => {
                  setDropoffAddress(event.target.value);
                  setPreview(null);
                }}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor={`notes-${ride.id}`} className="block text-sm font-medium text-slate-700">
              Notes (optional)
            </label>
            <textarea
              id={`notes-${ride.id}`}
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(event) => {
                setNotes(event.target.value);
                setPreview(null);
              }}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>

          <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            No payment is collected for recurring bookings yet. Paystack is not enabled. Each trip is still subject to the existing cancellation rules.
          </p>

          {preview?.status === "error" && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
              {preview.message}
            </p>
          )}

          {preview?.status === "success" && (
            <div className="space-y-3 rounded-lg border border-emerald-200 bg-white p-3">
              <p className="text-sm font-semibold text-slate-900">
                Review {trips.length} trip{trips.length === 1 ? "" : "s"}
                {preview.skippedHolidayCount
                  ? ` · ${preview.skippedHolidayCount} public holiday date${preview.skippedHolidayCount === 1 ? "" : "s"} skipped`
                  : ""}
              </p>
              <ul className="max-h-52 space-y-2 overflow-y-auto text-sm">
                {trips.map((trip) => (
                  <li key={trip.rideId} className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2 last:border-0">
                    <span className="text-slate-700">
                      {formatTripDate(trip.date)} · {trip.departureTime} · {trip.direction === "outbound" ? "Outbound" : "Return"}
                    </span>
                    <span className="shrink-0 font-medium text-slate-900">
                      {formatRand(trip.pricePerSeatCents * seats)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-sm font-semibold text-slate-900">
                Estimated series total: {formatRand(totalCents)}
              </p>
              <p className="text-xs text-slate-500">
                This is an estimate only; no charge is made. The driver must approve the series.
              </p>
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              disabled={isPending || selectedWeekdays.length === 0}
              onClick={handlePreview}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              {isPending ? "Checking..." : "Check matching dates"}
            </button>
            {preview?.status === "success" && !preview.message && (
              <button
                type="button"
                disabled={isPending || !pickupAddress.trim() || !dropoffAddress.trim()}
                onClick={handleRequest}
                className="flex-1 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
              >
                {isPending ? "Sending..." : "Send series request"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
