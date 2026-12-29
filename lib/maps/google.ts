import "server-only";

export type Coordinates = {
  latitude: number;
  longitude: number;
};

export type RideStop = {
  requestId: string;
  riderName: string;
  type: "pickup" | "dropoff";
  address: string;
  latitude: number;
  longitude: number;
};

export class GoogleMapsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleMapsError";
  }
}

function getApiKey() {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) {
    throw new GoogleMapsError(
      "Google Maps is not configured. Set GOOGLE_MAPS_API_KEY to locate addresses and calculate driving distances.",
    );
  }
  return key;
}

export function isGoogleMapsDemoMode() {
  return process.env.GOOGLE_MAPS_DEMO_MODE === "true";
}

function isCoordinates(value: unknown): value is Coordinates {
  if (!value || typeof value !== "object") return false;
  const coordinates = value as Record<string, unknown>;
  return (
    typeof coordinates.latitude === "number" &&
    Number.isFinite(coordinates.latitude) &&
    coordinates.latitude >= -90 &&
    coordinates.latitude <= 90 &&
    typeof coordinates.longitude === "number" &&
    Number.isFinite(coordinates.longitude) &&
    coordinates.longitude >= -180 &&
    coordinates.longitude <= 180
  );
}

async function fetchJson(url: URL, init?: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    if (error instanceof TypeError || error instanceof DOMException) {
      throw new GoogleMapsError("Google Maps could not be reached. Try again.");
    }
    throw error;
  }

  if (!response.ok) {
    throw new GoogleMapsError(`Google Maps returned HTTP ${response.status}. Try again.`);
  }

  try {
    return await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new GoogleMapsError("Google Maps returned an unreadable response.");
    }
    throw error;
  }
}

export type ResolvedAddress = Coordinates & {
  formattedAddress: string;
};

export type PlaceSuggestion = {
  placeId: string;
  mainText: string;
  secondaryText: string;
  text: string;
};

function isInSouthAfrica(components: unknown) {
  return Array.isArray(components) && components.some((component) =>
    component &&
    typeof component === "object" &&
    Array.isArray((component as { types?: unknown }).types) &&
    (component as { types: unknown[] }).types.includes("country") &&
    (component as { shortText?: unknown }).shortText === "ZA",
  );
}

export async function suggestPlaces(input: string): Promise<PlaceSuggestion[]> {
  const result = await fetchJson(new URL("https://places.googleapis.com/v1/places:autocomplete"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": getApiKey(),
      "X-Goog-FieldMask":
        "suggestions.placePrediction.placeId,suggestions.placePrediction.text.text,suggestions.placePrediction.structuredFormat.mainText.text,suggestions.placePrediction.structuredFormat.secondaryText.text",
    },
    body: JSON.stringify({
      input,
      includedRegionCodes: ["za"],
    }),
  });
  if (!result || typeof result !== "object") {
    throw new GoogleMapsError("Google Maps returned unreadable place suggestions.");
  }

  const suggestions = (result as {
    suggestions?: {
      placePrediction?: {
        placeId?: unknown;
        text?: { text?: unknown };
        structuredFormat?: {
          mainText?: { text?: unknown };
          secondaryText?: { text?: unknown };
        };
      };
    }[];
  }).suggestions;
  if (!Array.isArray(suggestions)) return [];

  return suggestions.flatMap(({ placePrediction }) => {
    const placeId = placePrediction?.placeId;
    const text = placePrediction?.text?.text;
    const mainText = placePrediction?.structuredFormat?.mainText?.text;
    const secondaryText = placePrediction?.structuredFormat?.secondaryText?.text;
    if (
      typeof placeId !== "string" ||
      typeof text !== "string" ||
      typeof mainText !== "string"
    ) {
      return [];
    }
    return [{
      placeId,
      mainText,
      secondaryText: typeof secondaryText === "string" ? secondaryText : "",
      text,
    }];
  });
}

