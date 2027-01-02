"use server";

import { revalidatePath } from "next/cache";
import { getProfileRole } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";

export type VehicleState = {
  status?: "error" | "success";
  message?: string;
  errors?: Partial<Record<"make" | "model" | "year" | "colour" | "registrationNumber" | "vehicleType" | "seatCount" | "vehiclePhoto", string>>;
};

export type PayoutState = {
  status?: "error" | "success";
  message?: string;
  errors?: Partial<Record<"bankName" | "accountHolder" | "accountNumber" | "branchCode", string>>;
};

export type DriverInfoState = {
  status?: "error" | "success";
  message?: string;
};

export type RequestState = {
  status?: "error" | "success";
  message?: string;
};

export async function getDriverProfile() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return null;

  const [{ data: profile }, { data: documents }, { data: vehicles }, { data: payout }, { data: driverInfo }] = await Promise.all([
    supabase.from("profiles").select("full_name, role, driver_status").eq("id", userId).maybeSingle(),
    supabase.from("driver_documents").select("document_type, file_name, uploaded_at, reviewed_at, rejection_reason").eq("user_id", userId),
    supabase.from("vehicles").select("*").eq("driver_id", userId),
    supabase.from("driver_payouts").select("*").eq("driver_id", userId).maybeSingle(),
    supabase.from("driver_info").select("*").eq("driver_id", userId).maybeSingle(),
  ]);
  if (profile?.role !== "driver") return null;

  return { profile, documents: documents || [], vehicles: vehicles || [], payout, driverInfo };
}

