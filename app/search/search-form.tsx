"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SearchIcon, MapPinIcon, CalendarIcon } from "@/app/_components/icons";

type Props = {
  defaultValues: {
    origin: string;
    destination: string;
    date: string;
  };
};

export function SearchForm({ defaultValues }: Props) {
  const router = useRouter();
  const [origin, setOrigin] = useState(defaultValues.origin);
  const [destination, setDestination] = useState(defaultValues.destination);
  const [date, setDate] = useState(defaultValues.date);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const params = new URLSearchParams();
    if (origin) params.set("origin", origin);
    if (destination) params.set("destination", destination);
    if (date) params.set("date", date);

    router.push(`/search?${params.toString()}`);
  }

  const today = new Date().toISOString().split("T")[0];

  return (
    <form onSubmit={handleSubmit} className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
      <div className="space-y-4">
        <div>
          <label htmlFor="origin" className="block text-sm font-medium text-slate-700">
            Pickup Location
          </label>
          <div className="relative mt-1">
            <MapPinIcon className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-brand-600" />
            <input
              type="text"
              id="origin"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="e.g., Sandton City, Johannesburg"
              className="block w-full rounded-lg border border-slate-300 py-3 pl-11 pr-4 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
          </div>
        </div>

        <div>
          <label htmlFor="destination" className="block text-sm font-medium text-slate-700">
            Destination
          </label>
          <div className="relative mt-1">
            <MapPinIcon className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-emerald-600" />
            <input
              type="text"
              id="destination"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g., Menlyn, Pretoria"
              className="block w-full rounded-lg border border-slate-300 py-3 pl-11 pr-4 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
          </div>
        </div>

        <div>
          <label htmlFor="date" className="block text-sm font-medium text-slate-700">
            Travel Date
          </label>
          <div className="relative mt-1">
            <CalendarIcon className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-slate-500" />
            <input
              type="date"
              id="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              min={today}
              className="block w-full rounded-lg border border-slate-300 py-3 pl-11 pr-4 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
          </div>
        </div>
      </div>

      <button
        type="submit"
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
      >
        <SearchIcon className="size-5" />
        Search Rides
      </button>
    </form>
  );
}
