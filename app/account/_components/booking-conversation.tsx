"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { getBookingMessages, sendBookingMessage, type BookingMessage } from "@/lib/communications/actions";
import { createClient } from "@/lib/supabase/browser";

type Props = {
  bookingId: string;
  currentUserId: string;
};

export function BookingConversation({ bookingId, currentUserId }: Props) {
  const [messages, setMessages] = useState<BookingMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);

  const refreshMessages = useCallback(async () => {
    try {
      const current = await getBookingMessages(bookingId);
      setMessages(current);
      setError(null);
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : "Could not load messages.");
    } finally {
      setIsLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`booking-messages-${bookingId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "booking_messages",
          filter: `booking_id=eq.${bookingId}`,
        },
        () => void refreshMessages(),
      )
      .subscribe();
    const initialTimer = window.setTimeout(() => void refreshMessages(), 0);
    const timer = window.setInterval(() => void refreshMessages(), 12000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [bookingId, refreshMessages]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSending) return;
    setIsSending(true);
    try {
      const result = await sendBookingMessage(bookingId, draft);
      if (result.status === "error") {
        setError(result.message ?? "Could not send your message.");
        return;
      }
      setDraft("");
      setError(null);
      await refreshMessages();
    } catch {
      setError("Could not send your message. Try again.");
    } finally {
      setIsSending(false);
    }
  }

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
      <h2 className="text-lg font-semibold text-slate-900">Ride conversation</h2>
      <p className="mt-1 text-sm text-slate-600">
        Messages are visible only to this booking&apos;s rider and driver.
      </p>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      <div aria-live="polite" className="mt-4 max-h-80 space-y-3 overflow-y-auto rounded-xl bg-slate-50 p-4">
        {isLoading ? (
          <p className="text-sm text-slate-500">Loading messages...</p>
        ) : messages.length === 0 ? (
          <p className="text-sm text-slate-500">No messages yet. Send a message to start the conversation.</p>
        ) : messages.map((message) => (
          <div key={message.id} className={`max-w-[85%] rounded-xl p-3 ${message.sender_id === currentUserId ? "ml-auto bg-brand-100" : "bg-white"}`}>
            <p className="whitespace-pre-wrap break-words text-sm text-slate-800">{message.body}</p>
            <time className="mt-1 block text-right text-xs text-slate-500" dateTime={message.created_at}>
              {new Date(message.created_at).toLocaleString()}
            </time>
          </div>
        ))}
      </div>
      <form onSubmit={handleSubmit} className="mt-4 space-y-2">
        <label htmlFor={`message-${bookingId}`} className="sr-only">Message</label>
        <textarea
          id={`message-${bookingId}`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={1000}
          rows={2}
          required
          placeholder="Write a message..."
          className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">{draft.length}/1000</span>
          <button type="submit" disabled={isSending || !draft.trim()} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
            {isSending ? "Sending..." : "Send message"}
          </button>
        </div>
      </form>
    </section>
  );
}
