"use client";

import { useActionState } from "react";
import { inviteRegularUser, type InviteUserState } from "@/lib/admin/invitations";

const initialState: InviteUserState = {};

export function InviteUserForm() {
  const [state, action, isPending] = useActionState(inviteRegularUser, initialState);

  return (
    <form action={action} className="mt-4 flex flex-col gap-3 sm:flex-row">
      <label htmlFor="invite-email" className="sr-only">Email address to invite</label>
      <input
        id="invite-email"
        name="email"
        type="email"
        maxLength={254}
        required
        placeholder="person@example.com"
        className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
      />
      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
      >
        {isPending ? "Sending..." : "Send invitation"}
      </button>
      {state.message && (
        <p role={state.status === "error" ? "alert" : "status"} className={`text-sm sm:self-center ${state.status === "error" ? "text-red-700" : "text-emerald-700"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
