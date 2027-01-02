"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type RatingState = {
  status?: "error" | "success";
  message?: string;
  errors?: Partial<Record<"rating" | "review", string>>;
};

export type DriverRating = {
  id: string;
  rating: number;
  tags: string[];
  review: string | null;
  created_at: string;
  rider_id: string;
  rides: {
    id: string;
    origin_address: string;
    destination_address: string;
    departure_time: string;
  } | null;
  profiles: {
    id: string;
    full_name: string;
  } | null;
  rating_responses: {
    id: string;
    response: string;
    created_at: string;
  } | null;
};

export type RatingSummary = {
  average: number;
  count: number;
  distribution: Record<string, number>;
};

export async function getDriverRatings(driverId: string): Promise<DriverRating[]> {
  const supabase = await createClient();
  
  const { data } = await supabase
    .from("driver_ratings")
    .select(`
      id,
      rating,
      tags,
      review,
      created_at,
      rider_id,
      rides!ride_id(id, origin_address, destination_address, departure_time),
      profiles!rider_id(id, full_name),
      rating_responses(id, response, created_at)
    `)
    .eq("driver_id", driverId)
    .order("created_at", { ascending: false })
    .limit(50);

  return (data ?? []).map((rating) => ({
    ...rating,
    rides: rating.rides?.[0] ?? null,
    profiles: rating.profiles?.[0] ?? null,
    rating_responses: rating.rating_responses?.[0] ?? null,
  }));
}

export async function getDriverRatingSummary(driverId: string): Promise<RatingSummary> {
  const supabase = await createClient();
  
  const { data } = await supabase.rpc("get_driver_rating", { driver_uuid: driverId });
  
  if (data && data[0]) {
    return {
      average: Number(data[0].average_rating) || 0,
      count: Number(data[0].total_reviews) || 0,
      distribution: (data[0].rating_distribution as Record<string, number>) || {},
    };
  }
  
  return { average: 0, count: 0, distribution: {} };
}

export async function canRateBooking(bookingId: string): Promise<{ canRate: boolean; existingRating: number | null }> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  
  if (!userId) return { canRate: false, existingRating: null };

  // Check if booking exists and is completed
  const { data: booking } = await supabase
    .from("ride_requests")
    .select("id, status, rides!ride_id(driver_id, status)")
    .eq("id", bookingId)
    .eq("rider_id", userId)
    .maybeSingle();

  if (!booking) return { canRate: false, existingRating: null };
  
  const ride = Array.isArray(booking.rides) ? booking.rides[0] : booking.rides;
  if (!ride || ride.status !== "completed" || booking.status !== "completed") return { canRate: false, existingRating: null };

  // Check if already rated
  const { data: existing } = await supabase
    .from("driver_ratings")
    .select("rating")
    .eq("booking_id", bookingId)
    .maybeSingle();

  return { canRate: true, existingRating: existing?.rating ?? null };
}

export async function submitRating(
  bookingId: string,
  prevState: RatingState,
  formData: FormData
): Promise<RatingState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  
  if (!userId) return { status: "error", message: "Sign in to submit a rating." };

  // Get booking details
  const { data: booking } = await supabase
    .from("ride_requests")
    .select("id, ride_id, status, rides!ride_id(driver_id, status)")
    .eq("id", bookingId)
    .eq("rider_id", userId)
    .maybeSingle();

  if (!booking) return { status: "error", message: "Booking not found." };
  
  const ride = Array.isArray(booking.rides) ? booking.rides[0] : booking.rides as { driver_id: string; status: string };
  if (!ride || ride.status !== "completed" || booking.status !== "completed") {
    return { status: "error", message: "Can only rate completed rides." };
  }

  const rating = Number(formData.get("rating"));
  const review = (formData.get("review") as string)?.trim() || null;
  const tags = readRatingTags(formData, ["on_time", "no_show", "safe_driving", "rude"]);

  const errors: RatingState["errors"] = {};
  if (!rating || rating < 1 || rating > 5) errors.rating = "Select a rating between 1 and 5.";
  if (review && review.length > 500) errors.review = "Review must be 500 characters or less.";
  if (!tags) return { status: "error", message: "Choose only the listed quick tags." };
  if (Object.keys(errors).length > 0) return { status: "error", errors };

  const { error } = await supabase.from("driver_ratings").upsert({
    driver_id: ride.driver_id,
    rider_id: userId,
    ride_id: booking.ride_id,
    booking_id: bookingId,
    rating,
    tags,
    review,
    updated_at: new Date().toISOString(),
  }, { onConflict: "booking_id" });
  if (error) {
    return {
      status: "error",
      message: error.message.includes("revealed")
        ? "This rating is already visible and can no longer be changed."
        : "Could not submit your rating.",
    };
  }

  revalidatePath("/account/rides");
  revalidatePath(`/account/rides/${bookingId}`);
  revalidatePath("/account/driver");
  return { status: "success", message: "Thank you for your rating!" };
}

