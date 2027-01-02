"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getProfileRole } from "@/lib/auth/access";
import {
  geocodeAddress,
  getDrivingDistanceMeters,
  getDrivingRouteMetrics,
  GoogleMapsError,
  resolveAddress,
  resolvePlace,
  suggestPlaces,
  type Coordinates,
} from "@/lib/maps/google";
import { createClient } from "@/lib/supabase/server";
import {
  calculateCommuterPackagePrices,
  calculateRidePricing,
} from "@/lib/pricing";
import {
  addCalendarDays,
  isoWeekday,
  southAfricanClockMinutes,
  southAfricanDate,
  southAfricanDayEnd,
  southAfricanMidnight,
  southAfricanPublicHolidaysBetween,
} from "@/lib/rides/recurrence";

export type RidePricingQuote = ReturnType<typeof calculateRidePricing> & {
  drivingDurationSeconds: number;
  packages: ReturnType<typeof calculateCommuterPackagePrices>;
};

export type RidePricingQuoteState = {
  status: "error" | "success";
  message?: string;
  quote?: RidePricingQuote;
};

export type RideState = { status?: "error" | "success"; message?: string; errors?: Partial<Record<"vehicleId" | "originAddress" | "destinationAddress" | "departureTime" | "availableSeats" | "pickupAddress" | "dropoffAddress" | "notes", string>> };
export type RecurringRideOptions = {
  rideId: string;
  selectedWeekdays: number[];
  periodWeeks: number;
  direction: "one_way" | "return";
  seats: number;
};
export type RecurringRideTrip = {
  rideId: string;
  date: string;
  departureTime: string;
  direction: "outbound" | "return";
  originAddress: string;
  destinationAddress: string;
  pricePerSeatCents: number;
};
export type RecurringRideState = {
  status: "error" | "success";
  message?: string;
  trips?: RecurringRideTrip[];
  skippedHolidayCount?: number;
};
export type RideSuggestionsState =
  | {
      status: "success";
      locations: string[];
      routes: { origin_address: string; destination_address: string }[];
    }
  | { status: "error"; message: string };

export type RidePlaceSuggestionsState =
  | { status: "success"; places: Awaited<ReturnType<typeof suggestPlaces>> }
  | { status: "error"; message: string };

type RecurringPlanResult =
  | { status: "error"; message: string }
  | {
      status: "success";
      riderId: string;
      seedRide: {
        driverId: string;
        originAddress: string;
        destinationAddress: string;
        departureTime: string;
      };
      trips: RecurringRideTrip[];
      skippedHolidayCount: number;
    };

function normaliseRouteAddress(address: string) {
  return address.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-ZA");
}

function formatSouthAfricanTime(value: string) {
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: "Africa/Johannesburg",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}

