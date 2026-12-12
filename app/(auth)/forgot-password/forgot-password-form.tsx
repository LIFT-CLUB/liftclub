"use client";

import { useActionState } from "react";
import { requestPasswordReset, type FormState } from "@/lib/auth/actions";
import { Alert, Field, SubmitButton } from "../_components/form-ui";

export function ForgotPasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(requestPasswordReset, {});

  if (state.status === "sent") {
    return (
      <Alert tone="success">
        If there&apos;s an account for <strong>{state.email}</strong>, a reset link is on its way. The link
        works once. Check your spam folder if it doesn&apos;t arrive in a few minutes.
      </Alert>
    );
  }

  return (
    <form action={action} noValidate className="space-y-5">
      {state.message && <Alert>{state.message}</Alert>}
      <Field
        name="email"
        label="Email address"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.errors?.email}
      />
      <SubmitButton pendingLabel="Sending…">Send reset link</SubmitButton>
    </form>
  );
}
