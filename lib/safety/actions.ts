"use server";

import { revalidatePath } from "next/cache";
import { normalisePhone } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/server";

export type TrustedContact = {
  id: string;
  name: string;
  phone: string;
};

export type SafetyActionState = {
  status?: "error" | "success";
  message?: string;
  errors?: Partial<Record<"name" | "phone" | "description", string>>;
};

export type SafetyIncident = {
  id: string;
  ride_id: string | null;
  booking_id: string | null;
  category: string;
  description: string;
  status: string;
  created_at: string;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INCIDENT_CATEGORIES = ["sos", "safety_concern", "harassment", "vehicle_issue", "other"] as const;

export async function getTrustedContacts(): Promise<TrustedContact[]> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return [];

  const { data, error } = await supabase
    .from("trusted_contacts")
    .select("id, name, phone")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) throw new Error("Could not load trusted contacts.");
  return data ?? [];
}

export async function getMySafetyIncidents(): Promise<SafetyIncident[]> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return [];

  const { data, error } = await supabase
    .from("incident_reports")
    .select("id, ride_id, booking_id, category, description, status, created_at")
    .eq("reporter_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw new Error("Could not load your safety reports.");
  return data ?? [];
}

export async function addTrustedContact(
  _previousState: SafetyActionState,
  formData: FormData
): Promise<SafetyActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const phone = normalisePhone(String(formData.get("phone") ?? "").trim());

  const errors: SafetyActionState["errors"] = {};
  if (!name) errors.name = "Enter your contact's name.";
  else if (name.length > 80) errors.name = "Use 80 characters or fewer.";
  if (!phone) errors.phone = "Enter a South African mobile number, like 082 123 4567.";
  if (Object.keys(errors).length > 0) return { status: "error", errors };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to manage trusted contacts." };

  const { error } = await supabase.from("trusted_contacts").insert({ user_id: userId, name, phone });
  if (error?.code === "23505") {
    return { status: "error", message: "That phone number is already in your trusted contacts." };
  }
  if (error) return { status: "error", message: "Could not save this contact. Try again." };

  revalidateSafetyPages();
  return { status: "success", message: "Trusted contact saved." };
}

export async function removeTrustedContact(
  previousState: SafetyActionState,
  formData: FormData
): Promise<SafetyActionState> {
  if (previousState.status === "success") return previousState;

  const contactId = String(formData.get("contactId") ?? "");
  if (!UUID_PATTERN.test(contactId)) return { status: "error", message: "Invalid contact." };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to manage trusted contacts." };

  const { error, count } = await supabase
    .from("trusted_contacts")
    .delete({ count: "exact" })
    .eq("id", contactId)
    .eq("user_id", userId);

  if (error) return { status: "error", message: "Could not remove this contact. Try again." };
  if (!count) return { status: "error", message: "Contact not found." };

  revalidateSafetyPages();
  return { status: "success", message: "Trusted contact removed." };
}

export async function reportSafetyIncident(
  _previousState: SafetyActionState,
  formData: FormData
): Promise<SafetyActionState> {
  const category = String(formData.get("category") ?? "");
  const description = String(formData.get("description") ?? "").trim();
  const rideIdValue = String(formData.get("rideId") ?? "");
  const bookingIdValue = String(formData.get("bookingId") ?? "");
  const rideId = rideIdValue || null;
  const bookingId = bookingIdValue || null;

  if (!INCIDENT_CATEGORIES.includes(category as (typeof INCIDENT_CATEGORIES)[number])) {
    return { status: "error", message: "Choose a valid report type." };
  }
  if (rideId && !UUID_PATTERN.test(rideId)) return { status: "error", message: "Invalid ride." };
  if (bookingId && !UUID_PATTERN.test(bookingId)) return { status: "error", message: "Invalid booking." };
  if (!description) return { status: "error", errors: { description: "Describe what happened." } };
  if (description.length > 2000) {
    return { status: "error", errors: { description: "Use 2,000 characters or fewer." } };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to send a safety report." };

  const { error } = await supabase.from("incident_reports").insert({
    reporter_id: userId,
    ride_id: rideId,
    booking_id: bookingId,
    category,
    description,
  });
  if (error) return { status: "error", message: "Could not submit the safety report. Try again." };

  revalidateSafetyPages();
  if (category === "vehicle_issue" && (rideId || bookingId)) {
    revalidatePath("/account/driver");
    revalidatePath("/account/driver/rides/publish");
    return {
      status: "success",
      message: "Your report was sent to LiftClub administrators. The vehicle is paused until its safety documents are reviewed.",
    };
  }
  return { status: "success", message: "Your report was sent to LiftClub administrators." };
}

export async function submitUserComplaint(
  _previousState: SafetyActionState,
  formData: FormData
): Promise<SafetyActionState> {
  const description = String(formData.get("description") ?? "").trim();
  if (!description) {
    return { status: "error", errors: { description: "Describe your complaint." } };
  }
  if (description.length > 2000) {
    return { status: "error", errors: { description: "Use 2,000 characters or fewer." } };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) {
    return { status: "error", message: "Sign in to submit a complaint." };
  }

  const { error } = await supabase.rpc("submit_user_complaint", {
    complaint_message: description,
  });
  if (error) {
    return {
      status: "error",
      message: error.code === "42501"
        ? "Only customer and driver accounts can submit a complaint."
        : "Could not submit your complaint. Try again.",
    };
  }

  revalidateSafetyPages();
  return { status: "success", message: "Your complaint was sent to LiftClub administrators." };
}

function revalidateSafetyPages() {
  revalidatePath("/account/safety");
  revalidatePath("/admin/incidents");
  revalidatePath("/account/rides/[id]", "page");
  revalidatePath("/account/driver/rides/[id]", "page");
}
