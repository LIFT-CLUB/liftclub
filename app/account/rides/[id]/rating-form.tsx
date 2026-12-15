"use client";

import { useState } from "react";
import { useActionState } from "react";
import { submitRating, type RatingState } from "@/lib/ratings/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { StarIcon } from "@/app/_components/icons";

type Props = {
  bookingId: string;
  driverName: string;
  existingRating: number | null;
};

export function RatingForm({ bookingId, driverName, existingRating }: Props) {
  const [selectedRating, setSelectedRating] = useState(existingRating || 0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [state, action, isPending] = useActionState(
    submitRating.bind(null, bookingId),
    {}
  );

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
      <h2 className="text-lg font-semibold text-slate-900">Rate Your Ride</h2>
      <p className="mt-1 text-sm text-slate-600">
        How was your experience with {driverName}?
      </p>

      {state.message && (
        <Alert tone={state.status === "success" ? "success" : "error"}>
          {state.message}
        </Alert>
      )}

      <form action={action} className="mt-4 space-y-4">
        <input type="hidden" name="rating" value={selectedRating} />

        <div>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setSelectedRating(star)}
                onMouseEnter={() => setHoveredRating(star)}
                onMouseLeave={() => setHoveredRating(0)}
                className="p-1"
              >
                <StarIcon
                  className={`size-8 transition-colors ${
                    star <= (hoveredRating || selectedRating)
                      ? "fill-yellow-400 text-yellow-400"
                      : "fill-slate-200 text-slate-200"
                  }`}
                />
              </button>
            ))}
          </div>
          {state.errors?.rating && (
            <p className="mt-1 text-sm text-red-600">{state.errors.rating}</p>
          )}
          <p className="mt-2 text-sm text-slate-500">
            {selectedRating === 0
              ? "Click to rate"
              : selectedRating === 5
              ? "Excellent!"
              : selectedRating === 4
              ? "Very Good"
              : selectedRating === 3
              ? "Good"
              : selectedRating === 2
              ? "Fair"
              : "Poor"}
          </p>
        </div>

        <div>
          <label htmlFor="review" className="block text-sm font-medium text-slate-700">
            Review (optional)
          </label>
          <textarea
            id="review"
            name="review"
            rows={3}
            maxLength={500}
            placeholder="Share your experience with other riders..."
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
          {state.errors?.review && (
            <p className="mt-1 text-sm text-red-600">{state.errors.review}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isPending || selectedRating === 0}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {isPending ? "Submitting..." : existingRating ? "Update Rating" : "Submit Rating"}
        </button>
      </form>
    </div>
  );
}
