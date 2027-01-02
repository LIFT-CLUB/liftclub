"use client";

import Image from "next/image";
import { io } from "next/cache";
import { use, useActionState } from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { saveVehicle, deleteVehicle, type VehicleState } from "@/lib/driver/actions";
import {
  uploadVehicleComplianceDocument,
  type VehicleChecklistItem,
  type VehicleComplianceDocument,
  type VehicleComplianceState,
  type VehicleDocumentType,
} from "@/lib/documents/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { CarIcon, TrashIcon, PlusIcon } from "@/app/_components/icons";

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

type Props = {
  vehicles: Vehicle[];
  complianceAvailable: boolean;
};

export function VehiclesSection({ vehicles, complianceAvailable }: Props) {
  use(io());
  const [showForm, setShowForm] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [state, formAction, isPending] = useActionState(saveVehicle, {});

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Your Vehicles</h2>
          <p className="mt-1 text-sm text-slate-600">Add the car you&apos;ll use for rides.</p>
        </div>
        {!showForm && (
          <button onClick={() => { setShowForm(true); setEditingVehicle(null); }} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700">
            <PlusIcon className="size-4" />Add Vehicle
          </button>
        )}
      </div>

      {state.message && <Alert tone={state.status === "success" ? "success" : "error"}>{state.message}</Alert>}

      {vehicles.length === 0 && !showForm && (
        <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center">
          <CarIcon className="mx-auto size-10 text-slate-400" />
          <p className="mt-3 text-sm text-slate-600">No vehicles added yet.</p>
          <button onClick={() => setShowForm(true)} className="mt-4 text-sm font-medium text-brand-600 hover:text-brand-700">
            Add your first vehicle
          </button>
        </div>
      )}

      {vehicles.length > 0 && !showForm && (
        <div className="space-y-3">
          {vehicles.map((vehicle) => (
            <div key={vehicle.id} className="rounded-2xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  {vehicle.photo_url ? (
                    <Image
                      src={vehicle.photo_url}
                      alt={`${vehicle.colour} ${vehicle.make} ${vehicle.model}`}
                      width={64}
                      height={64}
                      unoptimized
                      className="size-14 rounded-lg border border-slate-200 object-cover"
                    />
                  ) : (
                    <div className="flex size-14 items-center justify-center rounded-lg bg-slate-100">
                      <CarIcon className="size-5 text-slate-600" />
                    </div>
                  )}
                  <div>
                    <p className="font-medium text-slate-900">
                      {vehicle.year} {vehicle.make} {vehicle.model}
                    </p>
                    <p className="text-sm text-slate-500">
                      {vehicle.colour} | {vehicle.registration_number} | {vehicle.seat_count} seats
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => { setEditingVehicle(vehicle); setShowForm(true); }} className="rounded-lg px-3 py-1.5 text-sm font-medium text-brand-600 hover:bg-brand-50">
                    Edit
                  </button>
                  <form action={deleteVehicle.bind(null, vehicle.id) as unknown as string | ((formData: FormData) => void | Promise<void>)}>
                    <button type="submit" className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm text-slate-500 hover:text-red-600">
                      <TrashIcon className="size-4" />
                    </button>
                  </form>
                </div>
              </div>
              <VehicleCompliancePanel
                vehicleId={vehicle.id}
                documents={vehicle.complianceDocuments}
                available={complianceAvailable}
              />
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <VehicleForm
          vehicle={editingVehicle}
          state={state}
          formAction={formAction}
          isPending={isPending}
          onCancel={() => { setShowForm(false); setEditingVehicle(null); }}
        />
      )}
    </div>
  );
}

const checklistItems: Array<{ value: VehicleChecklistItem; label: string }> = [
  { value: "tyres", label: "Tyres" },
  { value: "brakes", label: "Brakes" },
  { value: "lights", label: "Lights" },
  { value: "seatbelts", label: "Seatbelts" },
];

