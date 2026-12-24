"use server";

import { createClient } from "@/lib/supabase/server";

type CallStatus = "ringing" | "connected" | "ended" | "missed";
type CallSnapshot = {
  id: string;
  initiated_by: string;
  status: CallStatus;
  created_at: string;
};

type CallResult = {
  status: "error" | "success";
  message?: string;
  call?: CallSnapshot;
  roomUrl?: string;
  meetingToken?: string;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

class DailyCallError extends Error {}

async function dailyRequest(path: string, body: object): Promise<Record<string, unknown>> {
  const apiKey = process.env.DAILY_API_KEY;
  if (!apiKey) {
    throw new DailyCallError("Voice calls are not configured yet. Add the Daily API key in the server environment.");
  }

  let response: Response;
  try {
    response = await fetch(`https://api.daily.co/v1/${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  } catch (error) {
    if (error instanceof TypeError || error instanceof DOMException) {
      throw new DailyCallError("Daily voice calling could not be reached. Try again.");
    }
    throw error;
  }

  if (!response.ok) {
    throw new DailyCallError(`Daily voice calling returned HTTP ${response.status}. Check the server configuration.`);
  }

  const result: unknown = await response.json();
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new DailyCallError("Daily voice calling returned an unreadable response.");
  }
  return result as Record<string, unknown>;
}

async function createMeetingToken(
  roomName: string,
  userId: string,
  userName: string,
  expiresAt: number,
) {
  const result = await dailyRequest("meeting-tokens", {
    properties: {
      room_name: roomName,
      user_id: userId,
      user_name: userName,
      exp: expiresAt,
      eject_at_token_exp: true,
      start_video_off: true,
      enable_screenshare: false,
    },
  });
  if (typeof result.token !== "string" || !result.token) {
    throw new DailyCallError("Daily could not create a secure call token.");
  }
  return result.token;
}

async function getParticipant(bookingId: string) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { error: "Sign in to call your ride participant." } as const;

  const { data: isParticipant, error: participantError } = await supabase.rpc("is_booking_participant", {
    target_booking_id: bookingId,
  });
  if (participantError) return { error: "Could not verify access to this booking." } as const;
  if (!isParticipant) return { error: "Booking not found." } as const;

  const { data: booking, error: bookingError } = await supabase
    .from("ride_requests")
    .select("status, ride_id")
    .eq("id", bookingId)
    .maybeSingle();
  if (bookingError) return { error: "Could not load booking details." } as const;
  if (!booking || booking.status !== "accepted") {
    return { error: "Voice calls are available for accepted bookings." } as const;
  }

  const { data: ride, error: rideError } = await supabase
    .from("rides")
    .select("status")
    .eq("id", booking.ride_id)
    .maybeSingle();
  if (rideError) return { error: "Could not load ride details." } as const;
  if (!ride || !["scheduled", "in_progress"].includes(ride.status)) {
    return { error: "Voice calls are available until the trip ends." } as const;
  }
  return { supabase, userId, claims } as const;
}

async function closeDailyRoom(roomName: string) {
  const apiKey = process.env.DAILY_API_KEY;
  if (!apiKey) throw new DailyCallError("Could not remove the unused Daily call room.");
  let response: Response;
  try {
    response = await fetch(`https://api.daily.co/v1/rooms/${encodeURIComponent(roomName)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new DailyCallError("The call could not start and its unused Daily room could not be removed.");
  }
  if (!response.ok && response.status !== 404) {
    throw new DailyCallError("The call could not start and its unused Daily room could not be removed.");
  }
}

export async function startBookingCall(bookingId: string): Promise<CallResult> {
  if (!UUID_PATTERN.test(bookingId)) return { status: "error", message: "Invalid booking." };
  const participant = await getParticipant(bookingId);
  if ("error" in participant) return { status: "error", message: participant.error };

  const { data: previousCall, error: previousCallError } = await participant.supabase
    .from("booking_calls")
    .select("status, created_at")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (previousCallError) return { status: "error", message: "Could not check previous calls." };
  if (
    previousCall &&
    (previousCall.status === "ringing" || previousCall.status === "connected" ||
      Date.now() - new Date(previousCall.created_at).getTime() < 30000)
  ) {
    return { status: "error", message: "A call is already active or was started recently. Try again shortly." };
  }

  const expiresAt = Math.floor(Date.now() / 1000) + 3600;
  let roomName: string | null = null;
  try {
    const room = await dailyRequest("rooms", {
      privacy: "private",
      properties: {
        exp: expiresAt,
        max_participants: 2,
        start_video_off: true,
        enable_screenshare: false,
        enable_chat: false,
        enable_recording: "off",
      },
    });
    if (typeof room.name !== "string" || typeof room.url !== "string") {
      throw new DailyCallError("Daily could not create a private voice-call room.");
    }
    roomName = room.name;

    const metadata = participant.claims.claims.user_metadata;
    const userName =
      metadata && typeof metadata === "object" && "full_name" in metadata &&
      typeof metadata.full_name === "string"
        ? metadata.full_name
        : "LiftClub member";
    const meetingToken = await createMeetingToken(roomName, participant.userId, userName, expiresAt);
    const { data: callId, error: insertError } = await participant.supabase.rpc("create_booking_call", {
      target_booking_id: bookingId,
      daily_room_name: roomName,
      daily_room_url: room.url,
      room_expires_at: new Date(expiresAt * 1000).toISOString(),
    });
    if (insertError || typeof callId !== "string") {
      await closeDailyRoom(roomName);
      return {
        status: "error",
        message: insertError?.message.includes("already active")
          ? "A call is already active. Join it instead."
          : "Could not start the call. Try again.",
      };
    }

    return {
      status: "success",
      message: "Calling your ride participant.",
      call: {
        id: callId,
        initiated_by: participant.userId,
        status: "ringing",
        created_at: new Date().toISOString(),
      },
      roomUrl: room.url,
      meetingToken,
    };
  } catch (error) {
    if (roomName) await closeDailyRoom(roomName);
    if (error instanceof DailyCallError) return { status: "error", message: error.message };
    throw error;
  }
}

export async function getBookingCallState(bookingId: string): Promise<{
  status: "error" | "success";
  message?: string;
  currentUserId?: string;
  call?: CallSnapshot;
}> {
  if (!UUID_PATTERN.test(bookingId)) return { status: "error", message: "Invalid booking." };
  const participant = await getParticipant(bookingId);
  if ("error" in participant) return { status: "error", message: participant.error };

  const { data: initialCall, error } = await participant.supabase
    .from("booking_calls")
    .select("id, initiated_by, status, created_at")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return { status: "error", message: "Could not load call status." };
  let call = initialCall;

  if (
    call?.status === "ringing" &&
    Date.now() - new Date(call.created_at).getTime() >= 30000
  ) {
    const { error: expiryError } = await participant.supabase.rpc("expire_booking_call", {
      target_call_id: call.id,
    });
    if (expiryError) return { status: "error", message: "Could not update the missed-call status." };
    const latest = await participant.supabase
      .from("booking_calls")
      .select("id, initiated_by, status, created_at")
      .eq("id", call.id)
      .maybeSingle();
    if (latest.error) return { status: "error", message: "Could not refresh call status." };
    call = latest.data;
  }

  return {
    status: "success",
    currentUserId: participant.userId,
    call: call as CallSnapshot | null ?? undefined,
  };
}

export async function joinBookingCall(callId: string): Promise<CallResult> {
  if (!UUID_PATTERN.test(callId)) return { status: "error", message: "Invalid call." };
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to join this call." };

  const { data: call, error } = await supabase
    .from("booking_calls")
    .select("id, booking_id, room_name, room_url, status")
    .eq("id", callId)
    .maybeSingle();
  if (error) return { status: "error", message: "Could not load this call." };
  if (!call || !["ringing", "connected"].includes(call.status)) {
    return { status: "error", message: "This call is no longer available." };
  }

  const participant = await getParticipant(call.booking_id);
  if ("error" in participant) return { status: "error", message: participant.error };
  const metadata = claims.claims.user_metadata;
  const userName =
    metadata && typeof metadata === "object" && "full_name" in metadata &&
    typeof metadata.full_name === "string"
      ? metadata.full_name
      : "LiftClub member";
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;

  try {
    const meetingToken = await createMeetingToken(call.room_name, userId, userName, expiresAt);
    const { data: canJoin, error: joinError } = await supabase.rpc("join_booking_call", {
      target_call_id: callId,
    });
    if (joinError) return { status: "error", message: "This call could not be joined." };
    if (!canJoin) return { status: "error", message: "This call is no longer available to join." };
    return {
      status: "success",
      call: {
        id: call.id,
        initiated_by: "",
        status: "connected",
        created_at: new Date().toISOString(),
      },
      roomUrl: call.room_url,
      meetingToken,
    };
  } catch (error) {
    if (error instanceof DailyCallError) return { status: "error", message: error.message };
    throw error;
  }
}

export async function endBookingCall(callId: string): Promise<CallResult> {
  if (!UUID_PATTERN.test(callId)) return { status: "error", message: "Invalid call." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("end_booking_call", { target_call_id: callId });
  if (error || !data) return { status: "error", message: "Could not end the call. Try again." };
  return { status: "success", message: "Call ended." };
}
