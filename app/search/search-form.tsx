"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRightIcon, CalendarIcon, SearchIcon } from "@/app/_components/icons";
import { RealMap, type MapPoint } from "@/app/_components/real-map";
import { LocationCombobox } from "@/app/_components/location-combobox";
import type { RideSuggestionsState } from "@/lib/rides/actions";

type Props = {
  defaultValues: { origin: string; destination: string; date: string; time: string; seats: string };
  suggestions: RideSuggestionsState;
};

export function SearchForm({ defaultValues, suggestions }: Props) {
  const router = useRouter();
  const [origin, setOrigin] = useState(defaultValues.origin);
  const [destination, setDestination] = useState(defaultValues.destination);
  const [date, setDate] = useState(defaultValues.date);
  const [time, setTime] = useState(defaultValues.time);
  const [seats, setSeats] = useState(defaultValues.seats);
  const [pinTarget, setPinTarget] = useState<"origin" | "destination" | null>(null);
  const [pinMessage, setPinMessage] = useState<string | null>(null);
  const dateParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const today = `${dateParts.find((part) => part.type === "year")?.value}-${dateParts.find((part) => part.type === "month")?.value}-${dateParts.find((part) => part.type === "day")?.value}`;
  const locations = suggestions.status === "success" ? suggestions.locations : [];
  const routes = suggestions.status === "success" ? suggestions.routes : [];
  const canPickOnMap = Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (origin) params.set("origin", origin);
    if (destination) params.set("destination", destination);
    if (date) params.set("date", date);
    if (time) params.set("time", time);
    if (seats) params.set("seats", seats);
    router.push(`/search?${params.toString()}`);
  }

  async function handleMapPin(point: MapPoint) {
    if (!pinTarget || typeof google === "undefined") return;
    try {
      const { results } = await new google.maps.Geocoder().geocode({
        location: { lat: point.latitude, lng: point.longitude },
      });
      const result = results[0];
      if (!result) {
        setPinMessage("Google Maps could not find a street address at that pin.");
        return;
      }
      const isSouthAfricanAddress = result.address_components.some(
        (component) => component.types.includes("country") && component.short_name === "ZA",
      );
      if (!isSouthAfricanAddress) {
        setPinMessage("Choose a pickup or destination in South Africa.");
        return;
      }
      if (pinTarget === "origin") setOrigin(result.formatted_address);
      else setDestination(result.formatted_address);
      setPinMessage(`${pinTarget === "origin" ? "Pickup" : "Destination"} set from the map.`);
      setPinTarget(null);
    } catch (error) {
      console.error("[search-form] Google Maps reverse geocoding failed.", error);
      setPinMessage("Could not resolve that map pin. Search for an address instead.");
    }
  }

  return (
    <form id="ride-search-form" onSubmit={handleSubmit} className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
      {suggestions.status === "error" && (
        <p role="status" className="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {suggestions.message}
        </p>
      )}
      <div className="space-y-4">
        <LocationCombobox
          id="origin"
          label="Pickup Location"
          value={origin}
          onChange={setOrigin}
          options={locations}
          placeholder="Search a suburb, landmark, or address"
        />
        <div className="-my-2 flex justify-end">
          <button
            type="button"
            onClick={() => {
              setOrigin(destination);
              setDestination(origin);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            <ArrowRightIcon className="size-4 rotate-180" />
            Swap locations
          </button>
        </div>
        <LocationCombobox
          id="destination"
          label="Destination"
          value={destination}
          onChange={setDestination}
          options={locations}
          placeholder="Search a suburb, landmark, or address"
          accent="green"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!canPickOnMap}
            onClick={() => {
              setPinTarget("origin");
              setPinMessage(null);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Pick pickup on Google Maps
          </button>
          <button
            type="button"
            disabled={!canPickOnMap}
            onClick={() => {
              setPinTarget("destination");
              setPinMessage(null);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Pick destination on Google Maps
          </button>
        </div>
        {!canPickOnMap && (
          <p className="text-xs text-amber-800">
            Map pin selection needs a browser-restricted Google Maps key. Address search still works.
          </p>
        )}
        {pinTarget && (
          <div className="space-y-2 rounded-xl border border-slate-200 p-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-700">
                Click the map to set your {pinTarget === "origin" ? "pickup" : "destination"}.
              </p>
              <button
                type="button"
                onClick={() => setPinTarget(null)}
                className="text-xs font-semibold text-brand-700 underline underline-offset-2"
              >
                Close map
              </button>
            </div>
            <RealMap onPin={handleMapPin} className="h-72 w-full rounded-xl" />
          </div>
        )}
        {pinMessage && <p role="status" className="text-sm text-slate-600">{pinMessage}</p>}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label htmlFor="date" className="block text-sm font-medium text-slate-700">Travel Date</label>
            <div className="relative mt-1">
              <CalendarIcon className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-slate-500" />
              <input type="date" id="date" value={date} onChange={(e) => setDate(e.target.value)} min={today} className="block w-full rounded-lg border border-slate-300 py-3 pl-11 pr-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
            </div>
          </div>
          <label className="block text-sm font-medium text-slate-700">
            Departure Time
            <input
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-3 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Seats
            <input
              type="number"
              min="1"
              max="4"
              step="1"
              required
              value={seats}
              onChange={(event) => setSeats(event.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-3 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
          </label>
        </div>
      </div>
      {routes.length > 0 && (
        <div className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Popular routes
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {routes.map((route) => (
              <button
                key={`${route.origin_address}-${route.destination_address}`}
                type="button"
                onClick={() => {
                  setOrigin(route.origin_address);
                  setDestination(route.destination_address);
                }}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
              >
                {route.origin_address} → {route.destination_address}
              </button>
            ))}
          </div>
        </div>
      )}
      <button type="submit" className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700">
        <SearchIcon className="size-5" />Search Rides
      </button>
    </form>
  );
}
