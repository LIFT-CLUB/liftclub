"use client";

import { useActionState, useState } from "react";
import { updatePassword, type FormState } from "@/lib/auth/actions";
import { Alert, Field, PasswordRequirements, SubmitButton } from "../_components/form-ui";

export function ResetPasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(updatePassword, {});
  const [password, setPassword] = useState("");

  return (
    <form action={action} noValidate className="space-y-5">
      {state.message && (
        <Alert>
          {state.message}
        </Alert>
      )}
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
      <SubmitButton pendingLabel="Saving…">Save password</SubmitButton>
    </form>
  );
}
