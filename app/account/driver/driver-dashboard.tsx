"use client";

import { useState } from "react";
import Link from "next/link";
import type { ReactNode } from "react";
import Image from "next/image";
import type { DocumentType, VehicleComplianceDocument } from "@/lib/documents/actions";
import { DashboardHeader } from "../_components/dashboard-header";
import { DocumentsSection } from "./sections/documents-section";
import { VehiclesSection } from "./sections/vehicles-section";
import { PayoutSection } from "./sections/payout-section";
import { DriverInfoSection } from "./sections/driver-info-section";
import { RequestsSection } from "./sections/requests-section";
import {
  BanknoteIcon,
  CarIcon,
  ClockIcon,
  FileIcon,
  PlusIcon,
  UserIcon,
} from "@/app/_components/icons";

type DocumentInfo = {
  document_type: DocumentType;
  file_name: string;
  uploaded_at: string;
  reviewed_at: string | null;
  rejection_reason: string | null;
  review_note: string | null;
  file_path: string;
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
  vehicle_photo_path: string | null;
  photo_url: string | null;
  complianceDocuments: VehicleComplianceDocument[];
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
  isAppAdmin: boolean;
  driverPhotoUrl: string | null;
  vehicleComplianceAvailable: boolean;
};

type DashboardTab = "documents" | "vehicles" | "payout" | "info" | "requests";

export function DriverDashboard({
  firstName,
  driverStatus,
  documents,
  vehicles,
  payout,
  driverInfo,
  isApproved,
  isAppAdmin,
  driverPhotoUrl,
  vehicleComplianceAvailable,
}: Props) {
  const [activeTab, setActiveTab] = useState<DashboardTab>("documents");

  const tabs = [
    { id: "documents" as const, label: "Documents", show: true },
    { id: "vehicles" as const, label: "Vehicles", show: true },
    { id: "payout" as const, label: "Payout", show: true },
    { id: "info" as const, label: "About You", show: true },
    { id: "requests" as const, label: "Requests", show: isApproved },
  ].filter((t) => t.show);
  const actions: {
    title: string;
    description: string;
    icon: ReactNode;
    href?: string;
    tab?: DashboardTab;
    tone: string;
  }[] = isApproved
    ? [
        {
          title: "Publish a ride",
          description: "Offer seats on your route",
          icon: <PlusIcon className="size-6" />,
          href: "/account/driver/rides/publish",
          tone: "bg-brand-100 text-brand-700 group-hover:bg-brand-600 group-hover:text-white",
        },
        {
          title: "My rides",
          description: "Manage your scheduled trips",
          icon: <CarIcon className="size-6" />,
          href: "/account/driver/rides",
          tone: "bg-emerald-100 text-emerald-700 group-hover:bg-emerald-700 group-hover:text-white",
        },
        {
          title: "Earnings",
          description: "Review your ride income",
          icon: <BanknoteIcon className="size-6" />,
          href: "/account/driver/earnings",
          tone: "bg-amber-100 text-amber-700 group-hover:bg-amber-500 group-hover:text-white",
        },
        {
          title: "Recurring requests",
          description: "Review standing-seat series",
          icon: <ClockIcon className="size-6" />,
          href: "/account/driver/recurring-requests",
          tone: "bg-violet-100 text-violet-700 group-hover:bg-violet-600 group-hover:text-white",
        },
      ]
    : [
        {
          title: "Your documents",
          description: "Add the documents needed to drive",
          icon: <FileIcon className="size-6" />,
          tab: "documents",
          tone: "bg-brand-100 text-brand-700 group-hover:bg-brand-600 group-hover:text-white",
        },
        {
          title: "Your vehicle",
          description: "Add or update your car details",
          icon: <CarIcon className="size-6" />,
          tab: "vehicles",
          tone: "bg-emerald-100 text-emerald-700 group-hover:bg-emerald-700 group-hover:text-white",
        },
        {
          title: "Driver profile",
          description: "Tell passengers a little about you",
          icon: <UserIcon className="size-6" />,
          tab: "info",
          tone: "bg-violet-100 text-violet-700 group-hover:bg-violet-600 group-hover:text-white",
        },
      ];

  return (
    <>
      <DashboardHeader role="driver" driverApproved={isApproved} isAppAdmin={isAppAdmin} />
      <div className="space-y-6">
        {!vehicleComplianceAvailable && (
          <div
            role="status"
            className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            Vehicle compliance uploads are unavailable until the database update is applied. Your other driver profile sections remain available.
          </div>
        )}
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">
            Driver dashboard
          </p>
          <div className="mt-1 flex items-center gap-3">
            {driverPhotoUrl && (
              <Image
                src={driverPhotoUrl}
                alt="Your driver profile photo"
                width={52}
                height={52}
                unoptimized
                className="size-13 rounded-full border-2 border-white object-cover shadow-sm"
              />
            )}
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Hi {firstName}
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600 sm:text-base">
            {isApproved ? "Ready for your next trip?" : "Get your driver profile ready to go."}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
          {actions.map((action) => {
            const content = (
              <>
                <span className={`grid size-12 shrink-0 place-items-center rounded-2xl transition ${action.tone}`}>
                  {action.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-slate-900">{action.title}</span>
                  <span className="mt-1 block text-sm text-slate-500">{action.description}</span>
                </span>
                <span aria-hidden="true" className="text-xl text-slate-400 transition group-hover:translate-x-1 group-hover:text-brand-600">
                  →
                </span>
              </>
            );
            const className =
              "group flex min-h-24 items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:min-h-36 sm:flex-col sm:items-start sm:justify-between sm:p-5";

            if (action.href) {
              return (
                <Link key={action.title} href={action.href} className={className}>
                  {content}
                </Link>
              );
            }

            return (
              <button
                key={action.title}
                type="button"
                className={className}
                onClick={() => {
                  if (action.tab) setActiveTab(action.tab);
                  document.getElementById("driver-profile")?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  });
                }}
              >
                {content}
              </button>
            );
          })}
        </div>

        <section id="driver-profile" className="scroll-mt-4 space-y-4">
          <div className="flex items-center justify-between">
        <div>
              <h2 className="text-lg font-bold text-slate-900">Driver profile</h2>
              <p className="mt-1 text-sm text-slate-600">Manage your details and trip settings.</p>
        </div>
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
          <VehiclesSection
            vehicles={vehicles}
            complianceAvailable={vehicleComplianceAvailable}
          />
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
        </section>
      </div>
    </>
  );
}
