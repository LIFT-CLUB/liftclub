"use client";

import { useEffect, useRef, useState } from "react";

export type MapPoint = {
  latitude: number;
  longitude: number;
  label?: string;
};

type Props = {
  points?: MapPoint[];
  route?: [number, number][];
  onPin?: (point: MapPoint) => void;
  className?: string;
  zoom?: number;
};

const EMPTY_POINTS: MapPoint[] = [];
const EMPTY_ROUTE: [number, number][] = [];
const GAUTENG_CENTER: google.maps.LatLngLiteral = { lat: -26.2041, lng: 28.0473 };
let googleMapsLoad: Promise<void> | null = null;

function loadGoogleMaps(apiKey: string) {
  if (typeof google !== "undefined" && google.maps) return Promise.resolve();
  if (googleMapsLoad) return googleMapsLoad;

  googleMapsLoad = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly`;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      googleMapsLoad = null;
      reject(new Error("Google Maps JavaScript could not be loaded."));
    };
    document.head.append(script);
  });
  return googleMapsLoad;
}

function googleMapsEmbedUrl(points: MapPoint[], route: [number, number][], zoom: number) {
  const map = new URL("https://www.google.com/maps");
  map.searchParams.set("output", "embed");
  map.searchParams.set("z", String(zoom));

  const coordinates = route.length > 0
    ? route
    : points.map((point) => [point.latitude, point.longitude] as [number, number]);
  if (coordinates.length > 1) {
    const [originLat, originLng] = coordinates[0];
    const [destinationLat, destinationLng] = coordinates[coordinates.length - 1];
    map.searchParams.set("saddr", `${originLat},${originLng}`);
    map.searchParams.set("daddr", `${destinationLat},${destinationLng}`);
  } else if (coordinates[0]) {
    map.searchParams.set("q", `${coordinates[0][0]},${coordinates[0][1]}`);
  } else {
    map.searchParams.set("q", "Johannesburg, South Africa");
  }
  return map.toString();
}

export function RealMap({
  points = EMPTY_POINTS,
  route = EMPTY_ROUTE,
  onPin,
  className = "h-56 w-full rounded-xl",
  zoom = 12,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const markers = useRef<google.maps.Marker[]>([]);
  const routeLine = useRef<google.maps.Polyline | null>(null);
  const pinListener = useRef<google.maps.MapsEventListener | null>(null);
  const onPinRef = useRef(onPin);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY?.trim();

  useEffect(() => {
    onPinRef.current = onPin;
  }, [onPin]);

  useEffect(() => {
    if (!apiKey) return;
    let disposed = false;

    void loadGoogleMaps(apiKey)
      .then(() => {
        if (disposed || !container.current) return;
        const instance = new google.maps.Map(container.current, {
          center: GAUTENG_CENTER,
          zoom,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          clickableIcons: false,
        });
        pinListener.current = instance.addListener("click", (event: google.maps.MapMouseEvent) => {
          if (!event.latLng) return;
          onPinRef.current?.({
            latitude: event.latLng.lat(),
            longitude: event.latLng.lng(),
            label: "Pinned location",
          });
        });
        map.current = instance;
        setMapError(null);
        setMapReady(true);
      })
      .catch((error: unknown) => {
        if (disposed) return;
        console.error("[google-map] Could not load the interactive map.", error);
        setMapError("Interactive Google Maps is unavailable. Showing the Google Maps route preview instead.");
      });

    return () => {
      disposed = true;
      pinListener.current?.remove();
      pinListener.current = null;
      for (const marker of markers.current) marker.setMap(null);
      markers.current = [];
      routeLine.current?.setMap(null);
      routeLine.current = null;
      map.current = null;
      setMapReady(false);
    };
  }, [apiKey, zoom]);

  useEffect(() => {
    const instance = map.current;
    if (!mapReady || !instance) return;

    for (const marker of markers.current) marker.setMap(null);
    markers.current = points.map((point, index) => new google.maps.Marker({
      map: instance,
      position: { lat: point.latitude, lng: point.longitude },
      title: point.label ?? (index === 0 ? "Pickup" : "Destination"),
      label: index === 0 ? "A" : index === points.length - 1 ? "B" : undefined,
    }));

    routeLine.current?.setMap(null);
    routeLine.current = route.length > 1
      ? new google.maps.Polyline({
          map: instance,
          path: route.map(([latitude, longitude]) => ({ lat: latitude, lng: longitude })),
          strokeColor: "#16805d",
          strokeOpacity: 0.9,
          strokeWeight: 5,
        })
      : null;

    const bounds = new google.maps.LatLngBounds();
    for (const point of points) bounds.extend({ lat: point.latitude, lng: point.longitude });
    for (const [latitude, longitude] of route) bounds.extend({ lat: latitude, lng: longitude });
    if (!bounds.isEmpty()) {
      instance.fitBounds(bounds, 24);
    } else {
      instance.setCenter(GAUTENG_CENTER);
      instance.setZoom(zoom);
    }
  }, [mapReady, points, route, zoom]);

  const showInteractiveMap = Boolean(apiKey && mapReady && !mapError);
  return (
    <div>
      {showInteractiveMap ? (
        <div ref={container} className={className} role="application" aria-label={onPin ? "Google Map; click to drop a location pin" : "Google Map"} />
      ) : (
        <iframe
          src={googleMapsEmbedUrl(points, route, zoom)}
          title={onPin ? "Google Maps location picker preview" : "Google Maps route map"}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className={className}
          allowFullScreen
        />
      )}
      {onPin && !apiKey && (
        <p role="status" className="mt-2 text-xs text-amber-800">
          Map pin selection needs a browser-restricted Google Maps key. You can still search for an address above.
        </p>
      )}
      {mapError && (
        <p role="status" className="mt-2 text-xs text-amber-800">{mapError}</p>
      )}
      {apiKey && !mapReady && !mapError && (
        <p role="status" className="mt-2 text-xs text-slate-500">Loading Google Maps…</p>
      )}
    </div>
  );
}
