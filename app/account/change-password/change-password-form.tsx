"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { changePassword, type FormState } from "@/lib/auth/actions";
import { Alert, Field, PasswordRequirements, SubmitButton } from "@/app/(auth)/_components/form-ui";

export function ChangePasswordForm({ returnTo }: { returnTo: string }) {
  const [state, action] = useActionState<FormState, FormData>(changePassword, {});
  const [password, setPassword] = useState("");

  if (state.status === "success") {
    return (
      <div className="space-y-4">
        <Alert tone="success">{state.message}</Alert>
        <Link
          href={returnTo}
          className="inline-flex w-full justify-center rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Return to dashboard
        </Link>
      </div>
    );
  }

  return (
    <form action={action} noValidate className="space-y-5">
      {state.message && <Alert>{state.message}</Alert>}
      <Field
        name="currentPassword"
        label="Current password"
        type="password"
        autoComplete="current-password"
        required
        error={state.errors?.currentPassword}
      />
      <Field
        name="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        required
        maxLength={72}
        onChange={(event) => setPassword(event.target.value)}
        error={state.errors?.password}
        hint={<PasswordRequirements password={password} />}
      />
      <Field
        name="confirmPassword"
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        required
        maxLength={72}
        error={state.errors?.confirmPassword}
      />
      <SubmitButton pendingLabel="Updating password…">Update password</SubmitButton>
      <p className="text-center text-sm text-slate-600">
        Forgot your current password?{" "}
        <Link href="/forgot-password" className="font-semibold text-brand-700 underline underline-offset-2">
          Reset it with an email code
        </Link>
      </p>
    </form>
  );
}