export async function saveVehicle(_prev: VehicleState, formData: FormData): Promise<VehicleState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "You need to be signed in." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "driver") return { status: "error", message: "Only driver accounts can manage vehicles." };

  const vehicleId = formData.get("vehicleId") as string | null;
  const make = (formData.get("make") as string)?.trim();
  const model = (formData.get("model") as string)?.trim();
  const year = parseInt(formData.get("year") as string, 10);
  const colour = (formData.get("colour") as string)?.trim();
  const registrationNumber = (formData.get("registrationNumber") as string)?.trim().toUpperCase();
  const vehicleType = formData.get("vehicleType") as string;
  const seatCount = parseInt(formData.get("seatCount") as string, 10);
  const photoEntry = formData.get("vehiclePhoto");
  const vehiclePhoto = photoEntry instanceof File && photoEntry.size > 0 ? photoEntry : null;

  const errors: VehicleState["errors"] = {};
  if (!make) errors.make = "Enter the vehicle make.";
  if (!model) errors.model = "Enter the vehicle model.";
  if (!year || year < 1990 || year > new Date().getFullYear() + 1) errors.year = "Enter a valid year.";
  if (!colour) errors.colour = "Enter the vehicle colour.";
  if (!registrationNumber || !/^[A-Z0-9]{4,10}$/.test(registrationNumber)) errors.registrationNumber = "Enter a valid registration number.";
  if (!seatCount || seatCount < 2 || seatCount > 8) errors.seatCount = "Enter seats between 2 and 8.";
  if (vehiclePhoto && vehiclePhoto.size > 5 * 1024 * 1024) errors.vehiclePhoto = "Choose a photo smaller than 5MB.";
  if (vehiclePhoto && !["image/jpeg", "image/png", "image/webp"].includes(vehiclePhoto.type)) {
    errors.vehiclePhoto = "Choose a JPEG, PNG, or WebP photo.";
  }
  if (Object.keys(errors).length > 0) return { status: "error", errors };

  let previousPhotoPath: string | null = null;
  if (vehicleId) {
    const { data: existingVehicle, error: existingVehicleError } = await supabase
      .from("vehicles")
      .select("vehicle_photo_path")
      .eq("id", vehicleId)
      .eq("driver_id", userId)
      .maybeSingle();
    if (existingVehicleError) {
      return {
        status: "error",
        message: "Vehicle photo storage is not set up yet. Apply migration 0014_vehicle_photos.sql in Supabase.",
      };
    }
    if (!existingVehicle) return { status: "error", message: "Vehicle not found." };
    previousPhotoPath = existingVehicle.vehicle_photo_path;
  }

  if (!vehiclePhoto && !previousPhotoPath) {
    return { status: "error", errors: { vehiclePhoto: "Upload a clear photo of your car." } };
  }

  let newPhotoPath: string | null = null;
  if (vehiclePhoto) {
    const extensionByType: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };
    newPhotoPath = `${userId}/${Date.now()}.${extensionByType[vehiclePhoto.type]}`;
    const { error: uploadError } = await supabase.storage
      .from("vehicle-photos")
      .upload(newPhotoPath, vehiclePhoto, {
        contentType: vehiclePhoto.type,
        upsert: false,
      });
    if (uploadError) {
      return {
        status: "error",
        message: "Could not upload the car photo. Apply migration 0014_vehicle_photos.sql and try again.",
      };
    }
  }

  const vehicleData = {
    make,
    model,
    year,
    colour,
    registration_number: registrationNumber,
    vehicle_type: vehicleType,
    seat_count: seatCount,
    ...(newPhotoPath ? { vehicle_photo_path: newPhotoPath } : {}),
    updated_at: new Date().toISOString(),
  };
  const { error: saveError } = vehicleId
    ? await supabase
        .from("vehicles")
        .update(vehicleData)
        .eq("id", vehicleId)
        .eq("driver_id", userId)
    : await supabase
        .from("vehicles")
        .insert({ ...vehicleData, driver_id: userId });

  if (saveError) {
    if (newPhotoPath) {
      const { error: cleanupError } = await supabase.storage.from("vehicle-photos").remove([newPhotoPath]);
      if (cleanupError) {
        return { status: "error", message: "Could not save the vehicle or clean up its uploaded photo. Contact support." };
      }
    }
    return { status: "error", message: vehicleId ? "Could not update vehicle. Try again." : "Could not add vehicle. Try again." };
  }

  if (newPhotoPath && previousPhotoPath) {
    const { error: removeError } = await supabase.storage.from("vehicle-photos").remove([previousPhotoPath]);
    if (removeError) {
      return { status: "error", message: "Vehicle saved, but its previous photo could not be removed. Contact support." };
    }
  }

  revalidatePath("/account/driver");
  return { status: "success", message: vehicleId ? "Vehicle updated." : "Vehicle added." };
}

export async function deleteVehicle(vehicleId: string): Promise<VehicleState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "You need to be signed in." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "driver") return { status: "error", message: "Only driver accounts can manage vehicles." };

  const { data: vehicle, error: lookupError } = await supabase
    .from("vehicles")
    .select("vehicle_photo_path")
    .eq("id", vehicleId)
    .eq("driver_id", userId)
    .maybeSingle();
  if (lookupError) return { status: "error", message: "Could not load vehicle details." };
  if (!vehicle) return { status: "error", message: "Vehicle not found." };

  const { error } = await supabase.from("vehicles").delete().eq("id", vehicleId).eq("driver_id", userId);
  if (error) return { status: "error", message: "Could not delete vehicle." };
  if (vehicle.vehicle_photo_path) {
    const { error: photoError } = await supabase.storage.from("vehicle-photos").remove([vehicle.vehicle_photo_path]);
    if (photoError) return { status: "error", message: "Vehicle removed, but its photo could not be deleted. Contact support." };
  }
  revalidatePath("/account/driver");
  return { status: "success", message: "Vehicle removed." };
}

