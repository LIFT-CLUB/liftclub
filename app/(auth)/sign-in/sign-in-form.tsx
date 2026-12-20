"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  requestEmailOtp,
  signIn,
  signInWithGoogle,
  verifyEmailOtp,
  type FormState,
} from "@/lib/auth/actions";
import { Alert, Field, SubmitButton } from "../_components/form-ui";

export function SignInForm() {
  const [method, setMethod] = useState<"password" | "email-code">("password");

  return (
    <div className="space-y-5">
      {method === "password" ? (
        <PasswordSignIn onUseEmailCode={() => setMethod("email-code")} />
      ) : (
        <EmailCodeSignIn onUsePassword={() => setMethod("password")} />
      )}
      <div className="relative py-1 text-center text-xs text-slate-400">
        <span className="bg-white px-2">or</span>
        <span aria-hidden="true" className="absolute inset-x-0 top-1/2 -z-10 border-t border-slate-200" />
      </div>
      <form action={signInWithGoogle}>
        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          <span aria-hidden="true" className="text-base font-bold text-brand-600">G</span>
          Continue with Google
        </button>
      </form>
    </div>
  );
}

function PasswordSignIn({ onUseEmailCode }: { onUseEmailCode: () => void }) {
  const [state, action] = useActionState<FormState, FormData>(signIn, {});

  return (
    <>
      <form action={action} noValidate className="space-y-5">
        {state.message ? <Alert>{state.message}</Alert> : <Suspense><LinkError /></Suspense>}
        <Suspense>
          <NextInput />
        </Suspense>
        <Field
          name="email"
          id="signin-email"
          label="Email address"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.values?.email}
          error={state.errors?.email}
        />
        <Field
          name="password"
          id="signin-password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          error={state.errors?.password}
          labelAside={
            <Link href="/forgot-password" className="text-sm font-medium text-brand-700 hover:text-brand-800">
              Forgot password?
            </Link>
          }
        />
        <SubmitButton pendingLabel="Signing in…">Sign in</SubmitButton>
      </form>
      <button
        type="button"
        onClick={onUseEmailCode}
        className="w-full text-center text-sm font-semibold text-brand-700 hover:text-brand-800"
      >
        Sign in with an email code
      </button>
    </>
  );
}

function EmailCodeSignIn({ onUsePassword }: { onUsePassword: () => void }) {
  const [requestState, requestAction] = useActionState<FormState, FormData>(requestEmailOtp, {});
  const [verifyState, verifyAction] = useActionState<FormState, FormData>(verifyEmailOtp, {});
  const [resendWait, setResendWait] = useState(0);

  useEffect(() => {
    if (requestState.status !== "sent") return;
    setResendWait(60);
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
      <>
        <Alert tone="info">
          We sent a 6-digit sign-in code to <strong>{requestState.email}</strong>. It may take a minute to arrive. If it expires, request a new code.
        </Alert>
        {verifyState.message && <Alert>{verifyState.message}</Alert>}
        <form action={verifyAction} noValidate className="space-y-5">
          <Suspense>
            <NextInput />
          </Suspense>
          <input type="hidden" name="email" value={requestState.email} />
          <Field
            name="code"
            id="signin-code"
            label="Email code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            autoFocus
            error={verifyState.errors?.code}
          />
          <SubmitButton pendingLabel="Verifying…">Verify and sign in</SubmitButton>
        </form>
        <form action={requestAction}>
          <input type="hidden" name="email" value={requestState.email} />
          <ResendCodeButton wait={resendWait} />
        </form>
        <button
          type="button"
          onClick={onUsePassword}
          className="w-full text-center text-sm font-semibold text-brand-700 hover:text-brand-800"
        >
          Use password instead
        </button>
      </>
    );
  }

  function ResendCodeButton({ wait }: { wait: number }) {
    const { pending } = useFormStatus();
    return (
      <button
        type="submit"
        disabled={pending || wait > 0}
        className="inline-flex h-11.5 w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Sending…" : wait > 0 ? `Resend code in ${wait}s` : "Resend code"}
      </button>
    );
  }

  return (
    <>
      <form action={requestAction} noValidate className="space-y-5">
        {requestState.message ? <Alert>{requestState.message}</Alert> : <Suspense><LinkError /></Suspense>}
        <Suspense>
          <NextInput />
        </Suspense>
        <Field
          name="email"
          id="signin-code-email"
          label="Email address"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={requestState.values?.email}
          error={requestState.errors?.email}
        />
        <SubmitButton pendingLabel="Sending code…">Email me a sign-in code</SubmitButton>
      </form>
      <button
        type="button"
        onClick={onUsePassword}
        className="w-full text-center text-sm font-semibold text-brand-700 hover:text-brand-800"
      >
        Use password instead
      </button>
    </>
  );
}

function NextInput() {
  const next = useSearchParams().get("next");
  return next ? <input type="hidden" name="next" value={next} /> : null;
}

function LinkError() {
  const error = useSearchParams().get("error");
  if (error === "google") {
    return (
      <Alert>
        Google sign-in isn&apos;t available right now. Check that the Google provider is enabled in Supabase Auth.
      </Alert>
    );
  }
  if (error !== "link") return null;
  return (
    <Alert>
      That link has expired or was already used. If you&apos;ve confirmed your email, sign in below. To reset
      your password,{" "}
      <Link href="/forgot-password" className="font-semibold underline underline-offset-2">
        request a new link
      </Link>
      .
    </Alert>
  );
}