async function buildRecurringRidePlan(
  options: RecurringRideOptions,
): Promise<RecurringPlanResult> {
  if (
    !options.rideId ||
    !Number.isInteger(options.periodWeeks) ||
    ![1, 2].includes(options.periodWeeks) ||
    !Number.isInteger(options.seats) ||
    options.seats < 1 ||
    options.seats > 4 ||
    !["one_way", "return"].includes(options.direction) ||
    !Array.isArray(options.selectedWeekdays) ||
    options.selectedWeekdays.length < 1 ||
    options.selectedWeekdays.length > 7 ||
    options.selectedWeekdays.some((day) => !Number.isInteger(day) || day < 1 || day > 7) ||
    new Set(options.selectedWeekdays).size !== options.selectedWeekdays.length
  ) {
    return { status: "error", message: "Check the recurring booking options and try again." };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const riderId = claims?.claims.sub;
  if (!riderId) return { status: "error", message: "Sign in to request recurring rides." };
  const { role, error: roleError } = await getProfileRole(supabase, riderId);
  if (roleError) return { status: "error", message: "Could not verify your account type." };
  if (role !== "rider") {
    return { status: "error", message: "Only rider accounts can request recurring rides." };
  }

  const { data: seedRide, error: seedError } = await supabase
    .from("rides")
    .select("id, driver_id, origin_address, destination_address, departure_time, status")
    .eq("id", options.rideId)
    .maybeSingle();
  if (seedError) {
    console.error(`[rides.recurringPlan] Could not load the selected ride: ${seedError.code}`);
    return { status: "error", message: "Could not load this ride. Refresh and try again." };
  }
  if (!seedRide || seedRide.status !== "scheduled" || new Date(seedRide.departure_time) <= new Date()) {
    return { status: "error", message: "This ride is no longer available for recurring requests." };
  }
  if (seedRide.driver_id === riderId) {
    return { status: "error", message: "You cannot request a recurring series from your own ride." };
  }

  const startDate = southAfricanDate(seedRide.departure_time);
  const endDate = addCalendarDays(startDate, options.periodWeeks * 7 - 1);
  const holidayDates = southAfricanPublicHolidaysBetween(startDate, endDate);
  const dates: string[] = [];
  let skippedHolidayCount = 0;
  for (let offset = 0; offset < options.periodWeeks * 7; offset += 1) {
    const date = addCalendarDays(startDate, offset);
    if (!options.selectedWeekdays.includes(isoWeekday(date))) continue;
    if (holidayDates.has(date)) {
      skippedHolidayCount += 1;
      continue;
    }
    dates.push(date);
  }
  if (dates.length === 0) {
    return {
      status: "error",
      message: "Your selected weekdays fall only on South African public holidays in this period.",
    };
  }

  const { data: rides, error: ridesError } = await supabase
    .from("rides")
    .select("id, origin_address, destination_address, departure_time, available_seats, price_per_seat_cents")
    .eq("driver_id", seedRide.driver_id)
    .eq("status", "scheduled")
    .gte("departure_time", southAfricanMidnight(startDate))
    .lt("departure_time", southAfricanDayEnd(endDate))
    .order("departure_time", { ascending: true })
    .limit(200);
  if (ridesError) {
    console.error(`[rides.recurringPlan] Could not load matching rides: ${ridesError.code}`);
    return { status: "error", message: "Could not check the driver's schedule. Try again." };
  }

  const seedOrigin = normaliseRouteAddress(seedRide.origin_address);
  const seedDestination = normaliseRouteAddress(seedRide.destination_address);
  const seedMinutes = southAfricanClockMinutes(seedRide.departure_time);
  const availableRides = (rides ?? []).filter(
    (ride) => ride.available_seats >= options.seats && new Date(ride.departure_time) > new Date(),
  );
  const trips: RecurringRideTrip[] = [];
  const missingDates: string[] = [];

  for (const date of dates) {
    const sameDayRides = availableRides.filter(
      (ride) => southAfricanDate(ride.departure_time) === date,
    );
    const outboundCandidates = sameDayRides
      .filter(
        (ride) =>
          normaliseRouteAddress(ride.origin_address) === seedOrigin &&
          normaliseRouteAddress(ride.destination_address) === seedDestination &&
          Math.abs(southAfricanClockMinutes(ride.departure_time) - seedMinutes) <= 60,
      )
      .sort(
        (first, second) =>
          Math.abs(southAfricanClockMinutes(first.departure_time) - seedMinutes) -
            Math.abs(southAfricanClockMinutes(second.departure_time) - seedMinutes) ||
          first.departure_time.localeCompare(second.departure_time),
      );
    const outbound = outboundCandidates[0];
    if (!outbound) {
      missingDates.push(date);
      continue;
    }

    trips.push({
      rideId: outbound.id,
      date,
      departureTime: formatSouthAfricanTime(outbound.departure_time),
      direction: "outbound",
      originAddress: outbound.origin_address,
      destinationAddress: outbound.destination_address,
      pricePerSeatCents: outbound.price_per_seat_cents,
    });

    if (options.direction === "return") {
      const returnRide = sameDayRides.find(
        (ride) =>
          normaliseRouteAddress(ride.origin_address) === seedDestination &&
          normaliseRouteAddress(ride.destination_address) === seedOrigin &&
          new Date(ride.departure_time) > new Date(outbound.departure_time),
      );
      if (!returnRide) {
        missingDates.push(date);
        trips.pop();
        continue;
      }
      trips.push({
        rideId: returnRide.id,
        date,
        departureTime: formatSouthAfricanTime(returnRide.departure_time),
        direction: "return",
        originAddress: returnRide.origin_address,
        destinationAddress: returnRide.destination_address,
        pricePerSeatCents: returnRide.price_per_seat_cents,
      });
    }
  }

  if (missingDates.length > 0) {
    return {
      status: "error",
      message: `No matching ${options.direction === "return" ? "outbound and return" : "outbound"} ride is available for ${Array.from(new Set(missingDates)).join(", ")}. Choose fewer weekdays or a shorter period; a series is created only when every selected date has a match.`,
    };
  }

  const rideIds = trips.map((trip) => trip.rideId);
  const { data: existingRequests, error: existingError } = await supabase
    .from("ride_requests")
    .select("ride_id")
    .eq("rider_id", riderId)
    .in("ride_id", rideIds);
  if (existingError) {
    console.error(`[rides.recurringPlan] Could not check existing requests: ${existingError.code}`);
    return { status: "error", message: "Could not verify existing bookings. Try again." };
  }
  if (existingRequests && existingRequests.length > 0) {
    return {
      status: "error",
      message: "You already have a booking request for one or more matching trips. Cancel or resolve it before requesting this series.",
    };
  }

  return {
    status: "success",
    riderId,
    seedRide: {
      driverId: seedRide.driver_id,
      originAddress: seedRide.origin_address,
      destinationAddress: seedRide.destination_address,
      departureTime: seedRide.departure_time,
    },
    trips,
    skippedHolidayCount,
  };
}

export async function previewRecurringRide(
  options: RecurringRideOptions,
): Promise<RecurringRideState> {
  const result = await buildRecurringRidePlan(options);
  if (result.status === "error") return result;
  return {
    status: "success",
    trips: result.trips,
    skippedHolidayCount: result.skippedHolidayCount,
  };
}

export async function requestRecurringRide(
  options: RecurringRideOptions & {
    pickupAddress: string;
    dropoffAddress: string;
    notes: string;
  },
): Promise<RecurringRideState> {
  const pickupAddress = options.pickupAddress.trim();
  const dropoffAddress = options.dropoffAddress.trim();
  const notes = options.notes.trim();
  if (!pickupAddress || pickupAddress.length > 250 || !dropoffAddress || dropoffAddress.length > 250) {
    return { status: "error", message: "Enter pickup and drop-off addresses of 250 characters or fewer." };
  }
  if (notes.length > 500) return { status: "error", message: "Use 500 characters or fewer for notes." };

  const plan = await buildRecurringRidePlan(options);
  if (plan.status === "error") return plan;

  let pickupCoordinates: Coordinates;
  let dropoffCoordinates: Coordinates;
  try {
    [pickupCoordinates, dropoffCoordinates] = await Promise.all([
      geocodeAddress(pickupAddress),
      geocodeAddress(dropoffAddress),
    ]);
  } catch (error) {
    if (error instanceof GoogleMapsError) return { status: "error", message: error.message };
    throw error;
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_recurring_booking", {
    target_seed_ride_id: options.rideId,
    target_ride_ids: plan.trips.map((trip) => trip.rideId),
    requested_period_weeks: options.periodWeeks,
    requested_weekdays: options.selectedWeekdays,
    requested_trip_direction: options.direction,
    requested_seats: options.seats,
    requested_pickup_address: pickupAddress,
    requested_dropoff_address: dropoffAddress,
    requested_pickup_lat: pickupCoordinates.latitude,
    requested_pickup_lng: pickupCoordinates.longitude,
    requested_dropoff_lat: dropoffCoordinates.latitude,
    requested_dropoff_lng: dropoffCoordinates.longitude,
    requested_notes: notes || null,
  });
  if (error) {
    console.error(`[rides.requestRecurringRide] Supabase request failed code=${error.code}`);
    if (error.message.includes("This vehicle does not have current approved compliance documents.")) {
      return { status: "error", message: "The driver's vehicle needs current administrator-approved safety documents before it can accept requests." };
    }
    return { status: "error", message: "Could not send this recurring request. Refresh and try again." };
  }

  if (data === "already_requested") {
    return { status: "error", message: "You already have a request for one of these trips." };
  }
  if (data === "not_available") {
    return { status: "error", message: "One of the selected trips is no longer available. Review the dates and try again." };
  }
  if (data === "invalid_details") {
    return { status: "error", message: "The recurring request details are invalid. Review them and try again." };
  }
  if (data !== "sent") {
    return { status: "error", message: "Could not confirm the recurring request. Refresh and try again." };
  }

  revalidatePath("/account/rides");
  revalidatePath("/account/driver");
  return {
    status: "success",
    trips: plan.trips,
    skippedHolidayCount: plan.skippedHolidayCount,
    message: `Recurring request sent for ${plan.trips.length} trip${plan.trips.length === 1 ? "" : "s"}. No payment is collected; Paystack checkout is not enabled yet.`,
  };
}

