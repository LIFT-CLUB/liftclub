"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getProfileRole } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { dashboardPathForRole, EMAIL_PATTERN, isRole, nextPathForRole, normalisePhone, passwordError } from "./validation";

export type FormState = {
  status?: "error" | "check-email" | "sent";
  message?: string;
  errors?: Partial<Record<"fullName" | "email" | "phone" | "password" | "confirmPassword" | "terms", string>>;
  values?: Record<string, string>;
  email?: string;
};

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "").trim();

async function siteOrigin() {
  const h = await headers();
  return h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

function authErrorMessage(code: string | undefined, fallback: string) {
  switch (code) {
    case "invalid_credentials":
      return "That email and password don't match. Check them and try again.";
    case "email_not_confirmed":
      return "Confirm your email address first. We sent you a link when you signed up.";
    case "user_already_exists":
    case "email_exists":
      return "There's already an account with this email. Sign in instead.";
    case "weak_password":
      return "Choose a stronger password: at least 8 characters, with a letter and a number.";
    case "same_password":
      return "Your new password must be different from your old one.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many attempts. Wait a few minutes, then try again.";
    case "signup_disabled":
      return "New sign-ups are paused at the moment. Please try again later.";
    default:
      return fallback;
  }
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const fullName = text(formData, "fullName");
  const email = text(formData, "email").toLowerCase();
  const phoneInput = text(formData, "phone");
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const role = formData.get("role");
  const values = { fullName, email, phone: phoneInput, role: String(role ?? "") };

  const errors: FormState["errors"] = {};
  if (!fullName) errors.fullName = "Enter your full name.";
  else if (fullName.length > 80) errors.fullName = "Use 80 characters or fewer.";
  if (!EMAIL_PATTERN.test(email)) errors.email = "Enter a valid email address.";
  const phone = normalisePhone(phoneInput);
  if (!phone) errors.phone = "Enter a South African mobile number, like 082 123 4567.";
  const pwError = passwordError(password);
  if (pwError) errors.password = pwError;
  else if (password !== confirmPassword) errors.confirmPassword = "The passwords don't match.";
  if (formData.get("terms") !== "on") errors.terms = "You need to accept the Terms & Conditions.";
  if (!isRole(role)) return { status: "error", message: "Choose whether you're riding or driving.", values };
  if (Object.keys(errors).length) return { status: "error", errors, values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${await siteOrigin()}/auth/confirm?next=/account`,
      data: { full_name: fullName, role, phone },
    },
  });

  if (error) {
    return { status: "error", message: authErrorMessage(error.code, "We couldn't create your account. Please try again."), values };
  }

  if (data.session) redirect(dashboardPathForRole(role));

  return { status: "check-email", email };
}

export async function resendConfirmation(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email");
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: `${await siteOrigin()}/auth/confirm?next=/account` },
  });
  if (error) return { status: "error", message: authErrorMessage(error.code, "We couldn't resend the email. Try again shortly."), email };
  return { status: "sent", message: "Sent. Check your inbox and spam folder.", email };
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const values = { email };

  if (!EMAIL_PATTERN.test(email) || !password) {
    return {
      status: "error",
      errors: {
        ...(!EMAIL_PATTERN.test(email) && { email: "Enter a valid email address." }),
        ...(!password && { password: "Enter your password." }),
      },
      values,
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { status: "error", message: authErrorMessage(error.code, "We couldn't sign you in. Please try again."), values };
  }

  const { role, error: roleError } = await getProfileRole(supabase, data.user.id);
  if (roleError) {
    return { status: "error", message: "We couldn't verify your account type. Please try again.", values };
  }
  if (!role) {
    return { status: "error", message: "Your account type could not be verified. Please contact support.", values };
  }

  redirect(nextPathForRole(role, formData.get("next")));
}

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email").toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    return { status: "error", errors: { email: "Enter a valid email address." }, values: { email } };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteOrigin()}/auth/confirm?next=/reset-password`,
  });
  if (error && (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit")) {
    return { status: "error", message: authErrorMessage(error.code, ""), values: { email } };
  }

  return { status: "sent", email };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  const pwError = passwordError(password);
  if (pwError) return { status: "error", errors: { password: pwError } };
  if (password !== confirmPassword) return { status: "error", errors: { confirmPassword: "The passwords don't match." } };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    const message =
      error.name === "AuthSessionMissingError" || error.code === "session_not_found"
        ? "Your reset link has expired."
        : authErrorMessage(error.code, "We couldn't update your password. Please try again.");
    return { status: "error", message };
  }

  redirect("/account");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
