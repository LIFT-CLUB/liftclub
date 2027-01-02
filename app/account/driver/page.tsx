import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAppAdminStatus } from "@/lib/auth/access";
import { DriverDashboard } from "./driver-dashboard";

export const metadata: Metadata = {
  title: "Driver Dashboard | LiftClub",
};

export default function DriverPage() {
  return (
    <main id="main" className="flex-1 bg-slate-50">
      <div className="mx-auto max-w-5xl px-4 py-4 sm:px-8 sm:py-8">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-white" />}>
          <DriverContent />
        </Suspense>
      </div>
    </main>
  );
}

async function DriverContent() {
  await io();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    redirect("/sign-in?next=/account/driver");
  }

  const { data: profile } = await supabase.from("profiles").select("full_name, role, driver_status").eq("id", userId).maybeSingle();

  if (profile?.role !== "driver") {
    redirect("/account");
  }
  const { isAdmin: isAppAdmin, error: adminError } = await getAppAdminStatus(supabase);
  if (adminError) throw new Error("Could not verify administrator access.");

  const [
    { data: documents, error: documentsError },
    { data: vehicles, error: vehiclesError },
    { data: payout },
    { data: driverInfo },
    { data: vehicleComplianceDocuments, error: vehicleComplianceError },
  ] = await Promise.all([
    supabase.from("driver_documents").select("document_type, file_path, file_name, mime_type, uploaded_at, reviewed_at, rejection_reason, review_note").eq("user_id", userId),
    supabase.from("vehicles").select("*").eq("driver_id", userId),
    supabase.from("driver_payouts").select("*").eq("driver_id", userId).maybeSingle(),
    supabase.from("driver_info").select("*").eq("driver_id", userId).maybeSingle(),
    supabase
      .from("driver_documents")
      .select("id, vehicle_id, document_type, file_name, uploaded_at, reviewed_at, rejection_reason, review_note, registration_document_type, document_date, expires_on, checklist_item, checked_at")
      .eq("user_id", userId)
      .not("vehicle_id", "is", null),
  ]);
  const vehicleComplianceSchemaMissing = Boolean(
    vehicleComplianceError && isMissingVehicleComplianceSchema(vehicleComplianceError),
  );
  if (
    documentsError
    || vehiclesError
    || (vehicleComplianceError && !vehicleComplianceSchemaMissing)
  ) {
    throw new Error("Could not load your driver documents and vehicles.");
  }

  const profilePhoto = documents?.find(
    (document) => document.document_type === "profile_photo" && document.mime_type.startsWith("image/"),
  );
  let driverPhotoUrl: string | null = null;
  if (profilePhoto) {
    const { data: photo, error: photoError } = await supabase.storage
      .from("driver-documents")
      .createSignedUrl(profilePhoto.file_path, 3600);
    if (photoError) throw new Error("Could not load your driver profile photo.");
    driverPhotoUrl = photo.signedUrl;
  }

  const complianceByVehicle = new Map<string, NonNullable<typeof vehicleComplianceDocuments>>();
  for (const document of vehicleComplianceDocuments ?? []) {
    if (!document.vehicle_id) continue;
    const docs = complianceByVehicle.get(document.vehicle_id) ?? [];
    docs.push(document);
    complianceByVehicle.set(document.vehicle_id, docs);
  }

  const vehiclesWithPhotos = await Promise.all(
    (vehicles ?? []).map(async (vehicle) => {
      const complianceDocuments = complianceByVehicle.get(vehicle.id) ?? [];
      if (!vehicle.vehicle_photo_path) return { ...vehicle, photo_url: null, complianceDocuments };
      const { data: photo, error: photoError } = await supabase.storage
        .from("vehicle-photos")
        .createSignedUrl(vehicle.vehicle_photo_path, 3600);
      if (photoError) throw new Error("Could not load a vehicle photo.");
      return { ...vehicle, photo_url: photo.signedUrl, complianceDocuments };
    }),
  );

  const firstName = profile?.full_name?.split(" ")[0] || "there";
  const isApproved = profile?.driver_status === "approved";

  return (
    <DriverDashboard
      firstName={firstName}
      driverStatus={profile?.driver_status || "not_submitted"}
      documents={documents || []}
      vehicles={vehiclesWithPhotos}
      payout={payout}
      driverInfo={driverInfo}
      isApproved={isApproved}
      isAppAdmin={isAppAdmin}
      driverPhotoUrl={driverPhotoUrl}
      vehicleComplianceAvailable={!vehicleComplianceSchemaMissing}
    />
  );
}

function isMissingVehicleComplianceSchema(error: { code: string; message: string }): boolean {
  const message = error.message.toLowerCase();
  const referencesComplianceColumn = [
    "vehicle_id",
    "document_date",
    "expires_on",
    "checklist_item",
    "checked_at",
  ].some((column) => message.includes(column));

  return referencesComplianceColumn
    && (
      error.code === "42703"
      || error.code === "PGRST204"
      || message.includes("schema cache")
    );
}