export async function resolvePlace(placeId: string): Promise<ResolvedAddress> {
  const url = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`);
  const result = await fetchJson(url, {
    headers: {
      "X-Goog-Api-Key": getApiKey(),
      "X-Goog-FieldMask": "formattedAddress,location,addressComponents",
    },
  });
  if (!result || typeof result !== "object") {
    throw new GoogleMapsError("Google Maps returned an unreadable place.");
  }

  const place = result as {
    formattedAddress?: unknown;
    location?: { latitude?: unknown; longitude?: unknown };
    addressComponents?: unknown;
  };
  const formattedAddress = place.formattedAddress;
  const latitude = place.location?.latitude;
  const longitude = place.location?.longitude;
  if (
    typeof formattedAddress !== "string" ||
    !formattedAddress.trim() ||
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    !isCoordinates({ latitude, longitude })
  ) {
    throw new GoogleMapsError("Google Maps could not confirm a complete address for that place.");
  }
  if (!isInSouthAfrica(place.addressComponents)) {
    throw new GoogleMapsError("Choose a pickup or destination in South Africa.");
  }
  return { formattedAddress, latitude, longitude };
}

export async function resolveAddress(address: string): Promise<ResolvedAddress> {
  const searchAddress = /\bsouth africa\b/i.test(address)
    ? address
    : `${address}, South Africa`;
  const url = new URL(
    `https://geocode.googleapis.com/v4/geocode/address/${encodeURIComponent(searchAddress)}`,
  );
  url.searchParams.set("regionCode", "ZA");

  const result = await fetchJson(url, {
    headers: {
      "X-Goog-Api-Key": getApiKey(),
      "X-Goog-FieldMask": "results.location,results.formattedAddress,results.addressComponents",
    },
  });
  if (!result || typeof result !== "object") {
    throw new GoogleMapsError("Google Maps returned an unreadable geocoding response.");
  }

  const response = result as {
    results?: {
      location?: unknown;
      formattedAddress?: unknown;
      addressComponents?: unknown;
    }[];
  };
  if (!Array.isArray(response.results) || response.results.length === 0) {
    throw new GoogleMapsError(
      "We couldn't find that South African address. Try a more specific street address or landmark.",
    );
  }

  const location = response.results[0]?.location;
  const formattedAddress = response.results[0]?.formattedAddress;
  if (
    !location ||
    typeof location !== "object" ||
    typeof (location as Record<string, unknown>).latitude !== "number" ||
    typeof (location as Record<string, unknown>).longitude !== "number" ||
    typeof formattedAddress !== "string" ||
    !formattedAddress.trim()
  ) {
    throw new GoogleMapsError("Google Maps could not confirm a complete street address for that location.");
  }
  if (!isInSouthAfrica(response.results[0]?.addressComponents)) {
    throw new GoogleMapsError("Choose a pickup or destination in South Africa.");
  }
  const geocoded = location as { latitude: number; longitude: number };
  const coordinates = {
    latitude: geocoded.latitude,
    longitude: geocoded.longitude,
  };
  if (!isCoordinates(coordinates)) {
    throw new GoogleMapsError("Google Maps did not return valid coordinates for that address.");
  }
  return { ...coordinates, formattedAddress };
}

export async function geocodeAddress(address: string): Promise<Coordinates> {
  const { latitude, longitude } = await resolveAddress(address);
  return { latitude, longitude };
}

export async function getDrivingDistanceMeters(
  origin: Coordinates,
  destination: Coordinates,
): Promise<number> {
  if (!isCoordinates(origin) || !isCoordinates(destination)) {
    throw new GoogleMapsError("The ride is missing valid route coordinates.");
  }

  const result = await fetchJson(
    new URL("https://routes.googleapis.com/directions/v2:computeRoutes"),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": getApiKey(),
        "X-Goog-FieldMask": "routes.distanceMeters",
      },
      body: JSON.stringify({
        origin: {
          location: {
            latLng: {
              latitude: origin.latitude,
              longitude: origin.longitude,
            },
          },
        },
        destination: {
          location: {
            latLng: {
              latitude: destination.latitude,
              longitude: destination.longitude,
            },
          },
        },
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_UNAWARE",
        units: "METRIC",
      }),
    },
  );

  if (!result || typeof result !== "object") {
    throw new GoogleMapsError("Google Maps returned an unreadable route response.");
  }

  const routes = (result as { routes?: { distanceMeters?: unknown }[] }).routes;
  const distanceMeters = routes?.[0]?.distanceMeters;
  if (typeof distanceMeters !== "number" || !Number.isSafeInteger(distanceMeters) || distanceMeters <= 0) {
    throw new GoogleMapsError("Google Maps could not calculate a drivable route distance.");
  }

  return distanceMeters;
}

