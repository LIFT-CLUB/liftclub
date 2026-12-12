"use client";

import Link from "next/link";
import { useActionState } from "react";
import { updatePassword, type FormState } from "@/lib/auth/actions";
import { Alert, Field, SubmitButton } from "../_components/form-ui";

export function ResetPasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(updatePassword, {});

  return (
    <form action={action} noValidate className="space-y-5">
      {state.message && (
        <Alert>
          {state.message}{" "}
          {state.message.includes("expired") && (
            <Link href="/forgot-password" className="font-semibold underline underline-offset-2">
              Request a new link
            </Link>
          )}
        </Alert>
      )}
      <Field
        name="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        required
        maxLength={72}
        error={state.errors?.password}
        hint="At least 8 characters, with a letter and a number."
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
      <SubmitButton pendingLabel="Saving…">Save password</SubmitButton>
    </form>
  );
}
