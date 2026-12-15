"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type BookingMessage = {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

export type UserNotification = {
  id: string;
  notification_type: string;
  title: string;
  body: string;
  booking_id: string | null;
  ride_id: string | null;
  read_at: string | null;
  created_at: string;
};

export type CommunicationState = {
  status?: "error" | "success";
  message?: string;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function getBookingMessages(bookingId: string): Promise<BookingMessage[]> {
  if (!UUID_PATTERN.test(bookingId)) throw new Error("Invalid booking.");

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) throw new Error("Sign in to view booking messages.");

  const { data: isParticipant, error: participantError } = await supabase.rpc("is_booking_participant", {
    target_booking_id: bookingId,
  });
  if (participantError) throw new Error("Could not verify access to this conversation.");
  if (!isParticipant) throw new Error("Conversation not found.");

  const { data, error } = await supabase
    .from("booking_messages")
    .select("id, sender_id, body, created_at")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw new Error("Could not load booking messages.");
  return (data ?? []).reverse();
}

export async function sendBookingMessage(
  bookingId: string,
  body: string
): Promise<CommunicationState> {
  const message = body.trim();
  if (!UUID_PATTERN.test(bookingId)) return { status: "error", message: "Invalid booking." };
  if (!message) return { status: "error", message: "Write a message before sending." };
  if (message.length > 1000) return { status: "error", message: "Messages must be 1,000 characters or fewer." };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to send a message." };

  const { data: isParticipant, error: participantError } = await supabase.rpc("is_booking_participant", {
    target_booking_id: bookingId,
  });
  if (participantError) return { status: "error", message: "Could not verify access to this conversation." };
  if (!isParticipant) return { status: "error", message: "Conversation not found." };

  const { error } = await supabase.from("booking_messages").insert({
    booking_id: bookingId,
    sender_id: userId,
    body: message,
  });
  if (error) return { status: "error", message: "Could not send your message. Try again." };

  revalidatePath("/account/notifications");
  revalidatePath("/account/rides/[id]", "page");
  revalidatePath("/account/driver/rides/[id]", "page");
  return { status: "success", message: "Message sent." };
}

export async function getNotifications(): Promise<UserNotification[]> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return [];

  const { data, error } = await supabase
    .from("notifications")
    .select("id, notification_type, title, body, booking_id, ride_id, read_at, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw new Error("Could not load notifications.");
  return data ?? [];
}

export async function markNotificationRead(notificationId: string): Promise<CommunicationState> {
  if (!UUID_PATTERN.test(notificationId)) return { status: "error", message: "Invalid notification." };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to update notifications." };

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", notificationId)
    .eq("user_id", userId);

  if (error) return { status: "error", message: "Could not mark notification as read." };
  revalidatePath("/account/notifications");
  return { status: "success", message: "Notification marked as read." };
}
