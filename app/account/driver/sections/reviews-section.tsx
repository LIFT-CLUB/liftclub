"use client";

import { useState } from "react";
import { useActionState } from "react";
import { respondToReview, type RatingState, type DriverRating } from "@/lib/ratings/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { StarIcon, UserIcon, MapPinIcon } from "@/app/_components/icons";

type Props = {
  ratings: DriverRating[];
  averageRating: number;
  totalReviews: number;
  distribution: Record<string, number>;
};

export function ReviewsSection({ ratings, averageRating, totalReviews, distribution }: Props) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Reviews</h2>
        <p className="mt-1 text-sm text-slate-600">What riders say about you.</p>
      </div>

      {/* Rating Summary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-6">
          <div className="text-center">
            <p className="text-4xl font-bold text-slate-900">{averageRating.toFixed(1)}</p>
            <div className="mt-1 flex items-center justify-center gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <StarIcon
                  key={star}
                  className={`size-4 ${
                    star <= Math.round(averageRating)
                      ? "fill-yellow-400 text-yellow-400"
                      : "fill-slate-200 text-slate-200"
                  }`}
                />
              ))}
            </div>
            <p className="mt-1 text-sm text-slate-500">{totalReviews} reviews</p>
          </div>

          {/* Rating Distribution */}
          <div className="flex-1 space-y-1">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = distribution[star] || 0;
              const percentage = totalReviews > 0 ? (count / totalReviews) * 100 : 0;
              return (
                <div key={star} className="flex items-center gap-2">
                  <span className="w-3 text-sm text-slate-600">{star}</span>
                  <StarIcon className="size-3 fill-yellow-400 text-yellow-400" />
                  <div className="flex-1 rounded-full bg-slate-100 h-2">
                    <div
                      className="rounded-full bg-yellow-400 h-2"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                  <span className="w-8 text-xs text-slate-500">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Reviews List */}
      {ratings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center">
          <StarIcon className="mx-auto size-10 text-slate-400" />
          <p className="mt-3 text-sm text-slate-600">No reviews yet.</p>
          <p className="mt-1 text-sm text-slate-500">
            Complete rides to start receiving reviews.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {ratings.map((rating) => (
            <ReviewCard key={rating.id} rating={rating} />
          ))}
        </div>
      )}
    </div>
  );
}

function ReviewCard({ rating }: { rating: DriverRating }) {
  const [showResponseForm, setShowResponseForm] = useState(false);
  const [state, action, isPending] = useActionState(respondToReview.bind(null, rating.id), {});

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100">
          <UserIcon className="size-5 text-brand-600" />
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <p className="font-medium text-slate-900">
              {rating.profiles?.full_name || "Anonymous"}
            </p>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <StarIcon
                  key={star}
                  className={`size-4 ${
                    star <= rating.rating
                      ? "fill-yellow-400 text-yellow-400"
                      : "fill-slate-200 text-slate-200"
                  }`}
                />
              ))}
            </div>
          </div>
          
          {rating.rides && (
            <p className="mt-1 text-sm text-slate-500">
              <MapPinIcon className="inline size-3 mr-1" />
              {rating.rides.origin_address} → {rating.rides.destination_address}
            </p>
          )}
          
          {rating.review && (
            <p className="mt-2 text-slate-700">{rating.review}</p>
          )}
          
          <p className="mt-2 text-xs text-slate-400">
            {new Date(rating.created_at).toLocaleDateString()}
          </p>

          {/* Driver Response */}
          {rating.rating_responses ? (
            <div className="mt-3 rounded-lg bg-slate-50 p-3">
              <p className="text-xs font-medium text-slate-500">Your response</p>
              <p className="mt-1 text-sm text-slate-700">{rating.rating_responses.response}</p>
            </div>
          ) : (
            <>
              {state.message && (
                <Alert tone={state.status === "success" ? "success" : "error"}>
                  {state.message}
                </Alert>
              )}
              
              {showResponseForm ? (
                <form action={action} className="mt-3 space-y-2">
                  <textarea
                    id="response"
                    name="response"
                    rows={2}
                    maxLength={300}
                    placeholder="Write your response..."
                    className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                  />
                  {state.errors?.review && (
                    <p className="text-sm text-red-600">{state.errors.review}</p>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={isPending}
                      className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
                    >
                      {isPending ? "Saving..." : "Submit"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowResponseForm(false)}
                      className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  onClick={() => setShowResponseForm(true)}
                  className="mt-2 text-sm font-medium text-brand-600 hover:text-brand-700"
                >
                  Respond to review
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