export async function getAvailableRideSuggestions(asOf: string): Promise<RideSuggestionsState> {
  if (!Number.isFinite(Date.parse(asOf))) {
    return { status: "error", message: "Popular routes are unavailable right now. You can still enter addresses manually." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("rides")
    .select("origin_address, destination_address")
    .eq("status", "scheduled")
    .gt("available_seats", 0)
    .gte("departure_time", asOf)
    .order("departure_time", { ascending: true })
    .limit(100);

  if (error) {
    console.error(
      `[rides.getAvailableRideSuggestions] Supabase request failed code=${error.code ?? "unknown"} message=${error.message}`,
    );
    return {
      status: "error",
      message: "Popular routes are unavailable right now. You can still enter addresses manually.",
    };
  }

  const rides = data ?? [];
  const locations = Array.from(
    new Set(
      rides.flatMap((ride) => [ride.origin_address, ride.destination_address]),
    ),
  ).sort((first, second) => first.localeCompare(second));
  const routeCounts = new Map<string, {
    origin_address: string;
    destination_address: string;
    count: number;
  }>();
  for (const ride of rides) {
    const key = `${ride.origin_address}\u0000${ride.destination_address}`;
    const route = routeCounts.get(key);
    if (route) route.count += 1;
    else {
      routeCounts.set(key, {
        origin_address: ride.origin_address,
        destination_address: ride.destination_address,
        count: 1,
      });
    }
  }
  const routes = Array.from(routeCounts.values())
    .sort((first, second) => second.count - first.count)
    .slice(0, 3)
    .map(({ origin_address, destination_address }) => ({
      origin_address,
      destination_address,
    }));

  return { status: "success", locations, routes };
}

export async function getRidePricingQuote(
  originAddress: string,
  destinationAddress: string,
): Promise<RidePricingQuoteState> {
  const cleanOrigin = originAddress.trim();
  const cleanDestination = destinationAddress.trim();
  if (!cleanOrigin || !cleanDestination || cleanOrigin.length > 250 || cleanDestination.length > 250) {
    return { status: "error", message: "Enter valid pickup and destination addresses first." };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to calculate a driver fare." };

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, driver_status")
    .eq("id", userId)
    .maybeSingle();
  if (error) return { status: "error", message: "Could not verify your driver account." };
  if (profile?.role !== "driver" || profile.driver_status !== "approved") {
    return { status: "error", message: "Only approved drivers can calculate ride fares." };
  }

  try {
    const [origin, destination] = await Promise.all([
      resolveAddress(cleanOrigin),
      resolveAddress(cleanDestination),
    ]);
    const route = await getDrivingRouteMetrics(origin, destination);
    const pricing = calculateRidePricing(
      route.distanceMeters,
    );
    return {
      status: "success",
      quote: {
        ...pricing,
        drivingDurationSeconds: route.durationSeconds,
        packages: calculateCommuterPackagePrices(pricing.farePerSeatCents),
      },
    };
  } catch (error) {
    if (error instanceof GoogleMapsError) return { status: "error", message: error.message };
    throw error;
  }
}

export async function suggestRidePlaces(input: string): Promise<RidePlaceSuggestionsState> {
  const query = input.trim();
  if (query.length < 3 || query.length > 120) return { status: "success", places: [] };

  try {
    const places = await suggestPlaces(query);
    return { status: "success", places };
  } catch (error) {
    if (error instanceof GoogleMapsError) {
      return { status: "error", message: error.message };
    }
    throw error;
  }
}

export async function resolveRidePlace(
  placeId: string,
): Promise<
  | { status: "success"; address: string; latitude: number; longitude: number }
  | { status: "error"; message: string }
> {
  const id = placeId.trim();
  if (!id || id.length > 500) {
    return { status: "error", message: "Choose a valid suggested place." };
  }

  try {
    const place = await resolvePlace(id);
    return {
      status: "success",
      address: place.formattedAddress,
      latitude: place.latitude,
      longitude: place.longitude,
    };
  } catch (error) {
    if (error instanceof GoogleMapsError) {
      return { status: "error", message: error.message };
    }
    throw error;
  }
}

export async function resolveRideAddress(
  input: string,
): Promise<
  | { status: "success"; address: string; latitude: number; longitude: number }
  | { status: "error"; message: string }
> {
  const address = input.trim();
  if (address.length < 5 || address.length > 250) {
    return { status: "error", message: "Enter a full street address between 5 and 250 characters." };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) {
    return { status: "error", message: "Sign in to confirm an exact street address." };
  }

  try {
    const resolved = await resolveAddress(address);
    return {
      status: "success",
      address: resolved.formattedAddress,
      latitude: resolved.latitude,
      longitude: resolved.longitude,
    };
  } catch (error) {
    if (error instanceof GoogleMapsError) return { status: "error", message: error.message };
    throw error;
  }
}

export async function getDriverRides() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return [];
  const { role, error } = await getProfileRole(supabase, userId);
  if (error) throw new Error("Could not verify your account type.");
  if (role !== "driver") return [];
  const { data, error: ridesError } = await supabase.from("rides").select(`id, origin_address, destination_address, departure_time, available_seats, price_per_seat, price_per_seat_cents, driver_payout_per_seat_cents, company_margin_per_seat_cents, route_distance_meters, status, notes, created_at, vehicles(id, make, model, year, colour, registration_number)`).eq("driver_id", userId).order("departure_time", { ascending: true });
  if (ridesError) throw new Error("Could not load driver rides.");
  return data ?? [];
}

export async function getAvailableRides(params?: {
  origin?: string;
  destination?: string;
  date?: string;
  time?: string;
  seats?: number;
}, asOf?: string) {
  if (!asOf || !Number.isFinite(Date.parse(asOf))) {
    throw new Error("A valid search time is required.");
  }
  const supabase = await createClient();
  let query = supabase.from("rides").select(`id, origin_address, destination_address, departure_time, available_seats, price_per_seat, price_per_seat_cents, route_distance_meters, notes, profiles!driver_id(id, full_name), vehicles!inner(id, make, model, year, colour, registration_number, is_active)`).eq("status", "scheduled").gt("available_seats", 0).gte("departure_time", asOf).eq("vehicles.is_active", true).order("departure_time", { ascending: true });
  if (params?.origin) query = query.ilike("origin_address", `%${params.origin}%`);
  if (params?.destination) query = query.ilike("destination_address", `%${params.destination}%`);
  if (params?.seats) query = query.gte("available_seats", params.seats);
  if (params?.date) {
    const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(params.date);
    if (!dateParts) return [];
    const [, yearText, monthText, dayText] = dateParts;
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const checkDate = new Date(Date.UTC(year, month - 1, day));
    if (
      checkDate.getUTCFullYear() !== year ||
      checkDate.getUTCMonth() !== month - 1 ||
      checkDate.getUTCDate() !== day
    ) {
      return [];
    }
    const start = new Date(Date.UTC(year, month - 1, day, -2));
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    query = query.gte("departure_time", start.toISOString()).lt("departure_time", end.toISOString());
  }
  const { data, error } = await query.limit(50);
  if (error) {
    console.error(
      `[rides.getAvailableRides] Supabase request failed code=${error.code ?? "unknown"} message=${error.message}`,
    );
    throw new Error("Could not load available rides.");
  }

  const rides = data ?? [];
  const driverIds = [...new Set(rides.map((ride) => {
    const profile = Array.isArray(ride.profiles) ? ride.profiles[0] : ride.profiles;
    return profile?.id;
  }).filter((id): id is string => typeof id === "string"))];
  const ratingResults = await Promise.all(driverIds.map(async (driverId) => {
    const { data: summary, error: summaryError } = await supabase.rpc("get_driver_rating", { driver_uuid: driverId });
    if (summaryError) throw new Error("Could not load driver rating summaries.");
    const result = summary?.[0];
    return [driverId, {
      average: Number(result?.average_rating) || 3.5,
      count: Number(result?.total_reviews) || 0,
    }] as const;
  }));
  const ratingByDriver = new Map(ratingResults);
  const ratedRides = rides.map((ride) => {
    const profile = Array.isArray(ride.profiles) ? ride.profiles[0] : ride.profiles;
    return {
      ...ride,
      driverRatingSummary: profile ? ratingByDriver.get(profile.id) ?? { average: 3.5, count: 0 } : { average: 3.5, count: 0 },
    };
  });
  if (!params?.time) return ratedRides;

  const formatTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Johannesburg",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const [targetHour, targetMinute] = params.time.split(":").map(Number);
  if (
    !Number.isInteger(targetHour) ||
    !Number.isInteger(targetMinute) ||
    targetHour < 0 ||
    targetHour > 23 ||
    targetMinute < 0 ||
    targetMinute > 59
  ) {
    return [];
  }
  const targetMinutes = targetHour * 60 + targetMinute;
  return ratedRides.filter((ride) => {
    const timeParts = formatTime.formatToParts(new Date(ride.departure_time));
    const hours = Number(timeParts.find((part) => part.type === "hour")?.value);
    const minutes = Number(timeParts.find((part) => part.type === "minute")?.value);
    const rideMinutes = hours * 60 + minutes;
    const difference = Math.abs(rideMinutes - targetMinutes);
    return params.date ? difference <= 30 : Math.min(difference, 24 * 60 - difference) <= 30;
  });
}

export async function createRide(_prev: RideState, formData: FormData): Promise<RideState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to publish a ride." };
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, driver_status")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (profile?.role !== "driver") return { status: "error", message: "Only driver accounts can publish rides." };
  if (profile.driver_status !== "approved") return { status: "error", message: "Your driver profile must be approved before publishing rides." };

  const vehicleId = formData.get("vehicleId") as string;
  const originAddress = (formData.get("originAddress") as string)?.trim();
  const destinationAddress = (formData.get("destinationAddress") as string)?.trim();
  const departureTime = formData.get("departureTime") as string;
  const availableSeats = parseInt(formData.get("availableSeats") as string, 10);
  const notes = (formData.get("notes") as string)?.trim() || null;

  const errors: RideState["errors"] = {};
  if (!vehicleId) errors.vehicleId = "Choose a vehicle.";
  if (!originAddress) errors.originAddress = "Enter the pickup location.";
  if (!destinationAddress) errors.destinationAddress = "Enter the destination.";
  if (originAddress && originAddress.length > 250) errors.originAddress = "Use 250 characters or fewer.";
  if (destinationAddress && destinationAddress.length > 250) errors.destinationAddress = "Use 250 characters or fewer.";
  if (!departureTime) errors.departureTime = "Pick a departure time.";
  if (!availableSeats || availableSeats < 1) errors.availableSeats = "Enter available seats.";
  if (Object.keys(errors).length > 0) return { status: "error", errors };
  if (new Date(departureTime) < new Date()) return { status: "error", message: "Departure time must be in the future." };

  let originCoordinates: Coordinates;
  let destinationCoordinates: Coordinates;
  let distanceMeters: number;
  try {
    [originCoordinates, destinationCoordinates] = await Promise.all([
      geocodeAddress(originAddress),
      geocodeAddress(destinationAddress),
    ]);
    distanceMeters = await getDrivingDistanceMeters(originCoordinates, destinationCoordinates);
  } catch (error) {
    if (error instanceof GoogleMapsError) return { status: "error", message: error.message };
    throw error;
  }
  const pricing = calculateRidePricing(distanceMeters);

  const { data: vehicle, error: vehicleError } = await supabase
    .from("vehicles")
    .select("id, vehicle_photo_path")
    .eq("id", vehicleId)
    .eq("driver_id", userId)
    .maybeSingle();
  if (vehicleError) {
    return {
      status: "error",
      message: "Vehicle photo storage is not set up yet. Apply migration 0014_vehicle_photos.sql in Supabase.",
    };
  }
  if (!vehicle) return { status: "error", message: "Choose one of your vehicles." };
  if (!vehicle.vehicle_photo_path) {
    return { status: "error", message: "Add a clear car photo to this vehicle before publishing a ride." };
  }

  const { error } = await supabase.from("rides").insert({
    driver_id: userId,
    vehicle_id: vehicleId,
    origin_address: originAddress,
    origin_lat: originCoordinates.latitude,
    origin_lng: originCoordinates.longitude,
    destination_address: destinationAddress,
    destination_lat: destinationCoordinates.latitude,
    destination_lng: destinationCoordinates.longitude,
    departure_time: departureTime,
    available_seats: availableSeats,
    price_per_seat: Math.round(pricing.farePerSeatCents / 100),
    price_per_seat_cents: pricing.farePerSeatCents,
    driver_payout_per_seat_cents: pricing.driverPayoutPerSeatCents,
    company_margin_per_seat_cents: pricing.companyMarginPerSeatCents,
    route_distance_meters: pricing.distanceMeters,
    notes,
  });
  if (error) {
    const complianceMessages = [
      "Choose one of your active vehicles.",
      "Upload an approved vehicle registration document before publishing rides.",
      "Upload an approved, current licence disc before publishing rides.",
      "Upload approved, current insurance documentation before publishing rides.",
      "Upload either an approved roadworthy certificate from the last 12 months or an approved checklist dated within 30 days.",
    ];
    const complianceMessage = complianceMessages.find((message) => error.message.includes(message));
    return {
      status: "error",
      message: complianceMessage ?? "Could not publish ride. Try again.",
    };
  }
  revalidatePath("/account/driver/rides");
  redirect("/account/driver/rides");
}

export async function startRide(rideId: string): Promise<RideState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in first." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "driver") return { status: "error", message: "Only driver accounts can start rides." };

  const { data, error } = await supabase
    .from("rides")
    .update({ status: "in_progress", updated_at: new Date().toISOString() })
    .eq("id", rideId)
    .eq("driver_id", userId)
    .eq("status", "scheduled")
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.message.includes("Verify all accepted riders")) {
      return {
        status: "error",
        message: "Ask each accepted rider for their six-digit pickup PIN and verify it before starting the trip.",
      };
    }
    return { status: "error", message: "Could not start this ride. Try again." };
  }
  if (!data) return { status: "error", message: "This ride is no longer scheduled." };
  revalidateRidePages(rideId);
  return { status: "success", message: "Ride started. Location sharing is available if you opt in." };
}