export async function savePayout(_prev: PayoutState, formData: FormData): Promise<PayoutState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "You need to be signed in." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "driver") return { status: "error", message: "Only driver accounts can manage payout details." };

  const bankName = (formData.get("bankName") as string)?.trim();
  const accountHolder = (formData.get("accountHolder") as string)?.trim();
  const accountNumber = (formData.get("accountNumber") as string)?.trim();
  const branchCode = (formData.get("branchCode") as string)?.trim();
  const accountType = (formData.get("accountType") as string) || "cheque";

  const errors: PayoutState["errors"] = {};
  if (!bankName) errors.bankName = "Enter the bank name.";
  if (!accountHolder) errors.accountHolder = "Enter the account holder name.";
  if (!accountNumber) errors.accountNumber = "Enter the account number.";
  if (!branchCode || !/^\d{6}$/.test(branchCode)) errors.branchCode = "Enter a valid 6-digit branch code.";
  if (Object.keys(errors).length > 0) return { status: "error", errors };

  const existing = await supabase.from("driver_payouts").select("id").eq("driver_id", userId).maybeSingle();
  if (existing.data) {
    const { error } = await supabase.from("driver_payouts").update({ bank_name: bankName, account_holder: accountHolder, account_number: accountNumber, branch_code: branchCode, account_type: accountType, updated_at: new Date().toISOString() }).eq("driver_id", userId);
    if (error) return { status: "error", message: "Could not update payout details." };
  } else {
    const { error } = await supabase.from("driver_payouts").insert({ driver_id: userId, bank_name: bankName, account_holder: accountHolder, account_number: accountNumber, branch_code: branchCode, account_type: accountType });
    if (error) return { status: "error", message: "Could not save payout details." };
  }

  revalidatePath("/account/driver");
  return { status: "success", message: "Payout details saved." };
}

export async function saveDriverInfo(_prev: DriverInfoState, formData: FormData): Promise<DriverInfoState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "You need to be signed in." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "driver") return { status: "error", message: "Only driver accounts can update driver information." };

  const bio = (formData.get("bio") as string)?.trim() || null;
  const experienceYears = parseInt(formData.get("experienceYears") as string, 10) || 0;
  const languages = formData.getAll("languages") as string[];
  const smokingAllowed = formData.get("smokingAllowed") === "on";
  const petsAllowed = formData.get("petsAllowed") === "on";
  const musicAllowed = formData.get("musicAllowed") === "on";

  const existing = await supabase.from("driver_info").select("id").eq("driver_id", userId).maybeSingle();
  if (existing.data) {
    const { error } = await supabase.from("driver_info").update({ bio, experience_years: experienceYears, languages, smoking_allowed: smokingAllowed, pets_allowed: petsAllowed, music_allowed: musicAllowed, updated_at: new Date().toISOString() }).eq("driver_id", userId);
    if (error) return { status: "error", message: "Could not update your info." };
  } else {
    const { error } = await supabase.from("driver_info").insert({ driver_id: userId, bio, experience_years: experienceYears, languages, smoking_allowed: smokingAllowed, pets_allowed: petsAllowed, music_allowed: musicAllowed });
    if (error) return { status: "error", message: "Could not save your info." };
  }

  revalidatePath("/account/driver");
  return { status: "success", message: "Your info has been updated." };
}

export async function getRideRequests() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return [];
  const { role, error } = await getProfileRole(supabase, userId);
  if (error) throw new Error("Could not verify your account type.");
  if (role !== "driver") return [];

  const { data } = await supabase.from("ride_requests").select(`id, recurring_series_id, seats_requested, pickup_address, notes, status, created_at, rides!inner(id, origin_address, destination_address, departure_time, driver_id), profiles!rider_id(id, full_name)`).eq("rides.driver_id", userId).eq("status", "pending").order("created_at", { ascending: false });
  return data || [];
}

