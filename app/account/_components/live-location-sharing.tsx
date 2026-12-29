"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { getRideEta, getRideLocations, shareRideLocation, stopSharingRideLocation, type TripLocation } from "@/lib/tracking/actions";
import { createClient } from "@/lib/supabase/browser";
import type { Coordinates } from "@/lib/maps/google";

type PickupLocation = Coordinates & {
  address: string;
  label: string;
};

type Props = {
  rideId: string;
  currentUserId: string;
  driverId: string;
  pickupLocation?: PickupLocation;
  pickupLocations?: PickupLocation[];
  autoStart?: boolean;
};

export function LiveLocationSharing({
  rideId,
  currentUserId,
  driverId,
  pickupLocation,
  pickupLocations = [],
  autoStart = false,
}: Props) {
  const [locations, setLocations] = useState<TripLocation[]>([]);
  const [isSharing, setIsSharing] = useState(false);
  const [locationUnavailable, setLocationUnavailable] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [eta, setEta] = useState<number | null>(null);
  const [etaError, setEtaError] = useState<string | null>(null);
  const [arrivalMessage, setArrivalMessage] = useState<string | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(() =>
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "default"
  );
  const [now, setNow] = useState(0);
  const watchId = useRef<number | null>(null);
  const lastSentAt = useRef(0);
  const lastEtaAt = useRef(0);
  const sentArrivalAlerts = useRef(new Set<string>());

  const refreshLocations = useCallback(async () => {
    try {
      const current = await getRideLocations(rideId);
      setLocations(current);
      const driverLocation = current.find((location) => location.user_id === driverId);
      if (
        pickupLocation &&
        driverLocation &&
        Date.now() - new Date(driverLocation.updated_at).getTime() <= 60000 &&
        Date.now() - lastEtaAt.current >= 30000
      ) {
        lastEtaAt.current = Date.now();
        const result = await getRideEta(
          rideId,
          { latitude: driverLocation.latitude, longitude: driverLocation.longitude },
          pickupLocation,
        );
        setEta(result.durationSeconds ?? null);
        setEtaError(result.message ?? null);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not refresh shared locations.");
    } finally {
      setIsLoading(false);
    }
  }, [driverId, pickupLocation, rideId]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`trip-locations-${rideId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trip_locations",
          filter: `ride_id=eq.${rideId}`,
        },
        () => {
          setNow(Date.now());
          void refreshLocations();
        },
      )
      .subscribe();
    const refresh = () => {
      setNow(Date.now());
      void refreshLocations();
    };
    const initialTimer = window.setTimeout(refresh, 0);
    const timer = window.setInterval(refresh, 10000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
      if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
      void supabase.removeChannel(channel);
    };
  }, [refreshLocations, rideId]);

  useEffect(() => {
    if (!pickupLocation) return;
    const driverLocation = locations.find((location) => location.user_id === driverId);
    if (
      !driverLocation ||
      driverLocation.accuracy_meters === null ||
      driverLocation.accuracy_meters > 250 ||
      Date.now() - new Date(driverLocation.updated_at).getTime() > 60000
    ) return;

    const distance = distanceBetweenMeters(
      driverLocation.latitude,
      driverLocation.longitude,
      pickupLocation.latitude,
      pickupLocation.longitude,
    );
    const alertKey =
      distance + driverLocation.accuracy_meters <= 150
        ? "arrived"
        : distance - driverLocation.accuracy_meters <= 1000
          ? "approaching"
          : null;
    if (!alertKey || sentArrivalAlerts.current.has(alertKey)) return;
    sentArrivalAlerts.current.add(alertKey);
    const text = alertKey === "arrived"
      ? "The driver has arrived near your pickup point."
      : "Your driver is approaching the pickup point.";
    setArrivalMessage(text);
    if (notificationPermission === "granted") {
      new Notification(alertKey === "arrived" ? "Driver arrived" : "Driver approaching", { body: text });
    }
  }, [driverId, locations, notificationPermission, pickupLocation]);

  const stopWatching = useCallback(() => {
    if (watchId.current !== null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
    setIsSharing(false);
  }, []);

  const startSharing = useCallback(() => {
    if (watchId.current !== null) return;
    if (!navigator.geolocation) {
      setMessage("This browser does not support location sharing.");
      setLocationUnavailable(true);
      return;
    }
    setMessage(null);
    setLocationUnavailable(false);
    lastSentAt.current = 0;
    setIsSharing(true);
    watchId.current = navigator.geolocation.watchPosition(
      async (position) => {
        const now = Date.now();
        if (now - lastSentAt.current < 5000) return;
        lastSentAt.current = now;
        try {
          const result = await shareRideLocation(
            rideId,
            position.coords.latitude,
            position.coords.longitude,
            position.coords.accuracy
          );
          if (result.status === "error") {
            setLocationUnavailable(true);
            setMessage(result.message ?? "Live location is temporarily unavailable.");
            if (result.message?.includes("active ride")) stopWatching();
            return;
          }
          setLocationUnavailable(false);
          setMessage(null);
          await refreshLocations();
        } catch (error) {
          console.error("[live-location] Location update failed.", error);
          setLocationUnavailable(true);
          setMessage("Connection lost. Your last known location is still visible.");
        }
      },
      (error) => {
        setLocationUnavailable(true);
        setMessage(
          error.code === error.PERMISSION_DENIED
            ? "Location permission is blocked. Allow location access to share live updates; your last known location remains visible."
            : "GPS is temporarily unavailable. Your last known location remains visible while the app retries."
        );
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
  }, [refreshLocations, rideId, stopWatching]);

  useEffect(() => {
    if (!autoStart) return;
    const timer = window.setTimeout(startSharing, 0);
    return () => {
      window.clearTimeout(timer);
      stopWatching();
    };
  }, [autoStart, startSharing, stopWatching]);

  async function stopSharing() {
    if (watchId.current !== null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
    setIsSharing(false);
    const result = await stopSharingRideLocation(rideId);
    setMessage(result.message ?? null);
    await refreshLocations();
  }

  async function enableNotifications() {
    if (!("Notification" in window)) {
      setMessage("This browser does not support notifications.");
      return;
    }
    setNotificationPermission(await Notification.requestPermission());
  }

  return (
    <section className="rounded-3xl border border-sky-200 bg-white p-6 sm:p-8">
      <h2 className="text-lg font-semibold text-slate-900">Live trip locations</h2>
      <p className="mt-1 text-sm text-slate-600">
        Live locations update as they are shared. Location sharing is optional, visible only to trip participants, and stops when the ride ends. Only the latest point is kept.
      </p>
      {pickupLocation && (
        <div className="mt-4 rounded-xl bg-sky-50 p-4">
          <p className="text-sm font-semibold text-slate-900">Pickup: {pickupLocation.address}</p>
          {eta !== null && <p className="mt-1 text-sm text-slate-700">Google Maps driving ETA: {formatDuration(eta)}</p>}
          {locations.find((location) => location.user_id === driverId) && (
            <p className="mt-1 text-sm text-slate-700">
              {formatDistance(distanceBetweenMeters(
                locations.find((location) => location.user_id === driverId)!.latitude,
                locations.find((location) => location.user_id === driverId)!.longitude,
                pickupLocation.latitude,
                pickupLocation.longitude,
              ))} straight-line distance remaining
            </p>
          )}
          {etaError && <p role="status" className="mt-1 text-sm text-slate-600">{etaError}</p>}
          {locationUnavailable && (
            <p role="status" className="mt-2 text-sm font-semibold text-amber-800">
              Live location temporarily unavailable. Showing the last known position.
            </p>
          )}
          {arrivalMessage && <p role="status" className="mt-2 text-sm font-semibold text-brand-800">{arrivalMessage}</p>}
          {notificationPermission !== "granted" && (
            <button
              type="button"
              onClick={enableNotifications}
              className="mt-2 text-sm font-medium text-brand-700 underline underline-offset-2"
            >
              Enable driver arrival notifications
            </button>
          )}
        </div>
      )}
      {pickupLocations.length > 0 && (
        <div className="mt-4 rounded-xl bg-sky-50 p-4">
          <h3 className="text-sm font-semibold text-slate-900">Pickup locations</h3>
          <ul className="mt-2 space-y-2">
            {pickupLocations.map((pickup) => (
              <li key={`${pickup.label}-${pickup.latitude}-${pickup.longitude}`} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>{pickup.label}: {pickup.address}</span>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${pickup.latitude},${pickup.longitude}&travelmode=driving`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-brand-700 underline underline-offset-2"
                >
                  Navigate with Google Maps
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {message && <div className="mt-4"><Alert tone={message.includes("Could not") || message.includes("denied") ? "error" : "info"}>{message}</Alert></div>}
      <div className="mt-4 flex flex-wrap gap-3">
        {isSharing && !autoStart ? (
          <button type="button" onClick={stopSharing} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Stop sharing
          </button>
        ) : !isSharing && !autoStart ? (
          <button type="button" onClick={startSharing} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
            Share my live location
          </button>
        ) : autoStart ? (
          <p role="status" className="text-sm font-medium text-slate-600">
            {isSharing ? "Automatically sharing your live location with accepted riders." : "Waiting for device location access…"}
          </p>
        ) : null}
      </div>
      {isLoading ? (
        <p className="mt-4 text-sm text-slate-500">Checking for shared locations...</p>
      ) : locations.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">No trip participants are sharing a location right now.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {locations.map((location) => {
            const isOwnLocation = location.user_id === currentUserId;
            const isDriver = location.user_id === driverId;
            const ageMs = now > 0 ? now - new Date(location.updated_at).getTime() : 0;
            const isStale = ageMs > 60000;
            const mapUrl = `https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`;
            const embedUrl = `https://maps.google.com/maps?q=${location.latitude},${location.longitude}&z=16&output=embed`;
            return (
              <li key={location.user_id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {isOwnLocation ? "Your location" : isDriver ? "Driver's location" : "Passenger's location"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {isStale
                        ? `Location temporarily unavailable · last seen ${formatDuration(Math.floor(ageMs / 1000))} ago`
                        : `Updated ${new Date(location.updated_at).toLocaleTimeString()}`}
                    </p>
                    {location.accuracy_meters !== null && (
                      <p className="text-xs text-slate-500">Device-reported GPS accuracy: about {Math.round(location.accuracy_meters)} m</p>
                    )}
                  </div>
                  <a href={mapUrl} target="_blank" rel="noreferrer" className="text-sm font-medium text-brand-700 underline underline-offset-2">
                    Open in Google Maps
                  </a>
                </div>
                <SharedLocationMap
                  embedUrl={embedUrl}
                  title={`Map showing ${isOwnLocation ? "your" : isDriver ? "the driver's" : "a passenger's"} shared location`}
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function SharedLocationMap({ embedUrl, title }: { embedUrl: string; title: string }) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div className="mt-3">
      <p className="text-xs text-slate-500">
        Loading the map sends this shared location to Google Maps.
      </p>
      <button
        type="button"
        onClick={() => setIsVisible((visible) => !visible)}
        aria-expanded={isVisible}
        className="mt-2 text-sm font-medium text-brand-700 underline underline-offset-2"
      >
        {isVisible ? "Hide map preview" : "Load map preview"}
      </button>
      {isVisible && (
        <iframe
          title={title}
          src={embedUrl}
          loading="lazy"
          className="mt-3 h-48 w-full rounded-lg border-0"
          referrerPolicy="no-referrer"
        />
      )}
    </div>
  );
}

function distanceBetweenMeters(
  latitudeA: number,
  longitudeA: number,
  latitudeB: number,
  longitudeB: number,
) {
  const radians = (degrees: number) => degrees * (Math.PI / 180);
  const latitudeDelta = radians(latitudeB - latitudeA);
  const longitudeDelta = radians(longitudeB - longitudeA);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(latitudeA)) *
      Math.cos(radians(latitudeB)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function formatDuration(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes ? `${hours} hr ${remainingMinutes} min` : `${hours} hr`;
}

function formatDistance(meters: number) {
  return meters < 1000
    ? `${Math.round(meters)} m`
    : `${(meters / 1000).toFixed(1)} km`;
}
