"use client";

import { useEffect, useState } from "react";
import { useActionState } from "react";
import { requestPasswordReset, verifyPasswordResetOtp, type FormState } from "@/lib/auth/actions";
import { Alert, Field, SubmitButton } from "../_components/form-ui";

export function ForgotPasswordForm() {
  const [requestState, requestAction] = useActionState<FormState, FormData>(requestPasswordReset, {});
  const [verifyState, verifyAction] = useActionState<FormState, FormData>(verifyPasswordResetOtp, {});
  const [resendWait, setResendWait] = useState(0);

  useEffect(() => {
    if (requestState.status !== "sent") return;
    window.queueMicrotask(() => setResendWait(60));
    const timer = window.setInterval(() => {
      setResendWait((seconds) => {
        if (seconds <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return seconds - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [requestState]);

  if (requestState.status === "sent" && requestState.email) {
    return (
      <div className="space-y-5">
        <Alert tone="success">
          If there&apos;s an account for <strong>{requestState.email}</strong>, a 6-digit code is on its way.
          Check your spam folder if it doesn&apos;t arrive in a few minutes.
        </Alert>
        {verifyState.message && <Alert>{verifyState.message}</Alert>}
        <form action={verifyAction} noValidate className="space-y-5">
          <input type="hidden" name="email" value={requestState.email} />
          <Field
            name="code"
            label="Password reset code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            autoFocus
            error={verifyState.errors?.code}
          />
          <SubmitButton pendingLabel="Verifying…">Verify code</SubmitButton>
        </form>
        <form action={requestAction}>
          <input type="hidden" name="email" value={requestState.email} />
          <button
            type="submit"
            disabled={resendWait > 0}
            className="inline-flex h-11.5 w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {resendWait > 0 ? `Resend code in ${resendWait}s` : "Resend code"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <form action={requestAction} noValidate className="space-y-5">
      {requestState.message && <Alert>{requestState.message}</Alert>}
      <Field
        name="email"
        label="Email address"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={requestState.values?.email}
        error={requestState.errors?.email}
      />
      <SubmitButton pendingLabel="Sending code…">Send password reset code</SubmitButton>
    </form>
  );
}