export async function completeRide(rideId: string): Promise<RideState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in first." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "driver") return { status: "error", message: "Only driver accounts can manage rides." };

  const { data: completed, error } = await supabase.rpc("complete_driver_ride", {
    target_ride_id: rideId,
  });
  if (error) return { status: "error", message: "Could not mark ride as completed." };
  if (!completed) return { status: "error", message: "Start the ride before completing it." };
  revalidateRidePages(rideId);
  return { status: "success", message: "Ride marked as completed." };
}

export async function getDriverEarnings() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { total: 0, pending: 0, paid: 0, rides: [] };
  const { role, error } = await getProfileRole(supabase, userId);
  if (error) throw new Error("Could not verify your account type.");
  if (role !== "driver") return { total: 0, pending: 0, paid: 0, rides: [] };

  const { data: rides } = await supabase.from("rides").select(`id, origin_address, destination_address, departure_time, price_per_seat_cents, driver_payout_per_seat_cents, status, ride_requests!ride_id(seats_requested, status)`).eq("driver_id", userId).in("status", ["completed", "scheduled"]).order("departure_time", { ascending: false });
  const completedRides = (rides || []).filter((r) => r.status === "completed");
  let total = 0;
  completedRides.forEach((ride) => {
    const requests = ride.ride_requests as Array<{ seats_requested: number; status: string }> | null;
    const acceptedRequests = requests?.filter((r) => r.status === "completed") || [];
    acceptedRequests.forEach((r) => { total += ride.driver_payout_per_seat_cents * r.seats_requested; });
  });
  return { total, pending: 0, paid: total, rides: rides || [] };
}