export async function getDrivingDurationSeconds(
  origin: Coordinates,
  destination: Coordinates,
): Promise<number> {
  if (!isCoordinates(origin) || !isCoordinates(destination)) {
    throw new GoogleMapsError("The pickup or driver location is missing valid map coordinates.");
  }

  const result = await fetchJson(
    new URL("https://routes.googleapis.com/directions/v2:computeRoutes"),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": getApiKey(),
        "X-Goog-FieldMask": "routes.duration",
      },
      body: JSON.stringify({
        origin: {
          location: {
            latLng: {
              latitude: origin.latitude,
              longitude: origin.longitude,
            },
          },
        },
        destination: {
          location: {
            latLng: {
              latitude: destination.latitude,
              longitude: destination.longitude,
            },
          },
        },
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_AWARE",
        departureTime: new Date().toISOString(),
        units: "METRIC",
      }),
    },
  );

  if (!result || typeof result !== "object") {
    throw new GoogleMapsError("Google Maps returned an unreadable ETA response.");
  }

  const duration = (result as { routes?: { duration?: unknown }[] }).routes?.[0]?.duration;
  if (typeof duration !== "string" || !/^\d+(?:\.\d+)?s$/.test(duration)) {
    throw new GoogleMapsError("Google Maps could not calculate a driving ETA to the pickup.");
  }

  const seconds = Number.parseFloat(duration);
  if (!Number.isFinite(seconds) || seconds < 0) {
    throw new GoogleMapsError("Google Maps returned an invalid driving ETA.");
  }
  return seconds;
}

export async function getDrivingRouteMetrics(
  origin: Coordinates,
  destination: Coordinates,
): Promise<{ distanceMeters: number; durationSeconds: number }> {
  if (!isCoordinates(origin) || !isCoordinates(destination)) {
    throw new GoogleMapsError("The pickup or destination is missing valid map coordinates.");
  }

  const result = await fetchJson(
    new URL("https://routes.googleapis.com/directions/v2:computeRoutes"),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": getApiKey(),
        "X-Goog-FieldMask": "routes.distanceMeters,routes.duration",
      },
      body: JSON.stringify({
        origin: {
          location: {
            latLng: {
              latitude: origin.latitude,
              longitude: origin.longitude,
            },
          },
        },
        destination: {
          location: {
            latLng: {
              latitude: destination.latitude,
              longitude: destination.longitude,
            },
          },
        },
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_AWARE",
        departureTime: new Date().toISOString(),
        units: "METRIC",
      }),
    },
  );

  if (!result || typeof result !== "object") {
    throw new GoogleMapsError("Google Maps returned an unreadable route response.");
  }

  const route = (result as {
    routes?: { distanceMeters?: unknown; duration?: unknown }[];
  }).routes?.[0];
  const distanceMeters = route?.distanceMeters;
  const duration = route?.duration;
  if (
    typeof distanceMeters !== "number" ||
    !Number.isSafeInteger(distanceMeters) ||
    distanceMeters <= 0 ||
    typeof duration !== "string" ||
    !/^\d+(?:\.\d+)?s$/.test(duration)
  ) {
    throw new GoogleMapsError("Google Maps could not calculate a driving distance and ETA for that route.");
  }

  const durationSeconds = Number.parseFloat(duration);
  if (!Number.isFinite(durationSeconds) || durationSeconds < 0) {
    throw new GoogleMapsError("Google Maps returned an invalid driving ETA.");
  }
  return { distanceMeters, durationSeconds };
}

async function getDrivingDurationMatrix(points: Coordinates[]) {
  if (points.length < 2 || points.length * points.length > 625) {
    throw new GoogleMapsError("This itinerary has too many stops to optimize.");
  }
  if (!points.every(isCoordinates)) {
    throw new GoogleMapsError("One or more stops are missing valid map coordinates.");
  }

  const response = await fetchJson(
    new URL("https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix"),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": getApiKey(),
        "X-Goog-FieldMask":
          "originIndex,destinationIndex,duration,status,condition",
      },
      body: JSON.stringify({
        origins: points.map((point) => ({
          waypoint: {
            location: {
              latLng: {
                latitude: point.latitude,
                longitude: point.longitude,
              },
            },
          },
        })),
        destinations: points.map((point) => ({
          waypoint: {
            location: {
              latLng: {
                latitude: point.latitude,
                longitude: point.longitude,
              },
            },
          },
        })),
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_UNAWARE",
      }),
    },
  );

  if (!Array.isArray(response) || response.length !== points.length * points.length) {
    throw new GoogleMapsError("Google Maps returned an incomplete route matrix.");
  }

  const matrix = Array.from({ length: points.length }, () =>
    Array<number>(points.length).fill(Number.POSITIVE_INFINITY),
  );
  for (const element of response) {
    if (!element || typeof element !== "object") {
      throw new GoogleMapsError("Google Maps returned an invalid route matrix.");
    }

    const route = element as {
      originIndex?: unknown;
      destinationIndex?: unknown;
      duration?: unknown;
      condition?: unknown;
    };
    if (
      typeof route.originIndex !== "number" ||
      typeof route.destinationIndex !== "number" ||
      route.originIndex < 0 ||
      route.originIndex >= points.length ||
      route.destinationIndex < 0 ||
      route.destinationIndex >= points.length
    ) {
      throw new GoogleMapsError("Google Maps returned an invalid route matrix.");
    }
    if (route.condition !== "ROUTE_EXISTS" || typeof route.duration !== "string") {
      continue;
    }

    const durationSeconds = Number.parseFloat(route.duration);
    if (!Number.isFinite(durationSeconds) || durationSeconds < 0) {
      throw new GoogleMapsError("Google Maps returned an invalid route duration.");
    }
    matrix[route.originIndex][route.destinationIndex] = durationSeconds;
  }
  return matrix;
}

