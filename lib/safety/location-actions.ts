"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type EmergencyLocationShare = {
  share_token: string;
  location_updated_at: string;
};

export type EmergencyLocationView = {
  latitude: number | null;
  longitude: number | null;
  is_active: boolean;
  location_updated_at: string;
};

export type EmergencyLocationActionState = {
  status?: "error" | "success";
  message?: string;
  shareToken?: string;
  updatedAt?: string;
};

export async function getMyEmergencyLocationShare(): Promise<EmergencyLocationShare | null> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) throw new Error("Sign in to manage emergency location sharing.");

  const { data, error } = await supabase.rpc("get_my_active_emergency_location_share");

  if (error) throw new Error("Could not load emergency location sharing status.");
  if (!Array.isArray(data)) return null;
  return data[0] ?? null;
}

export async function startEmergencyLocationShare(
  latitude: number,
  longitude: number,
): Promise<EmergencyLocationActionState> {
  if (!isValidCoordinates(latitude, longitude)) {
    return { status: "error", message: "Your location could not be validated. Try again." };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) {
    return { status: "error", message: "Sign in to share your emergency location." };
  }

  const { data, error } = await supabase.rpc("start_emergency_location_share", {
    initial_latitude: latitude,
    initial_longitude: longitude,
  });
  if (error || typeof data !== "string" || !UUID_PATTERN.test(data)) {
    return { status: "error", message: "Could not start location sharing. Try again." };
  }

  revalidateEmergencyLocationPages();
  return {
    status: "success",
    message: "Live emergency location sharing is active.",
    shareToken: data,
    updatedAt: new Date().toISOString(),
  };
}

export async function updateEmergencyLocation(
  shareToken: string,
  latitude: number,
  longitude: number,
): Promise<EmergencyLocationActionState> {
  if (!UUID_PATTERN.test(shareToken) || !isValidCoordinates(latitude, longitude)) {
    return { status: "error", message: "The location update is invalid." };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) {
    return { status: "error", message: "Sign in to update your emergency location." };
  }

  const { data, error } = await supabase.rpc("update_emergency_location_share", {
    target_share_token: shareToken,
    next_latitude: latitude,
    next_longitude: longitude,
  });
  if (error) return { status: "error", message: "Could not update your live location." };
  if (typeof data !== "string") {
    return { status: "error", message: "This location share is no longer active." };
  }

  return { status: "success", updatedAt: data };
}

export async function stopEmergencyLocationShare(): Promise<EmergencyLocationActionState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) {
    return { status: "error", message: "Sign in to stop emergency location sharing." };
  }

  const { data, error } = await supabase.rpc("stop_emergency_location_share");
  if (error) return { status: "error", message: "Could not stop location sharing. Try again." };
  if (data !== true) {
    return { status: "error", message: "There is no active location share to stop." };
  }

  revalidateEmergencyLocationPages();
  return { status: "success", message: "Emergency location sharing has stopped." };
}

export async function getEmergencyLocationByToken(
  token: string,
): Promise<EmergencyLocationView | null> {
  if (!UUID_PATTERN.test(token)) return null;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_emergency_location_by_token", {
    target_share_token: token,
  });
  if (error) throw new Error("Could not load this emergency location share.");
  if (!Array.isArray(data)) return null;
  return data[0] ?? null;
}

function isValidCoordinates(latitude: number, longitude: number) {
  return Number.isFinite(latitude)
    && Number.isFinite(longitude)
    && latitude >= -90
    && latitude <= 90
    && longitude >= -180
    && longitude <= 180;
}

function revalidateEmergencyLocationPages() {
  revalidatePath("/account/safety");
  revalidatePath("/admin/emergency-locations");
}
