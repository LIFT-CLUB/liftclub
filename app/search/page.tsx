import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
import { SearchForm } from "./search-form";
import { SearchResults } from "./search-results";
import { getAvailableRideSuggestions, getAvailableRides } from "@/lib/rides/actions";

export const metadata: Metadata = { title: "Find a Ride | LiftClub" };

export default function SearchPage({ searchParams }: { searchParams: Promise<{ origin?: string; destination?: string; date?: string; time?: string; seats?: string }> }) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Find a Ride</h1>
            <p className="mt-2 text-slate-600">Search for rides along your route.</p>
          </div>
          <Suspense fallback={<SearchFormShell />}>
            <SearchFormWrapper searchParams={searchParams} />
          </Suspense>
          <Suspense fallback={<div className="mt-8 h-40 animate-pulse rounded-3xl bg-white" />}>
            <SearchResultsWrapper searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function SearchFormShell() {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100" />
        ))}
      </div>
      <div className="mt-6 h-11 animate-pulse rounded-xl bg-slate-100" />
    </div>
  );
}

async function SearchFormWrapper({ searchParams }: { searchParams: Promise<{ origin?: string; destination?: string; date?: string; time?: string; seats?: string }> }) {
  const params = await searchParams;
  const suggestions = await getAvailableRideSuggestions();
  return (
    <SearchForm
      defaultValues={{
        origin: params.origin || "",
        destination: params.destination || "",
        date: params.date || "",
        time: params.time || "",
        seats: params.seats || "1",
      }}
      suggestions={suggestions}
    />
  );
}

async function SearchResultsWrapper({ searchParams }: { searchParams: Promise<{ origin?: string; destination?: string; date?: string; time?: string; seats?: string }> }) {
  const params = await searchParams;
  const hasSearch = params.origin || params.destination || params.date || params.time || params.seats;
  if (!hasSearch) return null;
  const parsedSeats = params.seats ? Number(params.seats) : undefined;
  const seats = typeof parsedSeats === "number" && Number.isInteger(parsedSeats) && parsedSeats > 0
    ? parsedSeats
    : undefined;
  const rides = await getAvailableRides({
    origin: params.origin,
    destination: params.destination,
    date: params.date,
    time: params.time,
    seats,
  });
  return (
    <div className="mt-8">
      <SearchResults rides={rides} />
    </div>
  );
}
