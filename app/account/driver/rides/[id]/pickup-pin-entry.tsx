"use client";

import { FormEvent, useState } from "react";
import { verifyBookingPickupPin } from "@/lib/tracking/actions";

export function PickupPinEntry({ bookingId }: { bookingId: string }) {
  const [pin, setPin] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isVerifying || verified) return;
    setIsVerifying(true);
    const result = await verifyBookingPickupPin(bookingId, pin);
    setIsVerifying(false);
    setMessage(result.message ?? null);
    if (result.status === "success") {
      setVerified(true);
      setPin("");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-lg border border-amber-200 bg-amber-50 p-3">
      <label htmlFor={`pickup-pin-${bookingId}`} className="block text-sm font-semibold text-slate-900">
        Verify rider pickup PIN
      </label>
      {verified ? (
        <p role="status" className="mt-2 text-sm font-medium text-emerald-800">{message}</p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          <input
            id={`pickup-pin-${bookingId}`}
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            minLength={6}
            maxLength={6}
            required
            aria-describedby={`pickup-pin-help-${bookingId}`}
            className="w-36 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tracking-[0.3em]"
          />
          <button
            type="submit"
            disabled={isVerifying || pin.length !== 6}
            className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {isVerifying ? "Checking..." : "Verify PIN"}
          </button>
        </div>
      )}
      <p id={`pickup-pin-help-${bookingId}`} className="mt-1 text-xs text-slate-600">
        Ask the rider to read the PIN shown on their booking screen. It is not visible to drivers in the app.
      </p>
      {message && !verified && <p role="alert" className="mt-2 text-sm text-red-700">{message}</p>}
    </form>
  );
}
