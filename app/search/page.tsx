import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
import { SearchForm } from "./search-form";
import { SearchResults } from "./search-results";
import { getAvailableRides } from "@/lib/rides/actions";

export const metadata: Metadata = {
  title: "Find a Ride | LiftClub",
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ origin?: string; destination?: string; date?: string }>;
}) {
  const params = await searchParams;
  const hasSearch = params.origin || params.destination || params.date;

  let rides: Awaited<ReturnType<typeof getAvailableRides>> = [];

  if (hasSearch) {
    rides = await getAvailableRides({
      origin: params.origin,
      destination: params.destination,
      date: params.date,
    });
  }

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1 bg-canvas">
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Find a Ride</h1>
            <p className="mt-2 text-slate-600">Search for rides along your route.</p>
          </div>

          <SearchForm
            defaultValues={{
              origin: params.origin || "",
              destination: params.destination || "",
              date: params.date || "",
            }}
          />

          {hasSearch && (
            <div className="mt-8">
              <Suspense fallback={<div className="h-40 animate-pulse rounded-3xl bg-white" />}>
                <SearchResults rides={rides} searchParams={params} />
              </Suspense>
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
