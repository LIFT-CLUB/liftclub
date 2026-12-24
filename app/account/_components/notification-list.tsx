"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getNotifications, markNotificationRead, type UserNotification } from "@/lib/communications/actions";
import { createClient } from "@/lib/supabase/browser";

type Props = {
  notifications: UserNotification[];
  role: string;
  userId: string;
};

export function NotificationList({ notifications: initialNotifications, role, userId }: Props) {
  const [notifications, setNotifications] = useState(initialNotifications);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [newNotification, setNewNotification] = useState<string | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(() =>
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "default"
  );

  useEffect(() => {
    const supabase = createClient();
    const refresh = async () => {
      try {
        setNotifications(await getNotifications());
        setError(null);
      } catch (refreshError) {
        setError(refreshError instanceof Error ? refreshError.message : "Could not refresh notifications.");
      }
    };
    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload.new as UserNotification;
          setNewNotification(row.title);
          if ("Notification" in window && Notification.permission === "granted") {
            new Notification(row.title, { body: row.body });
          }
          void refresh();
        },
      )
      .subscribe();
    const timer = window.setInterval(() => void refresh(), 30000);
    return () => {
      window.clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  async function enableNotifications() {
    if (!("Notification" in window)) {
      setError("This browser does not support notifications.");
      return;
    }
    setNotificationPermission(await Notification.requestPermission());
  }

  async function markRead(id: string) {
    setPendingId(id);
    const result = await markNotificationRead(id);
    setPendingId(null);
    if (result.status === "error") {
      setError(result.message ?? "Could not update notification.");
      return;
    }
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === id ? { ...notification, read_at: new Date().toISOString() } : notification
      )
    );
    setError(null);
  }

  function getHref(notification: UserNotification) {
    if (notification.notification_type === "safety_report" && role === "admin") return "/admin/incidents";
    if (notification.notification_type === "driver_verification" && role === "driver") return "/account/driver";
    if (role === "driver" && notification.ride_id) return `/account/driver/rides/${notification.ride_id}`;
    if (notification.booking_id && role === "rider") return `/account/rides/${notification.booking_id}`;
    return null;
  }

  return (
    <div className="space-y-3">
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {newNotification && (
        <p role="status" className="rounded-lg bg-brand-50 p-3 text-sm font-medium text-brand-800">
          New update: {newNotification}
        </p>
      )}
      {notificationPermission !== "granted" && (
        <button
          type="button"
          onClick={enableNotifications}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Enable browser notifications
        </button>
      )}
      {notifications.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">You&apos;re all caught up.</p>
      ) : notifications.map((notification) => {
        const href = getHref(notification);
        return (
          <article key={notification.id} className={`rounded-2xl border bg-white p-5 ${notification.read_at ? "border-slate-200" : "border-brand-300"}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-slate-900">{notification.title}</h2>
                <p className="mt-1 text-sm text-slate-600">{notification.body}</p>
                <time className="mt-2 block text-xs text-slate-400" dateTime={notification.created_at}>{new Date(notification.created_at).toLocaleString()}</time>
              </div>
              {!notification.read_at && (
                <button type="button" onClick={() => void markRead(notification.id)} disabled={pendingId === notification.id} className="text-sm font-medium text-brand-700 hover:text-brand-800 disabled:opacity-50">
                  {pendingId === notification.id ? "Updating..." : "Mark read"}
                </button>
              )}
            </div>
            {href && <Link href={href} className="mt-3 inline-block text-sm font-semibold text-brand-700 underline underline-offset-2">View details</Link>}
          </article>
        );
      })}
    </div>
  );
}