export async function submitRiderRating(
  bookingId: string,
  _prevState: RatingState,
  formData: FormData,
): Promise<RatingState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to submit a rating." };

  const { data: booking, error: bookingError } = await supabase
    .from("ride_requests")
    .select("id, rider_id, ride_id, status, rides!ride_id(driver_id, status)")
    .eq("id", bookingId)
    .maybeSingle();
  if (bookingError) return { status: "error", message: "Could not load this booking." };
  if (!booking) return { status: "error", message: "Booking not found." };
  const ride = Array.isArray(booking.rides) ? booking.rides[0] : booking.rides as { driver_id: string; status: string };
  if (!ride || ride.driver_id !== userId || ride.status !== "completed" || booking.status !== "completed") {
    return { status: "error", message: "Only the driver of a completed ride can rate this passenger." };
  }

  const rating = Number(formData.get("rating"));
  const review = (formData.get("review") as string)?.trim() || null;
  const tags = readRatingTags(formData, ["on_time", "no_show", "rude"]);
  const errors: RatingState["errors"] = {};
  if (!rating || rating < 1 || rating > 5) errors.rating = "Select a rating between 1 and 5.";
  if (review && review.length > 500) errors.review = "Review must be 500 characters or less.";
  if (!tags) return { status: "error", message: "Choose only the listed quick tags." };
  if (Object.keys(errors).length > 0) return { status: "error", errors };

  const { error } = await supabase.from("rider_ratings").upsert({
    driver_id: userId,
    rider_id: booking.rider_id,
    ride_id: booking.ride_id,
    booking_id: bookingId,
    rating,
    tags,
    review,
    updated_at: new Date().toISOString(),
  }, { onConflict: "booking_id" });
  if (error) {
    return {
      status: "error",
      message: error.message.includes("revealed")
        ? "This rating is already visible and can no longer be changed."
        : "Could not submit your passenger rating.",
    };
  }

  revalidatePath("/account/driver");
  revalidatePath(`/account/driver/rides/${booking.ride_id}`);
  revalidatePath(`/account/rides/${bookingId}`);
  return { status: "success", message: "Passenger rating submitted." };
}

function readRatingTags(
  formData: FormData,
  allowed: readonly string[],
): string[] | null {
  const values = formData.getAll("tags");
  if (values.some((value) => typeof value !== "string" || !allowed.includes(value))) return null;
  const tags = values.filter((value): value is string => typeof value === "string");
  return [...new Set(tags)];
}

export async function respondToReview(
  ratingId: string,
  prevState: RatingState,
  formData: FormData
): Promise<RatingState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  
  if (!userId) return { status: "error", message: "Sign in to respond." };

  // Verify the rating belongs to this driver
  const { data: rating } = await supabase
    .from("driver_ratings")
    .select("id, driver_id")
    .eq("id", ratingId)
    .maybeSingle();

  if (!rating || rating.driver_id !== userId) {
    return { status: "error", message: "Rating not found." };
  }

  const response = (formData.get("response") as string)?.trim();

  if (!response || response.length < 3) {
    return { status: "error", errors: { review: "Response must be at least 3 characters." } };
  }
  if (response.length > 300) {
    return { status: "error", errors: { review: "Response must be 300 characters or less." } };
  }

  // Check if response exists
  const { data: existing } = await supabase
    .from("rating_responses")
    .select("id")
    .eq("rating_id", ratingId)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("rating_responses")
      .update({ response, created_at: new Date().toISOString() })
      .eq("id", existing.id);
    
    if (error) return { status: "error", message: "Could not update response." };
  } else {
    const { error } = await supabase.from("rating_responses").insert({
      rating_id: ratingId,
      driver_id: userId,
      response,
    });
    
    if (error) return { status: "error", message: "Could not submit response." };
  }

  revalidatePath("/account/driver");
  return { status: "success", message: "Response saved." };
}