function VehicleCompliancePanel({
  vehicleId,
  documents,
  available,
}: {
  vehicleId: string;
  documents: VehicleComplianceDocument[];
  available: boolean;
}) {
  const router = useRouter();
  const [state, action, isPending] = useActionState(
    uploadVehicleComplianceDocument.bind(null, vehicleId),
    {},
  );
  const certificate = documents.find(
    (document) => document.document_type === "roadworthy_certificate" && !document.checklist_item,
  );
  const currentChecklistCount = checklistItems.filter((item) =>
    isCurrentDocument(documents.find(
      (document) => document.document_type === "roadworthy_certificate" && document.checklist_item === item.value,
    )),
  ).length;

  useEffect(() => {
    if (state.status === "success") router.refresh();
  }, [router, state.status]);

  if (!available) {
    return (
      <section className="mt-5 border-t border-slate-200 pt-5">
        <h3 className="font-semibold text-slate-900">Roadworthiness &amp; vehicle documents</h3>
        <p role="status" className="mt-2 text-sm text-amber-800">
          Uploads are disabled until the vehicle-compliance database update is applied.
        </p>
      </section>
    );
  }

  return (
    <section className="mt-5 border-t border-slate-200 pt-5">
      <h3 className="font-semibold text-slate-900">Roadworthiness &amp; vehicle documents</h3>
      <p className="mt-1 text-sm text-slate-600">
        Admin approval is required before this car can be used for rides. Upload either a roadworthy certificate issued within 12 months or all four checklist photos below; checklist photos expire after 30 days.
      </p>
      {state.message && <Alert tone={state.status === "success" ? "success" : "error"}>{state.message}</Alert>}

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <ComplianceDocumentRow
          vehicleId={vehicleId}
          documentType="vehicle_registration"
          title="Vehicle registration"
          requiresRegistrationType
          documents={documents}
          action={action}
          state={state}
          isPending={isPending}
        />
        <ComplianceDocumentRow
          vehicleId={vehicleId}
          documentType="licence_disc"
          title="Current licence disc"
          dateField="expiresOn"
          documents={documents}
          action={action}
          state={state}
          isPending={isPending}
        />
        <ComplianceDocumentRow
          vehicleId={vehicleId}
          documentType="insurance"
          title="Insurance proof"
          description="Insurance-document requirements are pending legal review; this upload request is not legal advice."
          dateField="expiresOn"
          documents={documents}
          action={action}
          state={state}
          isPending={isPending}
        />
        <ComplianceDocumentRow
          vehicleId={vehicleId}
          documentType="roadworthy_certificate"
          title="Roadworthy certificate"
          description={isCurrentDocument(certificate)
            ? "Current and approved."
            : `${currentChecklistCount}/4 checklist photos currently approved.`}
          dateField="documentDate"
          documents={documents}
          action={action}
          state={state}
          isPending={isPending}
        />
      </div>

      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <h4 className="text-sm font-semibold text-slate-800">Or complete the timestamped safety checklist</h4>
        <p className="mt-1 text-xs text-slate-500">Upload a clear photo for each item. The server records when each photo is submitted.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {checklistItems.map((item) => (
            <ComplianceDocumentRow
              key={item.value}
              vehicleId={vehicleId}
              documentType="roadworthy_certificate"
              checklistItem={item.value}
              title={item.label}
              documents={documents}
              action={action}
              state={state}
              isPending={isPending}
            />
          ))}
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">
        Riders can compare the listed vehicle and registration plate before boarding. Never enter a car whose details do not match the booking.
      </p>
    </section>
  );
}

function isCurrentDocument(document?: VehicleComplianceDocument): boolean {
  if (!document?.reviewed_at || document.rejection_reason) return false;
  const today = new Date().toISOString().slice(0, 10);
  if (document.document_type === "vehicle_registration") return true;
  if (document.document_type === "licence_disc" || document.document_type === "insurance") {
    return Boolean(document.expires_on && document.expires_on >= today);
  }
  if (document.checklist_item) {
    return Boolean(document.checked_at && Date.now() - new Date(document.checked_at).getTime() <= 30 * 24 * 60 * 60 * 1000);
  }
  if (!document.document_date) return false;
  const earliest = new Date();
  earliest.setUTCMonth(earliest.getUTCMonth() - 12);
  return document.document_date >= earliest.toISOString().slice(0, 10) && document.document_date <= today;
}

