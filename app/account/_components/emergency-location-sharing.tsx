"use client";

import { useEffect, useRef, useState } from "react";
import {
  getMyEmergencyLocationShare,
  startEmergencyLocationShare,
  stopEmergencyLocationShare,
  updateEmergencyLocation,
  type EmergencyLocationShare,
} from "@/lib/safety/location-actions";
import type { TrustedContact } from "@/lib/safety/actions";

export function EmergencyLocationSharing({ contacts }: { contacts: TrustedContact[] }) {
  const [share, setShare] = useState<EmergencyLocationShare | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const watchId = useRef<number | null>(null);
  const lastUpdateAt = useRef(0);
  const shareToken = share?.share_token;

  useEffect(() => {
    let active = true;
    getMyEmergencyLocationShare()
      .then((currentShare) => {
        if (active) setShare(currentShare);
      })
      .catch((error: unknown) => {
        if (active) {
          setMessage(error instanceof Error ? error.message : "Could not load location-sharing status.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!shareToken) return;
    if (!navigator.geolocation) {
      return;
    }

    watchId.current = navigator.geolocation.watchPosition(
      async (position) => {
        if (Date.now() - lastUpdateAt.current < 8000) return;
        lastUpdateAt.current = Date.now();
        try {
          const result = await updateEmergencyLocation(
            shareToken,
            position.coords.latitude,
            position.coords.longitude,
          );
          if (result.status === "error") {
            setMessage(result.message ?? "Could not update your live location.");
            return;
          }
          setShare((current) =>
            current?.share_token === shareToken
              ? { ...current, location_updated_at: result.updatedAt ?? new Date().toISOString() }
              : current
          );
          setMessage(null);
        } catch {
          setMessage("The location update failed. Check your connection and keep sharing open.");
        }
      },
      (error) => {
        setMessage(
          error.code === error.PERMISSION_DENIED
            ? "Location permission was denied. Allow location access in your browser settings to keep sharing."
            : "Your location could not be refreshed. Check that location services are enabled.",
        );
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );

    return () => {
      if (watchId.current !== null) {
        navigator.geolocation.clearWatch(watchId.current);
        watchId.current = null;
      }
    };
  }, [shareToken]);

  function requestCurrentLocation() {
    setMessage(null);
    if (!navigator.geolocation) {
      setMessage("This browser does not support location sharing.");
      return;
    }

    setStarting(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const result = await startEmergencyLocationShare(
            position.coords.latitude,
            position.coords.longitude,
          );
          setMessage(result.message ?? null);
          if (result.status === "success" && result.shareToken) {
            setShare({
              share_token: result.shareToken,
              location_updated_at: result.updatedAt ?? new Date().toISOString(),
            });
            lastUpdateAt.current = Date.now();
          }
        } catch {
          setMessage("Could not start location sharing. Check your connection and try again.");
        } finally {
          setStarting(false);
        }
      },
      (error) => {
        setStarting(false);
        setMessage(
          error.code === error.PERMISSION_DENIED
            ? "Location permission is required to start sharing."
            : "Could not get your location. Check that location services are enabled and try again.",
        );
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  }

  async function stopSharing() {
    setStopping(true);
    try {
      const result = await stopEmergencyLocationShare();
      setMessage(result.message ?? null);
      if (result.status === "success") setShare(null);
    } catch {
      setMessage("Could not stop location sharing. Try again.");
    } finally {
      setStopping(false);
    }
  }

  function getShareUrl() {
    if (!share || typeof window === "undefined") return "";
    return new URL(`/emergency/${share.share_token}`, window.location.origin).toString();
  }

  async function shareLink() {
    const url = getShareUrl();
    if (!url) return;

    if (navigator.share) {
      try {
        await navigator.share({
          title: "My LiftClub emergency location",
          text: "Open this link to see my live location while emergency sharing is active.",
          url,
        });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setMessage("Emergency location link copied. Share it with your trusted contacts.");
    } catch {
      setMessage("Could not copy the link. Use one of the trusted-contact message drafts below.");
    }
  }

  const messageBody = share
    ? encodeURIComponent(`I am sharing my live emergency location with you: ${getShareUrl()}`)
    : "";

  return (
    <section className="rounded-3xl border border-red-200 bg-white p-6 sm:p-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-red-700">Emergency safety</p>
        <h2 className="mt-1 text-lg font-semibold text-slate-900">Share live location</h2>
        <p className="mt-2 text-sm text-slate-600">
          Available to customers and drivers. When active, LiftClub administrators can see your latest location.
          You can also send a private link to trusted contacts.
        </p>
      </div>

      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        The location link is a private bearer link: anyone who receives it can view your location while sharing is
        active. Share it carefully, and stop sharing manually when you are safe. LiftClub does not contact emergency
        services for you.
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {loading ? (
          <p className="text-sm text-slate-600">Checking location-sharing status...</p>
        ) : share ? (
          <>
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-800">
              <span className="size-2 rounded-full bg-emerald-600" aria-hidden="true" />
              Sharing is active
            </span>
            <button
              type="button"
              onClick={() => void shareLink()}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Share link
            </button>
            <button
              type="button"
              onClick={() => void stopSharing()}
              disabled={stopping}
              className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
            >
              {stopping ? "Stopping..." : "Stop sharing"}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={requestCurrentLocation}
            disabled={starting}
            className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
          >
            {starting ? "Getting your location..." : "Start emergency location sharing"}
          </button>
        )}
      </div>

      {share && (
        <>
          {typeof navigator !== "undefined" && !navigator.geolocation && (
            <p className="mt-3 text-sm text-red-700">
              This browser does not support live location updates. Keep the last location in mind and stop sharing when safe.
            </p>
          )}
          <p className="mt-3 text-xs text-slate-500">
            Last location update: {new Date(share.location_updated_at).toLocaleString("en-ZA")}
          </p>
          {contacts.length > 0 && (
            <ul className="mt-3 space-y-2">
              {contacts.map((contact) => (
                <li key={contact.id}>
                  <a
                    href={`sms:${contact.phone}?body=${messageBody}`}
                    className="text-sm font-medium text-brand-700 underline underline-offset-4 hover:text-brand-800"
                  >
                    Draft location link to {contact.name}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {message && (
        <p role="status" aria-live="polite" className="mt-3 text-sm text-slate-700">
          {message}
        </p>
      )}
      <p className="mt-4 text-xs text-slate-500">
        Location updates require this page to stay open with location permission enabled. If the page closes, recipients
        may only see the last update until you stop the share.
      </p>
    </section>
  );
}
