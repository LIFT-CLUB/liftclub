"use client";

import { useState } from "react";
import { useActionState } from "react";
import { submitRating, type RatingState } from "@/lib/ratings/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { StarIcon } from "@/app/_components/icons";

const ratingTags = [
  { value: "on_time", label: "On time" },
  { value: "no_show", label: "No-show" },
  { value: "safe_driving", label: "Safe driving" },
  { value: "rude", label: "Rude" },
] as const;

type Props = {
  bookingId: string;
  driverName: string;
  existingRating: { rating: number; tags: string[]; review: string | null } | null;
  locked: boolean;
};

export function RatingForm({ bookingId, driverName, existingRating, locked }: Props) {
  const [selectedRating, setSelectedRating] = useState(existingRating?.rating ?? 0);
  const [selectedTags, setSelectedTags] = useState<string[]>(existingRating?.tags ?? []);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [state, action, isPending] = useActionState<RatingState, FormData>(
    submitRating.bind(null, bookingId),
    {},
  );

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
      <h2 className="text-lg font-semibold text-slate-900">Rate your ride</h2>
      <p className="mt-1 text-sm text-slate-600">How was your experience with {driverName}?</p>
      <p className="mt-2 text-xs text-slate-500">
        Ratings are private until both people submit or 48 hours after trip completion. Safety concerns should be sent through the separate incident report.
      </p>

      {state.message && (
        <Alert tone={state.status === "success" ? "success" : "error"}>
          {state.message}
        </Alert>
      )}

      {locked && existingRating ? (
        <div className="mt-4 rounded-xl bg-slate-50 p-4">
          <p className="font-medium text-slate-800">Your rating is now visible and can no longer be changed.</p>
          <p className="mt-2 text-sm text-slate-600">{existingRating.rating}/5 stars</p>
          <p className="mt-1 text-sm text-slate-600">{existingRating.tags.join(", ") || "No quick tags"}</p>
          {existingRating.review && <p className="mt-2 text-sm text-slate-700">{existingRating.review}</p>}
        </div>
      ) : (
        <form action={action} className="mt-4 space-y-4">
          <input type="hidden" name="rating" value={selectedRating} />
          <div>
            <div className="flex items-center gap-1" role="group" aria-label="Rate your driver from one to five stars">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`${star} star${star === 1 ? "" : "s"}`}
                  aria-pressed={selectedRating === star}
                  onClick={() => setSelectedRating(star)}
                  onMouseEnter={() => setHoveredRating(star)}
                  onMouseLeave={() => setHoveredRating(0)}
                  className="rounded p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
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
            {state.errors?.rating && <p className="mt-1 text-sm text-red-600">{state.errors.rating}</p>}
            <p className="mt-2 text-sm text-slate-500">
              {selectedRating === 0 ? "Choose a star rating" : `${selectedRating} out of 5`}
            </p>
          </div>

          <fieldset>
            <legend className="text-sm font-medium text-slate-700">Quick tags (optional)</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {ratingTags.map((tag) => (
                <label key={tag.value} className="cursor-pointer">
                  <input
                    type="checkbox"
                    name="tags"
                    value={tag.value}
                    checked={selectedTags.includes(tag.value)}
                    onChange={(event) => {
                      setSelectedTags((current) => event.target.checked
                        ? [...current, tag.value]
                        : current.filter((value) => value !== tag.value));
                    }}
                    className="peer sr-only"
                  />
                  <span className="inline-flex rounded-full border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 peer-checked:border-brand-500 peer-checked:bg-brand-50 peer-checked:text-brand-800 peer-focus-visible:outline-2 peer-focus-visible:outline-brand-600">
                    {tag.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="rider-rating-review" className="block text-sm font-medium text-slate-700">
              Short comment (optional)
            </label>
            <textarea
              id="rider-rating-review"
              name="review"
              rows={3}
              maxLength={500}
              defaultValue={existingRating?.review ?? ""}
              placeholder="Share a brief note about the trip"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
            {state.errors?.review && <p className="mt-1 text-sm text-red-600">{state.errors.review}</p>}
          </div>

          <button
            type="submit"
            disabled={isPending || selectedRating === 0}
            className="rounded-lg bg-linear-to-r from-violet-600 to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-violet-600/25 hover:shadow-md disabled:opacity-50"
          >
            {isPending ? "Submitting..." : existingRating ? "Update rating" : "Submit rating"}
          </button>
        </form>
      )}
    </section>
  );
}
