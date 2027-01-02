"use client";

import { useState } from "react";

type Props = {
  bookingId: string;
  amountLabel: string;
  paymentStatus: "pending" | "paid" | "failed" | "abandoned" | "refunded" | "cash_pending" | "cash_paid" | null;
};

export function PaystackPaymentButton({ bookingId, amountLabel, paymentStatus }: Props) {
  const [loading, setLoading] = useState(false);
  const [cashLoading, setCashLoading] = useState(false);
  const [error, setError] = useState("");
  const [localStatus, setLocalStatus] = useState(paymentStatus);

  async function pay() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/payments/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.authorizationUrl) {
        throw new Error(payload.error || "Could not start payment.");
      }
      window.location.assign(payload.authorizationUrl);
    } catch (paymentError) {
      setError(paymentError instanceof Error ? paymentError.message : "Could not start payment.");
      setLoading(false);
    }
  }

  async function chooseCash() {
    setCashLoading(true);
    setError("");
    try {
      const response = await fetch("/api/payments/cash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Could not select cash payment.");
      }
      setLocalStatus("cash_pending");
    } catch (paymentError) {
      setError(paymentError instanceof Error ? paymentError.message : "Could not select cash payment.");
    } finally {
      setCashLoading(false);
    }
  }

  if (localStatus === "paid") {
    return (
      <span className="inline-flex rounded-lg bg-emerald-100 px-4 py-2 text-sm font-semibold text-emerald-800">
        Paid with Paystack
      </span>
    );
  }
  if (localStatus === "cash_paid") {
    return (
      <span className="inline-flex rounded-lg bg-emerald-100 px-4 py-2 text-sm font-semibold text-emerald-800">
        Cash received
      </span>
    );
  }
  if (localStatus === "cash_pending") {
    return (
      <span className="inline-flex rounded-lg bg-amber-100 px-4 py-2 text-sm font-semibold text-amber-800">
        Cash to be paid at pickup
      </span>
    );
  }

  return (
    <div className="space-y-2">
      {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={pay}
          disabled={loading || cashLoading}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
        >
          {loading ? "Opening Paystack..." : `Pay ${amountLabel} online`}
        </button>
        <button
          type="button"
          onClick={chooseCash}
          disabled={loading || cashLoading}
          className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60"
        >
          {cashLoading ? "Saving..." : "Pay cash at pickup"}
        </button>
      </div>
    </div>
  );
}