export async function optimizeRideStops(
  origin: Coordinates,
  destination: Coordinates,
  stops: RideStop[],
): Promise<RideStop[]> {
  if (stops.length === 0) return [];
  if (stops.length > 16) {
    throw new GoogleMapsError("This itinerary has too many stops to optimize.");
  }
  if (!isCoordinates(origin) || !isCoordinates(destination)) {
    throw new GoogleMapsError("The ride is missing valid route coordinates.");
  }
  if (!stops.every((stop) => isCoordinates(stop))) {
    throw new GoogleMapsError("One or more stops are missing valid map coordinates.");
  }
  if (isGoogleMapsDemoMode()) return stops;

  const matrix = await getDrivingDurationMatrix([
    origin,
    ...stops.map(({ latitude, longitude }) => ({ latitude, longitude })),
    destination,
  ]);
  const stopCount = stops.length;
  const stateCount = 1 << stopCount;
  const fullMask = stateCount - 1;
  const costs = new Float64Array(stateCount * stopCount);
  costs.fill(Number.POSITIVE_INFINITY);
  const previous = new Int8Array(stateCount * stopCount);
  previous.fill(-2);

  for (let index = 0; index < stopCount; index += 1) {
    if (stops[index].type !== "pickup") continue;
    const initialCost = matrix[0][index + 1];
    if (!Number.isFinite(initialCost)) continue;
    const mask = 1 << index;
    const stateIndex = mask * stopCount + index;
    costs[stateIndex] = initialCost;
    previous[stateIndex] = -1;
  }

  for (let mask = 1; mask < stateCount; mask += 1) {
    for (let last = 0; last < stopCount; last += 1) {
      if ((mask & (1 << last)) === 0) continue;

      const currentCost = costs[mask * stopCount + last];
      if (!Number.isFinite(currentCost)) continue;

      for (let next = 0; next < stopCount; next += 1) {
        const nextBit = 1 << next;
        if ((mask & nextBit) !== 0) continue;
        const stop = stops[next];
        if (stop.type === "dropoff") {
          const pickupIndex = stops.findIndex(
            (candidate) =>
              candidate.requestId === stop.requestId &&
              candidate.type === "pickup",
          );
          if (pickupIndex < 0 || (mask & (1 << pickupIndex)) === 0) continue;
        }

        const duration = matrix[last + 1][next + 1];
        if (!Number.isFinite(duration)) continue;
        const nextMask = mask | nextBit;
        const nextStateIndex = nextMask * stopCount + next;
        const nextCost = currentCost + duration;
        if (nextCost < costs[nextStateIndex]) {
          costs[nextStateIndex] = nextCost;
          previous[nextStateIndex] = last;
        }
      }
    }
  }

  let bestLast = -1;
  let bestCost = Number.POSITIVE_INFINITY;
  for (let last = 0; last < stopCount; last += 1) {
    const totalCost = costs[fullMask * stopCount + last] + matrix[last + 1][stopCount + 1];
    if (totalCost < bestCost) {
      bestCost = totalCost;
      bestLast = last;
    }
  }
  if (bestLast < 0 || !Number.isFinite(bestCost)) {
    throw new GoogleMapsError(
      "Google Maps could not find a drivable order for all pickup and drop-off stops.",
    );
  }

  const orderedStops: RideStop[] = [];
  let mask = fullMask;
  let last = bestLast;
  while (last >= 0) {
    orderedStops.push(stops[last]);
    const stateIndex = mask * stopCount + last;
    const prior = previous[stateIndex];
    mask ^= 1 << last;
    last = prior;
  }
  return orderedStops.reverse();
}
