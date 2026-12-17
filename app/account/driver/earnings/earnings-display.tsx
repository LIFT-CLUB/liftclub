"use client";

import Link from "next/link";
import { BanknoteIcon, CarIcon, ClockIcon, CheckIcon } from "@/app/_components/icons";
import { formatRand } from "@/lib/pricing";

type Payout = {
  bank_name: string;
  account_holder: string;
  account_number: string;
  branch_code: string;
} | null;

type Ride = {
  id: string;
  origin_address: string;
  destination_address: string;
  departure_time: string;
  price_per_seat_cents: number;
  driver_payout_per_seat_cents: number;
  status: string;
  ride_requests: Array<{ seats_requested: number; status: string }> | null;
};

type Props = {
  totalEarnings: number;
  payout: Payout;
  rides: Ride[];
};

export function EarningsDisplay({ totalEarnings, payout, rides }: Props) {
  const completedRides = rides.filter((r) => r.status === "completed");
  const scheduledRides = rides.filter((r) => r.status === "scheduled");

  let totalTrips = 0;
  completedRides.forEach((ride) => {
    const requests = ride.ride_requests || [];
    const completedRequests = requests.filter((r) => r.status === "completed");
    totalTrips += completedRequests.length;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Earnings</h1>
        <p className="mt-1 text-slate-600">Track your earnings and payouts.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100">
              <BanknoteIcon className="size-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-sm text-slate-500">Total Earnings</p>
              <p className="text-2xl font-bold text-slate-900">{formatRand(totalEarnings)}</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-100">
              <CarIcon className="size-5 text-brand-600" />
            </div>
            <div>
              <p className="text-sm text-slate-500">Completed Trips</p>
              <p className="text-2xl font-bold text-slate-900">{totalTrips}</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-yellow-100">
              <ClockIcon className="size-5 text-yellow-600" />
            </div>
            <div>
              <p className="text-sm text-slate-500">Scheduled Rides</p>
              <p className="text-2xl font-bold text-slate-900">{scheduledRides.length}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Payout Details</h2>
          <Link href="/account/driver" className="text-sm font-medium text-brand-600 hover:text-brand-700">
            Edit
          </Link>
        </div>

        {payout ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-sm text-slate-500">Bank</p>
              <p className="font-medium text-slate-900">{payout.bank_name}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Account Holder</p>
              <p className="font-medium text-slate-900">{payout.account_holder}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Account Number</p>
              <p className="font-medium text-slate-900">****{payout.account_number.slice(-4)}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Branch Code</p>
              <p className="font-medium text-slate-900">{payout.branch_code}</p>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-4 text-center">
            <p className="text-sm text-slate-600">Add your bank details to receive payouts.</p>
            <Link href="/account/driver" className="mt-2 inline-block text-sm font-medium text-brand-600 hover:text-brand-700">
              Add payout details
            </Link>
          </div>
        )}
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-slate-900">Recent Earnings</h2>

        {completedRides.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No completed rides yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {completedRides.slice(0, 10).map((ride) => {
              const requests = ride.ride_requests || [];
              const completedRequests = requests.filter((r) => r.status === "completed");
              const rideEarnings = completedRequests.reduce((sum, r) => sum + ride.driver_payout_per_seat_cents * r.seats_requested, 0);
              const departure = new Date(ride.departure_time);

              return (
                <div key={ride.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100">
                      <CheckIcon className="size-5 text-emerald-600" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-900">{ride.origin_address} to {ride.destination_address}</p>
                      <p className="text-sm text-slate-500">
                        {departure.toLocaleDateString()} | {completedRequests.length} passenger{completedRequests.length !== 1 ? "s" : ""}
                      </p>
                    </div>
                  </div>
                  <p className="font-semibold text-emerald-600">+{formatRand(rideEarnings)}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
