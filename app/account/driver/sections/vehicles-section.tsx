"use client";

import Image from "next/image";
import { useActionState } from "react";
import { saveVehicle, deleteVehicle, type VehicleState } from "@/lib/driver/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { CarIcon, TrashIcon, PlusIcon } from "@/app/_components/icons";
import { useState } from "react";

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
};

type Props = {
  vehicles: Vehicle[];
  isApproved: boolean;
};

export function VehiclesSection({ vehicles, isApproved }: Props) {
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
            <div key={vehicle.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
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
