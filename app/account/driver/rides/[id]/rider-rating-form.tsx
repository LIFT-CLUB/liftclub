"use client";

import { useActionState, useState } from "react";
import { submitRiderRating, type RatingState } from "@/lib/ratings/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { StarIcon } from "@/app/_components/icons";

const ratingTags = [
  { value: "on_time", label: "On time" },
  { value: "no_show", label: "No-show" },
  { value: "rude", label: "Rude" },
] as const;

type ExistingRating = {
  rating: number;
  tags: string[];
  review: string | null;
};

export function RiderRatingForm({
  bookingId,
  riderName,
  existingRating,
  locked,
}: {
  bookingId: string;
  riderName: string;
  existingRating: ExistingRating | null;
  locked: boolean;
}) {
  const [selectedRating, setSelectedRating] = useState(existingRating?.rating ?? 0);
  const [selectedTags, setSelectedTags] = useState<string[]>(existingRating?.tags ?? []);
  const [state, action, isPending] = useActionState<RatingState, FormData>(
    submitRiderRating.bind(null, bookingId),
    {},
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white/70 p-4">
      <h3 className="font-semibold text-slate-900">Rate {riderName}</h3>
      <p className="mt-1 text-xs text-slate-500">
        Your rating stays private until both people submit or 48 hours after completion. Report safety issues separately.
      </p>
      {state.message && <Alert tone={state.status === "success" ? "success" : "error"}>{state.message}</Alert>}
      {locked && existingRating ? (
        <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
          Your rating is visible and can no longer be changed: {existingRating.rating}/5.
          {existingRating.tags.length > 0 && <p className="mt-1">{existingRating.tags.join(", ")}</p>}
          {existingRating.review && <p className="mt-1">{existingRating.review}</p>}
        </div>
      ) : (
        <form action={action} className="mt-3 space-y-3">
          <input type="hidden" name="rating" value={selectedRating} />
          <div className="flex items-center gap-1" role="group" aria-label={`Rate ${riderName} from one to five stars`}>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`${star} star${star === 1 ? "" : "s"}`}
                aria-pressed={selectedRating === star}
                onClick={() => setSelectedRating(star)}
                className="rounded p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
              >
                <StarIcon className={`size-7 ${star <= selectedRating ? "fill-yellow-400 text-yellow-400" : "fill-slate-200 text-slate-200"}`} />
              </button>
            ))}
          </div>
          {state.errors?.rating && <p className="text-sm text-red-600">{state.errors.rating}</p>}
          <fieldset>
            <legend className="text-xs font-medium text-slate-700">Quick tags</legend>
            <div className="mt-1 flex flex-wrap gap-2">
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
                  <span className="inline-flex rounded-full border border-slate-300 px-2.5 py-1 text-xs text-slate-700 peer-checked:border-brand-500 peer-checked:bg-brand-50 peer-checked:text-brand-800 peer-focus-visible:outline-2 peer-focus-visible:outline-brand-600">
                    {tag.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor={`rider-review-${bookingId}`} className="block text-xs font-medium text-slate-700">Short comment (optional)</label>
            <textarea
              id={`rider-review-${bookingId}`}
              name="review"
              rows={2}
              maxLength={500}
              defaultValue={existingRating?.review ?? ""}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {state.errors?.review && <p className="text-sm text-red-600">{state.errors.review}</p>}
          </div>
          <button type="submit" disabled={isPending || selectedRating === 0} className="rounded-lg bg-linear-to-r from-violet-600 to-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {isPending ? "Submitting..." : existingRating ? "Update rating" : "Submit rating"}
          </button>
        </form>
      )}
    </section>
  );
}
