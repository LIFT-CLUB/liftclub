"use client";

import { useActionState } from "react";
import { updateProfile, type FormState } from "@/lib/auth/actions";
import { Alert, Field, SubmitButton } from "@/app/(auth)/_components/form-ui";

export function ProfileForm({
  fullName,
  phone,
  email,
}: {
  fullName: string;
  phone: string;
  email: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(updateProfile, {});

  return (
    <div className="space-y-5">
      {state.message && (
        <Alert tone={state.status === "success" ? "success" : "error"}>{state.message}</Alert>
      )}
      <form action={action} className="space-y-5" noValidate>
        <Field
          name="fullName"
          label="Full name"
          autoComplete="name"
          required
          maxLength={80}
          defaultValue={state.values?.fullName ?? fullName}
          error={state.errors?.fullName}
        />
        <Field
          name="phone"
          label="Mobile number"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          placeholder="082 123 4567"
          required
          defaultValue={state.values?.phone ?? phone}
          error={state.errors?.phone}
          hint="South African mobile number. It will be normalised to +27 format."
        />
        <div>
          <label htmlFor="email" className="text-sm font-medium text-slate-700">Email address</label>
          <input
            id="email"
            value={email}
            readOnly
            className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-[15px] text-slate-600"
          />
          <p className="mt-1.5 text-xs text-slate-500">
            Your sign-in email can&apos;t be changed from profile settings.
          </p>
        </div>
        <SubmitButton pendingLabel="Saving profile…">Save changes</SubmitButton>
      </form>
    </div>
  );
}
