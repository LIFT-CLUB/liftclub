"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useActionState, useState } from "react";
import { CarIcon, PinIcon } from "@/app/_components/icons";
import {
  resendConfirmation,
  signInWithGoogle,
  signUp,
  verifySignupOtp,
  type FormState,
} from "@/lib/auth/actions";
import { isRole, type Role } from "@/lib/auth/validation";
import { Alert, Field, PasswordRequirements, SubmitButton } from "../_components/form-ui";

export function SignUpForm() {
  const [state, action] = useActionState<FormState, FormData>(signUp, {});
  // React clears the form after each submit, so the typed password only counts for the current result.
  const [typed, setTyped] = useState({ after: state, password: "" });
  const password = typed.after === state ? typed.password : "";

  if (state.status === "check-email" && state.email) return <CheckEmail email={state.email} />;

  const previousRole = isRole(state.values?.role) ? state.values.role : undefined;

  return (
    <form action={action} noValidate className="space-y-5">
      {state.message && <Alert>{state.message}</Alert>}

      <Suspense fallback={<RolePicker initial={previousRole ?? "rider"} />}>
        <RoleFromUrl previous={previousRole} />
      </Suspense>

      <Field
        name="fullName"
        id="signup-full-name"
        label="Full name"
        autoComplete="name"
        required
        maxLength={80}
        defaultValue={state.values?.fullName}
        error={state.errors?.fullName}
      />
      <Field
        name="email"
        id="signup-email"
        label="Email address"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.errors?.email}
      />
      <Field
        name="phone"
        id="signup-phone"
        label="Mobile number"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        placeholder="082 123 4567"
        required
        defaultValue={state.values?.phone}
        error={state.errors?.phone}
        hint="South African number. Only you and our admin team can see it."
      />
      <Field
        name="password"
        id="signup-password"
        label="Password"
        type="password"
        autoComplete="new-password"
        required
        maxLength={72}
        onChange={(e) => setTyped({ after: state, password: e.target.value })}
        error={state.errors?.password}
        hint={<PasswordRequirements password={password} />}
      />
      <Field
        name="confirmPassword"
        id="signup-confirm-password"
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        required
        maxLength={72}
        error={state.errors?.confirmPassword}
      />

      <div>
        <label className="flex items-start gap-3 text-sm text-slate-700">
          <input
            type="checkbox"
            name="terms"
            required
            aria-invalid={state.errors?.terms ? true : undefined}
            aria-describedby={state.errors?.terms ? "terms-error" : undefined}
            className="mt-0.5 size-4 shrink-0 rounded border-slate-300 accent-brand-600"
          />
          <span>
            I agree to the{" "}
            <Link href="/terms" target="_blank" className="font-medium text-brand-700 underline underline-offset-2">
              Terms &amp; Conditions
            </Link>{" "}
            and{" "}
            <Link href="/location-privacy" target="_blank" className="font-medium text-brand-700 underline underline-offset-2">
              Location privacy
            </Link>{" "}
            policy.
          </span>
        </label>
        {state.errors?.terms && (
          <p id="terms-error" className="mt-1.5 text-sm text-red-700">
            {state.errors.terms}
          </p>
        )}
      </div>

      <SubmitButton pendingLabel="Creating your account…">Create account</SubmitButton>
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

// The landing page links to /sign-up?role=rider and /sign-up?role=driver.
function RoleFromUrl({ previous }: { previous?: Role }) {
  const fromUrl = useSearchParams().get("role");
  const selectedRole = previous ?? (isRole(fromUrl) ? fromUrl : undefined);
  if (selectedRole) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl bg-brand-50 px-3 py-2.5">
        <p className="text-sm font-medium text-brand-900">
          Registering as a {selectedRole === "driver" ? "driver" : "customer"}
        </p>
        <Link
          href={selectedRole === "driver" ? "/sign-up?role=rider" : "/sign-up?role=driver"}
          className="shrink-0 text-xs font-semibold text-brand-700 underline underline-offset-2"
        >
          Change
        </Link>
        <input type="hidden" name="role" value={selectedRole} />
      </div>
    );
  }
  return <RolePicker initial={previous ?? (isRole(fromUrl) ? fromUrl : "rider")} />;
}

const roleOptions = [
  { value: "rider", title: "I need a lift", body: "Book seats on rides", icon: PinIcon },
  { value: "driver", title: "I'm driving", body: "Offer seats in my car", icon: CarIcon },
] as const;

function RolePicker({ initial }: { initial: Role }) {
  const [role, setRole] = useState<Role>(initial);

  return (
    <fieldset>
      <legend className="text-sm font-medium text-slate-700">How will you use LiftClub?</legend>
      <div className="mt-1.5 grid grid-cols-2 gap-3">
        {roleOptions.map(({ value, title, body, icon: Icon }) => (
          <label
            key={value}
            className="relative flex cursor-pointer flex-col gap-1 rounded-xl border border-slate-300 bg-white p-3.5 transition-colors hover:border-brand-400 has-checked:border-brand-600 has-checked:bg-brand-50 has-checked:ring-1 has-checked:ring-brand-600 has-focus-visible:ring-4 has-focus-visible:ring-brand-100"
          >
            <input
              type="radio"
              name="role"
              value={value}
              checked={role === value}
              onChange={() => setRole(value)}
              className="sr-only"
            />
            <Icon className="size-5 text-brand-600" />
            <span className="text-sm font-semibold text-slate-900">{title}</span>
            <span className="text-xs text-slate-500">{body}</span>
          </label>
        ))}
      </div>
      {role === "driver" && (
        <p className="mt-2.5 text-xs text-slate-500">
          After you sign up, you&apos;ll add your car and upload your documents. Our team approves
          them before you can post rides.
        </p>
      )}
    </fieldset>
  );
}

function CheckEmail({ email }: { email: string }) {
  const [verifyState, verifyAction] = useActionState<FormState, FormData>(verifySignupOtp, {});
  const [resendState, resendAction] = useActionState<FormState, FormData>(resendConfirmation, {});

  return (
    <div className="space-y-5">
      <Alert tone="success">
        <p className="font-semibold">Check your email</p>
        <p className="mt-1">
          We sent a 6-digit confirmation code to <strong>{email}</strong>. Enter it below to finish creating your account.
        </p>
      </Alert>
      {verifyState.message && <Alert>{verifyState.message}</Alert>}
      {resendState.message && (
        <Alert tone={resendState.status === "sent" ? "info" : "error"}>
          {resendState.message}
        </Alert>
      )}
      <form action={verifyAction} className="space-y-4">
        <input type="hidden" name="email" value={email} />
        <Field
          name="code"
          id="signup-code"
          label="Confirmation code"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          autoComplete="one-time-code"
          placeholder="123456"
          required
          error={verifyState.errors?.code}
        />
        <SubmitButton pendingLabel="Verifying…">Verify and create account</SubmitButton>
      </form>
      <form action={resendAction}>
        <input type="hidden" name="email" value={email} />
        <p className="text-sm text-slate-600">Didn&apos;t get it? Check your spam folder, or</p>
        <div className="mt-3">
          <SubmitButton pendingLabel="Sending…">Resend the code</SubmitButton>
        </div>
      </form>
      <p className="text-center text-sm text-slate-600">
        Already confirmed?{" "}
        <Link href="/sign-in" className="font-semibold text-brand-700 hover:text-brand-800">
          Sign in
        </Link>
      </p>
    </div>
  );
}
