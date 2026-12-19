"use client";

import { useActionState } from "react";
import { becomeDriver, type FormState } from "@/lib/auth/actions";

export function BecomeDriverCard() {
  const [state, action, isPending] = useActionState<FormState, FormData>(becomeDriver, {});

  return (
    <form action={action} className="rounded-2xl border border-brand-200 bg-brand-50 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-bold text-slate-900">Want to offer rides?</h2>
          <p className="mt-1 text-sm text-slate-600">
            Use this account to add your driver details and verification documents.
          </p>
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="shrink-0 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-wait disabled:opacity-60"
        >
          {isPending ? "Starting…" : "Become a driver"}
        </button>
      </div>
      {state.message && (
        <p role="alert" className="mt-3 text-sm text-red-700">{state.message}</p>
      )}
    </form>
  );
}
