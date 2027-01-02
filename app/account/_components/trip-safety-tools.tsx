"use client";

import Link from "next/link";
import { useActionState } from "react";
import { reportSafetyIncident, type SafetyActionState, type TrustedContact } from "@/lib/safety/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { EmergencyLocationSharing } from "./emergency-location-sharing";

type Props = {
  rideId: string;
  bookingId?: string;
  origin: string;
  destination: string;
  departureTime: string;
  contacts: TrustedContact[];
};

export function TripSafetyTools({ rideId, bookingId, origin, destination, departureTime, contacts }: Props) {
  const [sosState, sosAction, isSendingSos] = useActionState<SafetyActionState, FormData>(reportSafetyIncident, {});
  const [reportState, reportAction, isReporting] = useActionState<SafetyActionState, FormData>(reportSafetyIncident, {});
  const formattedDeparture = new Intl.DateTimeFormat("en-ZA", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Johannesburg",
  }).format(new Date(departureTime));
  const message = encodeURIComponent(
    `My LiftClub trip is from ${origin} to ${destination}, departing ${formattedDeparture}. I will update you if my plans change.`
  );

  return (
    <section className="rounded-3xl border border-red-200 bg-white p-6 sm:p-8">
      <h2 className="text-lg font-semibold text-slate-900">Trip safety</h2>
      <p className="mt-1 text-sm text-slate-600">
        Call emergency services directly if you are in danger. SOS reports and live location sharing are separate controls.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <a href="tel:112" className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800">Call emergency services (112)</a>
        <Link href="/account/safety" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Manage trusted contacts</Link>
      </div>

      <div className="mt-5">
        <EmergencyLocationSharing contacts={contacts} />
      </div>

      {sosState.message && <Alert tone={sosState.status === "success" ? "success" : "error"}>{sosState.message}</Alert>}
      <form action={sosAction} className="mt-4">
        <input type="hidden" name="category" value="sos" />
        <input type="hidden" name="rideId" value={rideId} />
        {bookingId && <input type="hidden" name="bookingId" value={bookingId} />}
        <input type="hidden" name="description" value="SOS alert submitted from an active trip." />
        <button type="submit" disabled={isSendingSos} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-800 hover:bg-red-50 disabled:opacity-50">
          {isSendingSos ? "Sending..." : "Send SOS alert to LiftClub"}
        </button>
      </form>

      <details className="mt-5 rounded-xl border border-slate-200 p-4">
        <summary className="cursor-pointer text-sm font-semibold text-slate-800">Report a safety issue</summary>
        {reportState.message && <Alert tone={reportState.status === "success" ? "success" : "error"}>{reportState.message}</Alert>}
        <form action={reportAction} className="mt-4 space-y-3">
          <input type="hidden" name="rideId" value={rideId} />
          {bookingId && <input type="hidden" name="bookingId" value={bookingId} />}
          <label className="block text-sm font-medium text-slate-700">
            Report type
            <select name="category" required className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="safety_concern">Safety concern</option>
              <option value="harassment">Harassment</option>
              <option value="vehicle_issue">Vehicle issue</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            What happened?
            <textarea name="description" required maxLength={2000} rows={3} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </label>
          {reportState.errors?.description && <p className="text-sm text-red-600">{reportState.errors.description}</p>}
          <button type="submit" disabled={isReporting} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
            {isReporting ? "Sending..." : "Send report"}
          </button>
        </form>
      </details>

      {contacts.length > 0 ? (
        <ul className="mt-5 space-y-2">
          {contacts.map((contact) => (
            <li key={contact.id}>
              <a href={`sms:${contact.phone}?body=${message}`} className="text-sm font-medium text-brand-700 underline underline-offset-4 hover:text-brand-800">
                Draft trip details to {contact.name}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-slate-600">Add a trusted contact to share trip details by text.</p>
      )}
      <p className="mt-4 text-xs text-slate-500">
        Trip-detail links open a message draft for you to review and send. LiftClub does not send SMS messages for you;
        use the separate live-location control above when you need to share your current location.
      </p>
    </section>
  );
}
