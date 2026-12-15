"use client";

import { useState } from "react";
import Link from "next/link";
import type { DocumentType } from "@/lib/documents/actions";
import { DocumentsSection } from "./sections/documents-section";
import { VehiclesSection } from "./sections/vehicles-section";
import { PayoutSection } from "./sections/payout-section";
import { DriverInfoSection } from "./sections/driver-info-section";
import { RequestsSection } from "./sections/requests-section";
import { CarIcon, PlusIcon, BanknoteIcon, BellIcon, ShieldCheckIcon } from "@/app/_components/icons";

type DocumentInfo = {
  document_type: DocumentType;
  file_name: string;
  uploaded_at: string;
  reviewed_at: string | null;
  rejection_reason: string | null;
};

type Vehicle = {
  id: string;
  make: string;
  model: string;
  year: number;
  colour: string;
  registration_number: string;
  vehicle_type: string;
  seat_count: number;
  is_active: boolean;
};

type Payout = {
  bank_name: string;
  account_holder: string;
  account_number: string;
  branch_code: string;
  account_type: string;
} | null;

type DriverInfo = {
  bio: string | null;
  experience_years: number;
  languages: string[];
  smoking_allowed: boolean;
  pets_allowed: boolean;
  music_allowed: boolean;
} | null;

type Props = {
  firstName: string;
  driverStatus: string;
  documents: DocumentInfo[];
  vehicles: Vehicle[];
  payout: Payout;
  driverInfo: DriverInfo;
  isApproved: boolean;
};

export function DriverDashboard({ firstName, driverStatus, documents, vehicles, payout, driverInfo, isApproved }: Props) {
  const [activeTab, setActiveTab] = useState<"documents" | "vehicles" | "payout" | "info" | "requests">("documents");

  const tabs = [
    { id: "documents" as const, label: "Documents", show: true },
    { id: "vehicles" as const, label: "Vehicles", show: true },
    { id: "payout" as const, label: "Payout", show: true },
    { id: "info" as const, label: "About You", show: true },
    { id: "requests" as const, label: "Requests", show: isApproved },
  ].filter((t) => t.show);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Hi {firstName}</h1>
          <p className="mt-1 text-slate-600">Manage your driver profile.</p>
        </div>
        {isApproved && (
          <Link href="/account/driver/rides/publish" className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
            <PlusIcon className="size-4" />Publish Ride
          </Link>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/account/safety" className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:bg-slate-50">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-100">
            <ShieldCheckIcon className="size-6 text-red-700" />
          </div>
          <div>
            <p className="font-medium text-slate-900">Safety and trusted contacts</p>
            <p className="text-sm text-slate-500">Manage emergency contacts and reports</p>
          </div>
        </Link>
        <Link href="/account/notifications" className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:bg-slate-50">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-100">
            <BellIcon className="size-6 text-brand-600" />
          </div>
          <div>
            <p className="font-medium text-slate-900">Notifications</p>
            <p className="text-sm text-slate-500">Ride updates and messages</p>
          </div>
        </Link>
        {isApproved && (
          <>
            <Link href="/account/driver/rides" className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:bg-slate-50">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-100">
                <CarIcon className="size-6 text-brand-600" />
              </div>
              <div>
                <p className="font-medium text-slate-900">My Rides</p>
                <p className="text-sm text-slate-500">Manage and publish rides</p>
              </div>
            </Link>
            <Link href="/account/driver/earnings" className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:bg-slate-50">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100">
                <BanknoteIcon className="size-6 text-emerald-600" />
              </div>
              <div>
                <p className="font-medium text-slate-900">Earnings</p>
                <p className="text-sm text-slate-500">View your earnings</p>
              </div>
            </Link>
          </>
        )}
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-brand-100 text-brand-700"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
        {activeTab === "documents" && (
          <DocumentsSection documents={documents} driverStatus={driverStatus} />
        )}
        {activeTab === "vehicles" && (
          <VehiclesSection vehicles={vehicles} isApproved={isApproved} />
        )}
        {activeTab === "payout" && (
          <PayoutSection payout={payout} isApproved={isApproved} />
        )}
        {activeTab === "info" && (
          <DriverInfoSection driverInfo={driverInfo} />
        )}
        {activeTab === "requests" && (
          <RequestsSection />
        )}
      </div>
    </div>
  );
}