export async function requestToJoinRide(
  rideId: string,
  seats: number,
  pickupAddress: string,
  dropoffAddress: string,
  notes?: string,
): Promise<RideState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to request a ride." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "rider" && role !== "driver") {
    return { status: "error", message: "Only rider or driver accounts can request rides." };
  }
  if (!Number.isInteger(seats) || seats < 1 || seats > 4) {
    return { status: "error", message: "Request between one and four seats." };
  }
  const cleanPickup = pickupAddress.trim();
  const cleanDropoff = dropoffAddress.trim();
  const cleanNotes = notes?.trim() || "";
  if (!cleanPickup || cleanPickup.length > 250) {
    return { status: "error", errors: { pickupAddress: "Enter a pickup address of 250 characters or fewer." } };
  }
  if (!cleanDropoff || cleanDropoff.length > 250) {
    return { status: "error", errors: { dropoffAddress: "Enter a drop-off address of 250 characters or fewer." } };
  }
  if (cleanNotes.length > 500) {
    return { status: "error", errors: { notes: "Use 500 characters or fewer." } };
  }

  let pickup: Awaited<ReturnType<typeof resolveAddress>>;
  let dropoff: Awaited<ReturnType<typeof resolveAddress>>;
  try {
    [pickup, dropoff] = await Promise.all([
      resolveAddress(cleanPickup),
      resolveAddress(cleanDropoff),
    ]);
  } catch (error) {
    if (error instanceof GoogleMapsError) return { status: "error", message: error.message };
    throw error;
  }

  const { data, error } = await supabase.rpc("request_to_join_ride", {
    target_ride_id: rideId,
    requested_seats: seats,
    requested_pickup_address: pickup.formattedAddress,
    requested_dropoff_address: dropoff.formattedAddress,
    requested_pickup_lat: pickup.latitude,
    requested_pickup_lng: pickup.longitude,
    requested_dropoff_lat: dropoff.latitude,
    requested_dropoff_lng: dropoff.longitude,
    requested_notes: cleanNotes || null,
  });
  if (error) {
    if (error.code === "23505") return { status: "error", message: "You already requested this ride." };
    if (error.code === "42501" && error.message.includes("This driver is not currently accepting ride requests.")) {
      return { status: "error", message: "This driver's account is not currently accepting new ride requests." };
    }
    if (error.message.includes("This vehicle does not have current approved compliance documents.")) {
      return { status: "error", message: "The driver's vehicle needs current administrator-approved safety documents before it can accept requests." };
    }
    return { status: "error", message: "Could not send request. Try again." };
  }
  if (data === "not_found") return { status: "error", message: "Ride not found." };
  if (data === "not_available") return { status: "error", message: "This ride is no longer available." };
  if (data === "own_ride") return { status: "error", message: "You cannot request a seat on your own ride." };
  if (data === "not_enough_seats") return { status: "error", message: "There are not enough seats available." };
  if (data === "invalid_seats") return { status: "error", message: "Request between one and four seats." };
  if (data === "invalid_details") return { status: "error", message: "Check your pickup location and notes." };
  if (data !== "sent") return { status: "error", message: "Could not confirm your ride request. Refresh and try again." };
  revalidatePath("/account/rides");
  return { status: "success", message: "Request sent. Wait for the driver to respond." };
}

function revalidateRidePages(rideId: string) {
  revalidatePath("/account/driver/rides");
  revalidatePath(`/account/driver/rides/${rideId}`);
  revalidatePath("/account/rides/[id]", "page");
}
