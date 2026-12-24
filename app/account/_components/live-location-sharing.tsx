"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { getRideLocations, shareRideLocation, stopSharingRideLocation, type TripLocation } from "@/lib/tracking/actions";

type Props = {
  rideId: string;
  currentUserId: string;
  driverId: string;
};

export function LiveLocationSharing({ rideId, currentUserId, driverId }: Props) {
  const [locations, setLocations] = useState<TripLocation[]>([]);
  const [isSharing, setIsSharing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const watchId = useRef<number | null>(null);
  const lastSentAt = useRef(0);

  const refreshLocations = useCallback(async () => {
    try {
      const current = await getRideLocations(rideId);
      setLocations(current);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not refresh shared locations.");
    } finally {
      setIsLoading(false);
    }
  }, [rideId]);

  useEffect(() => {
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
    };
  }, [refreshLocations]);

  function stopWatching() {
    if (watchId.current !== null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
    setIsSharing(false);
  }

  function startSharing() {
    if (!navigator.geolocation) {
      setMessage("This browser does not support location sharing.");
      return;
    }
    setMessage(null);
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
          if (result.message) setMessage(result.message);
          if (result.status === "error") stopWatching();
          await refreshLocations();
        } catch {
          stopWatching();
          setMessage("Could not share your location. Try again.");
        }
      },
      (error) => {
        stopWatching();
        setMessage(
          error.code === error.PERMISSION_DENIED
            ? "Location permission was denied. You can enable it in your browser settings."
            : "Could not get your location. Check your device settings and try again."
        );
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
  }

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

  return (
    <section className="rounded-3xl border border-sky-200 bg-white p-6 sm:p-8">
      <h2 className="text-lg font-semibold text-slate-900">Live trip locations</h2>
      <p className="mt-1 text-sm text-slate-600">
        After a booking is accepted, the driver can choose to share their live location with accepted riders. Sharing is optional, visible only to ride participants, and stops when the ride ends. Only the latest point is kept.
      </p>
      {message && <div className="mt-4"><Alert tone={message.includes("Could not") || message.includes("denied") ? "error" : "info"}>{message}</Alert></div>}
      <div className="mt-4 flex flex-wrap gap-3">
        {isSharing ? (
          <button type="button" onClick={stopSharing} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Stop sharing
          </button>
        ) : (
          <button type="button" onClick={startSharing} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
            Share my live location
          </button>
        )}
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
            const isStale = now > 0 && now - new Date(location.updated_at).getTime() > 60000;
            const mapUrl = `https://www.openstreetmap.org/?mlat=${location.latitude}&mlon=${location.longitude}#map=16/${location.latitude}/${location.longitude}`;
            const south = Math.max(-90, location.latitude - 0.01);
            const north = Math.min(90, location.latitude + 0.01);
            const west = Math.max(-180, location.longitude - 0.01);
            const east = Math.min(180, location.longitude + 0.01);
            const mapParams = new URLSearchParams({
              bbox: `${west},${south},${east},${north}`,
              layer: "mapnik",
              marker: `${location.latitude},${location.longitude}`,
            });
            const embedUrl = `https://www.openstreetmap.org/export/embed.html?${mapParams.toString()}`;
            return (
              <li key={location.user_id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {isOwnLocation ? "Your location" : isDriver ? "Driver's location" : "Passenger's location"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {isStale ? "Last location is over a minute old" : `Updated ${new Date(location.updated_at).toLocaleTimeString()}`}
                    </p>
                  </div>
                  <a href={mapUrl} target="_blank" rel="noreferrer" className="text-sm font-medium text-brand-700 underline underline-offset-2">
                    Open map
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
        Loading the map sends this shared location to OpenStreetMap.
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
