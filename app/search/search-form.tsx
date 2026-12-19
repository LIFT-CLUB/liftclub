"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRightIcon, CalendarIcon, SearchIcon } from "@/app/_components/icons";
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
  const dateParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const today = `${dateParts.find((part) => part.type === "year")?.value}-${dateParts.find((part) => part.type === "month")?.value}-${dateParts.find((part) => part.type === "day")?.value}`;
  const locations = suggestions.status === "success" ? suggestions.locations : [];
  const routes = suggestions.status === "success" ? suggestions.routes : [];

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