export async function acceptRequest(requestId: string): Promise<RequestState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "You need to be signed in." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "driver") return { status: "error", message: "Only driver accounts can respond to ride requests." };
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("driver_status")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) return { status: "error", message: "Could not verify your driver status. Try again." };
  if (profile?.driver_status !== "approved") {
    return { status: "error", message: "Only approved drivers can accept new bookings." };
  }

  const { data, error } = await supabase.rpc("respond_to_ride_request", {
    target_request_id: requestId,
    decision: "accept",
  });
  if (error) {
    return {
      status: "error",
      message: error.code === "42501"
        ? "Driver access is suspended or no longer approved. You cannot accept new bookings."
        : "Could not accept request. Refresh and try again.",
    };
  }
  if (data === "series_required") return { status: "error", message: "Review this request from Recurring requests so the entire series is handled together." };
  if (data === "not_found") return { status: "error", message: "Request not found." };
  if (data === "not_your_ride") return { status: "error", message: "Not your ride." };
  if (data === "not_pending") return { status: "error", message: "This request has already been answered." };
  if (data === "ride_closed") return { status: "error", message: "This ride is no longer accepting requests." };
  if (data === "not_enough_seats") return { status: "error", message: "Not enough seats available." };
  if (data !== "accepted") return { status: "error", message: "Could not confirm request acceptance. Refresh and try again." };
  revalidatePath("/account/driver");
  revalidatePath("/account/rides");
  return { status: "success", message: "Request accepted." };
}

export async function rejectRequest(requestId: string): Promise<RequestState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "You need to be signed in." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "driver") return { status: "error", message: "Only driver accounts can respond to ride requests." };

  const { data, error } = await supabase.rpc("respond_to_ride_request", {
    target_request_id: requestId,
    decision: "reject",
  });
  if (error) return { status: "error", message: "Could not reject request. Refresh and try again." };
  if (data === "series_required") return { status: "error", message: "Review this request from Recurring requests so the entire series is handled together." };
  if (data === "not_found") return { status: "error", message: "Request not found." };
  if (data === "not_your_ride") return { status: "error", message: "Not your ride." };
  if (data === "not_pending") return { status: "error", message: "This request has already been answered." };
  if (data === "ride_closed") return { status: "error", message: "This ride is no longer accepting requests." };
  if (data !== "rejected") return { status: "error", message: "Could not confirm request rejection. Refresh and try again." };
  revalidatePath("/account/driver");
  revalidatePath("/account/rides");
  return { status: "success", message: "Request rejected." };
}

export async function respondToRecurringBooking(
  seriesId: string,
  decision: "accept" | "reject",
): Promise<RequestState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "You need to be signed in." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "driver") return { status: "error", message: "Only drivers can respond to recurring requests." };
  if (decision === "accept") {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("driver_status")
      .eq("id", userId)
      .maybeSingle();
    if (profileError) return { status: "error", message: "Could not verify your driver status. Try again." };
    if (profile?.driver_status !== "approved") {
      return { status: "error", message: "Only approved drivers can accept new bookings." };
    }
  }

  const { data, error } = await supabase.rpc("respond_to_recurring_booking", {
    target_series_id: seriesId,
    decision,
  });
  if (error) {
    console.error(`[driver.respondToRecurringBooking] Supabase request failed code=${error.code}`);
    return {
      status: "error",
      message: error.code === "42501"
        ? "Driver access is suspended or no longer approved. You cannot accept new bookings."
        : "Could not update this series. Refresh and try again.",
    };
  }
  if (data === "not_found") return { status: "error", message: "Recurring request not found." };
  if (data === "not_your_series") return { status: "error", message: "This series does not belong to you." };
  if (data === "not_pending") return { status: "error", message: "This series has already been answered." };
  if (data === "ride_closed") return { status: "error", message: "A trip in this series has already departed or closed." };
  if (data === "not_enough_seats") return { status: "error", message: "There are not enough seats for every remaining trip in this series." };

  const expected = decision === "accept" ? "accepted" : "rejected";
  if (data !== expected) return { status: "error", message: "Could not confirm the series response." };
  revalidatePath("/account/driver");
  revalidatePath("/account/driver/recurring-requests");
  revalidatePath("/account/driver/rides");
  revalidatePath("/account/rides");
  return {
    status: "success",
    message: decision === "accept" ? "Recurring series accepted." : "Recurring series declined.",
  };
}
