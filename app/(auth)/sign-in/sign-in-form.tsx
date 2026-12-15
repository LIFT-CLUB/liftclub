"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useActionState } from "react";
import { signIn, signInWithGoogle, type FormState } from "@/lib/auth/actions";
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
      <div className="relative py-1 text-center text-xs text-slate-400">
        <span className="bg-white px-2">or</span>
        <span aria-hidden="true" className="absolute inset-x-0 top-1/2 -z-10 border-t border-slate-200" />
      </div>
      <button
        type="submit"
        formAction={signInWithGoogle}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        <span aria-hidden="true" className="text-base font-bold text-brand-600">G</span>
        Continue with Google
      </button>
    </form>
  );
}

// Reads the URL, so it renders in the browser behind its own Suspense boundary.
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
