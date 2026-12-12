"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useActionState } from "react";
import { signIn, type FormState } from "@/lib/auth/actions";
import { Alert, Field, SubmitButton } from "../_components/form-ui";

export function SignInForm() {
  const [state, action] = useActionState<FormState, FormData>(signIn, {});

  return (
    <form action={action} noValidate className="space-y-5">
      {state.message ? (
        <Alert>{state.message}</Alert>
      ) : (
        <Suspense>
          <LinkError />
        </Suspense>
      )}
      <Suspense>
        <NextInput />
      </Suspense>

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
      <Field
        name="password"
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
  );
}

// Reads the URL, so it renders in the browser behind its own Suspense boundary.
function NextInput() {
  const next = useSearchParams().get("next");
  return next ? <input type="hidden" name="next" value={next} /> : null;
}

function LinkError() {
  if (useSearchParams().get("error") !== "link") return null;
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
