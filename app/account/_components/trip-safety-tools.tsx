"use client";

import Link from "next/link";
import type { TrustedContact } from "@/lib/safety/actions";

type Props = {
  origin: string;
  destination: string;
  departureTime: string;
  contacts: TrustedContact[];
};

export function TripSafetyTools({ origin, destination, departureTime, contacts }: Props) {
  const formattedDeparture = new Intl.DateTimeFormat("en-ZA", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Johannesburg",
  }).format(new Date(departureTime));
  const tripDetails = `My LiftClub trip is from ${origin} to ${destination}, departing ${formattedDeparture}. I will update you if my plans change.`;
  const message = encodeURIComponent(tripDetails);

  return (
    <section className="rounded-3xl border border-red-200 bg-white p-6 sm:p-8">
      <h2 className="text-lg font-semibold text-slate-900">Trip safety</h2>
      <p className="mt-1 text-sm text-slate-600">
        Share these trip details with someone you trust, or call emergency services. This does not share live location.
      </p>

      <div className="mt-4 flex flex-wrap gap-3">
        <a
          href="tel:112"
          className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
        >
          Call emergency services (112)
        </a>
        <Link
          href="/account/safety"
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Manage trusted contacts
        </Link>
      </div>

      {contacts.length > 0 ? (
        <ul className="mt-5 space-y-2">
          {contacts.map((contact) => (
            <li key={contact.id}>
              <a
                href={`sms:${contact.phone}?body=${message}`}
                className="text-sm font-medium text-brand-700 underline underline-offset-4 hover:text-brand-800"
              >
                Text trip details to {contact.name}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-slate-600">
          Add a trusted contact to share trip details by text.
        </p>
      )}

      <p className="mt-4 text-xs text-slate-500">
        Your messaging app opens with a draft. You choose whether to send it. LiftClub does not receive an SOS alert.
      </p>
    </section>
  );
}
