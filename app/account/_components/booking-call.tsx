"use client";

import { useCallback, useEffect, useState } from "react";
import {
  endBookingCall,
  getBookingCallState,
  joinBookingCall,
  startBookingCall,
} from "@/lib/communications/calls";
import { createClient } from "@/lib/supabase/browser";

type Call = {
  id: string;
  initiated_by: string;
  status: "ringing" | "connected" | "ended" | "missed";
  created_at: string;
};

export function BookingCall({ bookingId }: { bookingId: string }) {
  const [call, setCall] = useState<Call | null>(null);
  const [currentUserId, setCurrentUserId] = useState("");
  const [room, setRoom] = useState<{ url: string; token: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const refresh = useCallback(async () => {
    const result = await getBookingCallState(bookingId);
    if (result.status === "error") {
      setError(result.message ?? "Could not load call status.");
      return;
    }
    setCall(result.call ?? null);
    setCurrentUserId(result.currentUserId ?? "");
    setError(null);
  }, [bookingId]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`booking-calls-${bookingId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "booking_calls",
          filter: `booking_id=eq.${bookingId}`,
        },
        () => void refresh(),
      )
      .subscribe();
    const initial = window.setTimeout(() => void refresh(), 0);
    const fallback = window.setInterval(() => void refresh(), 15000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(fallback);
      void supabase.removeChannel(channel);
    };
  }, [bookingId, refresh]);

  async function startCall() {
    setIsBusy(true);
    const result = await startBookingCall(bookingId);
    setIsBusy(false);
    if (result.status === "error") {
      setError(result.message ?? "Could not start the call.");
      return;
    }
    setCall(result.call ?? null);
    if (result.roomUrl && result.meetingToken) {
      setRoom({ url: result.roomUrl, token: result.meetingToken });
    }
    setError(null);
  }

  async function joinCall() {
    if (!call) return;
    setIsBusy(true);
    const result = await joinBookingCall(call.id);
    setIsBusy(false);
    if (result.status === "error") {
      setError(result.message ?? "Could not join the call.");
      return;
    }
    setCall(result.call ?? call);
    if (result.roomUrl && result.meetingToken) {
      setRoom({ url: result.roomUrl, token: result.meetingToken });
    }
    setError(null);
  }

  async function hangUp() {
    if (!call) return;
    setIsBusy(true);
    const result = await endBookingCall(call.id);
    setIsBusy(false);
    if (result.status === "error") {
      setError(result.message ?? "Could not end the call.");
      return;
    }
    setRoom(null);
    await refresh();
  }

  const isIncoming = call?.status === "ringing" && call.initiated_by !== currentUserId;
  const canStart = !call || call.status === "ended" || call.status === "missed";

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900">Voice call</h3>
          <p className="text-sm text-slate-600">
            Private audio call for you and the other booking participant. Camera, recording, and screen sharing are disabled.
          </p>
        </div>
        {canStart ? (
          <button
            type="button"
            onClick={() => void startCall()}
            disabled={isBusy}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {isBusy ? "Starting..." : "Start voice call"}
          </button>
        ) : isIncoming ? (
          <button
            type="button"
            onClick={() => void joinCall()}
            disabled={isBusy}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {isBusy ? "Joining..." : "Answer call"}
          </button>
        ) : call?.status === "ringing" ? (
          <span role="status" className="text-sm font-medium text-brand-700">Calling your ride participant...</span>
        ) : call?.status === "connected" ? (
          <button
            type="button"
            onClick={() => void joinCall()}
            disabled={isBusy}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {isBusy ? "Joining..." : "Rejoin call"}
          </button>
        ) : (
          <span role="status" className="text-sm text-slate-500">Missed call</span>
        )}
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      {room && (
        <div className="mt-4">
          <iframe
            title="LiftClub private voice call"
            src={`${room.url}?t=${encodeURIComponent(room.token)}&video=off`}
            allow="microphone; autoplay; fullscreen; speaker-selection"
            className="h-[32rem] w-full rounded-xl border border-slate-200"
          />
          <button
            type="button"
            onClick={() => void hangUp()}
            disabled={isBusy}
            className="mt-3 rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            {isBusy ? "Ending..." : "End call"}
          </button>
        </div>
      )}
    </section>
  );
}