function ComplianceDocumentRow({
  vehicleId,
  documentType,
  checklistItem,
  title,
  description,
  dateField,
  requiresRegistrationType,
  documents,
  action,
  state,
  isPending,
}: {
  vehicleId: string;
  documentType: VehicleDocumentType;
  checklistItem?: VehicleChecklistItem;
  title: string;
  description?: string;
  dateField?: "documentDate" | "expiresOn";
  requiresRegistrationType?: boolean;
  documents: VehicleComplianceDocument[];
  action: (payload: FormData) => void;
  state: VehicleComplianceState;
  isPending: boolean;
}) {
  const existing = documents.find(
    (document) => document.document_type === documentType && document.checklist_item === (checklistItem ?? null),
  );
  const isCurrent = isCurrentDocument(existing);
  const isWaiting = Boolean(existing?.uploaded_at && !existing.reviewed_at && !existing.rejection_reason && !existing.review_note);
  const status = existing?.rejection_reason
    ? `Rejected: ${existing.rejection_reason}`
    : existing?.review_note
      ? `Clearer replacement requested: ${existing.review_note}`
    : isCurrent
      ? "Approved"
      : isWaiting
        ? "Waiting for administrator review"
        : existing?.reviewed_at
          ? "Expired — upload a current document"
          : "Not uploaded";
  const inputId = `${vehicleId}-${documentType}-${checklistItem ?? "document"}-${dateField ?? "file"}`;

  return (
    <div className="rounded-xl border border-slate-200 bg-white/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h5 className="text-sm font-semibold text-slate-800">{title}</h5>
        <span className={`text-xs font-medium ${isCurrent ? "text-emerald-700" : existing?.rejection_reason ? "text-red-700" : "text-amber-700"}`}>
          {status}
        </span>
      </div>
      {description && <p className="mt-1 text-xs text-slate-500">{description}</p>}
      {existing?.registration_document_type && (
        <p className="mt-1 text-xs text-slate-600">
          Format: {existing.registration_document_type === "green_book" ? "Green Book" : "Smart Card"}
        </p>
      )}
      {existing?.file_name && <p className="mt-1 truncate text-xs text-slate-500">{existing.file_name}</p>}
      {existing?.expires_on && <p className="mt-1 text-xs text-slate-500">Expires {existing.expires_on}</p>}
      {existing?.checked_at && <p className="mt-1 text-xs text-slate-500">Checklist photo submitted {new Date(existing.checked_at).toLocaleDateString()}</p>}
      {!isCurrent && !isWaiting && (
        <form action={action} className="mt-3 space-y-2">
          <input type="hidden" name="documentType" value={documentType} />
          {checklistItem && <input type="hidden" name="checklistItem" value={checklistItem} />}
          {requiresRegistrationType && (
            <label className="block text-xs font-medium text-slate-600" htmlFor={`${inputId}-registration-type`}>
              Registration certificate format
              <select
                id={`${inputId}-registration-type`}
                name="registrationDocumentType"
                defaultValue={existing?.registration_document_type ?? ""}
                required
                className="mt-1 block w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
              >
                <option value="" disabled>Select a format</option>
                <option value="green_book">Green Book (older registration certificate)</option>
                <option value="smart_card">Smart Card (newer registration certificate)</option>
              </select>
            </label>
          )}
          {dateField === "documentDate" && (
            <label className="block text-xs font-medium text-slate-600" htmlFor={`${inputId}-date`}>
              Date issued
              <input
                id={`${inputId}-date`}
                type="date"
                name="documentDate"
                required
                max={new Date().toISOString().slice(0, 10)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
              />
            </label>
          )}
          {dateField === "expiresOn" && (
            <label className="block text-xs font-medium text-slate-600" htmlFor={`${inputId}-expiry`}>
              Expiry date
              <input
                id={`${inputId}-expiry`}
                type="date"
                name="expiresOn"
                required
                min={new Date().toISOString().slice(0, 10)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
              />
            </label>
          )}
          <p className="text-xs text-slate-500">
            Use a sharp, well-lit image of the whole document. Keep every edge and detail visible; avoid blur, glare, shadows and cut-off text.
          </p>
          {requiresRegistrationType && state.errors?.registrationType && (
            <p className="text-xs text-red-700">{state.errors.registrationType}</p>
          )}
          <input
            id={`${inputId}-file`}
            type="file"
            name="file"
            required
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="block w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-white file:px-2 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700 file:ring-1 file:ring-slate-300"
          />
          {state.errors?.file && <p className="text-xs text-red-700">{state.errors.file}</p>}
          {state.errors?.documentDate && <p className="text-xs text-red-700">{state.errors.documentDate}</p>}
          {state.errors?.expiresOn && <p className="text-xs text-red-700">{state.errors.expiresOn}</p>}
          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {isPending ? "Uploading..." : existing ? "Replace document" : "Upload for review"}
          </button>
        </form>
      )}
    </div>
  );
}

type VehicleFormProps = {
  vehicle: Vehicle | null;
  state: VehicleState;
  formAction: (payload: FormData) => void;
  isPending: boolean;
  onCancel: () => void;
};

function VehicleForm({ vehicle, state, formAction, isPending, onCancel }: VehicleFormProps) {
  return (
    <form action={formAction} className="space-y-4 rounded-2xl border border-slate-200 p-5">
      <h3 className="font-medium text-slate-900">{vehicle ? "Edit Vehicle" : "Add Vehicle"}</h3>
      <input type="hidden" name="vehicleId" value={vehicle?.id || ""} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="make" className="block text-sm font-medium text-slate-700">Make</label>
          <input type="text" id="make" name="make" defaultValue={vehicle?.make || ""} required className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100" placeholder="Toyota" />
          {state.errors?.make && <p className="mt-1 text-sm text-red-600">{state.errors.make}</p>}
        </div>

        <div>
          <label htmlFor="model" className="block text-sm font-medium text-slate-700">Model</label>
          <input type="text" id="model" name="model" defaultValue={vehicle?.model || ""} required className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100" placeholder="Corolla" />
          {state.errors?.model && <p className="mt-1 text-sm text-red-600">{state.errors.model}</p>}
        </div>

        <div>
          <label htmlFor="year" className="block text-sm font-medium text-slate-700">Year</label>
          <input type="number" id="year" name="year" defaultValue={vehicle?.year || ""} required min="1990" max={new Date().getFullYear() + 1} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100" placeholder="2020" />
          {state.errors?.year && <p className="mt-1 text-sm text-red-600">{state.errors.year}</p>}
        </div>

        <div>
          <label htmlFor="colour" className="block text-sm font-medium text-slate-700">Colour</label>
          <input type="text" id="colour" name="colour" defaultValue={vehicle?.colour || ""} required className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100" placeholder="White" />
          {state.errors?.colour && <p className="mt-1 text-sm text-red-600">{state.errors.colour}</p>}
        </div>

        <div>
          <label htmlFor="registrationNumber" className="block text-sm font-medium text-slate-700">Registration Number</label>
          <input type="text" id="registrationNumber" name="registrationNumber" defaultValue={vehicle?.registration_number || ""} required maxLength={10} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-brand-500 focus:ring-2 focus:ring-brand-100" placeholder="CA123456" />
          {state.errors?.registrationNumber && <p className="mt-1 text-sm text-red-600">{state.errors.registrationNumber}</p>}
        </div>

        <div>
          <label htmlFor="vehicleType" className="block text-sm font-medium text-slate-700">Vehicle Type</label>
          <select id="vehicleType" name="vehicleType" defaultValue={vehicle?.vehicle_type || "sedan"} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100">
            <option value="sedan">Sedan</option>
            <option value="hatchback">Hatchback</option>
            <option value="suv">SUV</option>
            <option value="minibus">Minibus</option>
            <option value="other">Other</option>
          </select>
        </div>

        <div>
          <label htmlFor="seatCount" className="block text-sm font-medium text-slate-700">Available Seats</label>
          <input type="number" id="seatCount" name="seatCount" defaultValue={vehicle?.seat_count || 4} required min="2" max="8" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
          {state.errors?.seatCount && <p className="mt-1 text-sm text-red-600">{state.errors.seatCount}</p>}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <label htmlFor="vehiclePhoto" className="block text-sm font-medium text-slate-700">
          Car photo {!vehicle?.vehicle_photo_path && <span className="text-red-600">(required)</span>}
        </label>
        <p className="mt-1 text-xs text-slate-500">
          Add a clear photo of the outside of your car. JPEG, PNG, or WebP; maximum 5MB.
        </p>
        {vehicle?.photo_url && (
          <Image
            src={vehicle.photo_url}
            alt={`Current photo of ${vehicle.make} ${vehicle.model}`}
            width={160}
            height={120}
            unoptimized
            className="mt-3 h-24 w-32 rounded-lg border border-slate-200 object-cover"
          />
        )}
        <input
          type="file"
          id="vehiclePhoto"
          name="vehiclePhoto"
          accept="image/jpeg,image/png,image/webp"
          required={!vehicle?.vehicle_photo_path}
          className="mt-3 block w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:text-sm file:font-semibold file:text-slate-700 file:shadow-sm file:ring-1 file:ring-slate-300 hover:file:bg-slate-100"
        />
        {state.errors?.vehiclePhoto && (
          <p className="mt-1 text-sm text-red-600">{state.errors.vehiclePhoto}</p>
        )}
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onCancel} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Cancel</button>
        <button type="submit" disabled={isPending} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50">{vehicle ? "Update" : "Add"} Vehicle</button>
      </div>
    </form>
  );
}
