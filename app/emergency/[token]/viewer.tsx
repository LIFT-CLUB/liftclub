"use client";

import { useEffect, useState } from "react";
import {
  getEmergencyLocationByToken,
  type EmergencyLocationView,
} from "@/lib/safety/location-actions";

export function EmergencyLocationViewer({
  initialLocation,
  token,
}: {
  initialLocation: EmergencyLocationView;
  token: string;
}) {
  const [location, setLocation] = useState(initialLocation);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState<number | null>(null);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => setCurrentTime(Date.now()), 0);
    if (!location.is_active) return () => window.clearTimeout(initialTimer);

    const refresh = async () => {
      try {
        const latest = await getEmergencyLocationByToken(token);
        if (!latest) {
          setError("This emergency location share is no longer available.");
          return;
        }
        setLocation(latest);
        setError(null);
      } catch {
        setError("Could not refresh the shared location. Try again shortly.");
      }
    };

    const intervalId = window.setInterval(() => {
      setCurrentTime(Date.now());
      void refresh();
    }, 15000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, [location.is_active, token]);

  const hasCoordinates = location.latitude !== null && location.longitude !== null;
  const mapUrl = hasCoordinates
    ? `https://maps.google.com/?q=${location.latitude},${location.longitude}`
    : null;
  const isStale = currentTime !== null
    && currentTime - new Date(location.location_updated_at).getTime() > 60000;

  return (
    <div className="mt-6">
      {location.is_active && hasCoordinates ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <p className="font-semibold text-emerald-900">
            {isStale ? "Sharing is active, but the latest location may be out of date." : "Location sharing is active."}
          </p>
          <p className="mt-2 text-sm text-emerald-900">
            Last update: {new Date(location.location_updated_at).toLocaleString("en-ZA")}
          </p>
          <a
            href={mapUrl ?? "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900"
          >
            Open latest location in maps
          </a>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
          <p className="font-semibold text-slate-900">Location sharing has stopped.</p>
          <p className="mt-1 text-sm text-slate-600">The account owner stopped sharing, so no location is available.</p>
        </div>
      )}
      {error && <p role="status" className="mt-3 text-sm text-red-700">{error}</p>}
      <p className="mt-5 text-xs text-slate-500">
        If someone is in immediate danger, call local emergency services. This link is private; do not forward it.
      </p>
    </div>
  );
}
