"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getProfileRole } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { dashboardPathForRole, EMAIL_PATTERN, isRole, nextPathForRole, normalisePhone, passwordError } from "./validation";

export type FormState = {
  status?: "error" | "success" | "check-email" | "sent";
  message?: string;
  errors?: Partial<Record<"fullName" | "email" | "phone" | "currentPassword" | "password" | "confirmPassword" | "terms" | "code", string>>;
  values?: Record<string, string>;
  email?: string;
};

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "").trim();

async function siteOrigin() {
  const h = await headers();
  const requestOrigin =
    h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const url = new URL(process.env.NEXT_PUBLIC_SITE_URL?.trim() || requestOrigin);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("NEXT_PUBLIC_SITE_URL must use HTTP or HTTPS.");
  }
  return url.origin;
}

function logAuthFailure(action: string, error: { code?: string; status?: number; name?: string; message?: string }) {
  console.error(
    `[auth.${action}] Supabase request failed code=${error.code ?? "unknown"} status=${error.status ?? "unknown"} name=${error.name ?? "unknown"} message=${error.message ?? "unknown"}`,
  );
}

function authErrorMessage(code: string | undefined, fallback: string) {
  switch (code) {
    case "invalid_credentials":
      return "That email and password don't match. Check them and try again.";
    case "email_not_confirmed":
      return "Confirm your email address first. We sent you a link when you signed up.";
    case "invalid_otp":
      return "That code is incorrect. Check it and try again.";
    case "otp_expired":
      return "That code has expired. Request a new one.";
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

function signupErrorMessage(error: { code?: string; message?: string }) {
  if (error.message?.toLowerCase().includes("error sending confirmation email")) {
    return "We couldn't send your confirmation email. Please try again later. If this keeps happening, ask the LiftClub administrator to check the email delivery settings.";
  }

  return authErrorMessage(error.code, "We couldn't create your account. Please try again.");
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
    logAuthFailure("signUp", error);
    return { status: "error", message: signupErrorMessage(error), values };
  }

  if (data.session) redirect(dashboardPathForRole(role));

  return { status: "check-email", email };
}

export async function becomeDriver(
  _prev: FormState,
  _formData: FormData,
): Promise<FormState> {
  void _prev;
  void _formData;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) {
    return { status: "error", message: "Sign in before starting driver onboarding." };
  }

  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) {
    return { status: "error", message: "Could not verify your account type. Try again." };
  }
  if (role === "driver") redirect("/account/driver");
  if (role !== "rider") {
    return { status: "error", message: "Only rider accounts can start driver onboarding." };
  }

  const { error } = await supabase.rpc("become_driver");
  if (error) {
    console.error(`[auth.becomeDriver] Supabase request failed code=${error.code ?? "unknown"}`);
    return { status: "error", message: "Could not start driver onboarding. Please try again." };
  }

  revalidatePath("/account");
  revalidatePath("/account/driver");
  redirect("/account/driver");
}

export async function resendConfirmation(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email");
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: `${await siteOrigin()}/auth/confirm?next=/account` },
  });
  if (error) {
    logAuthFailure("resendConfirmation", error);
    return { status: "error", message: authErrorMessage(error.code, "We couldn't resend the email. Try again shortly."), email };
  }
  return { status: "sent", message: "Sent. Check your inbox and spam folder.", email };
}

export async function verifySignupOtp(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email").toLowerCase();
  const code = text(formData, "code");
  const values = { email };
  const errors: FormState["errors"] = {};

  if (!EMAIL_PATTERN.test(email)) errors.email = "Enter a valid email address.";
  if (!/^\d{6}$/.test(code)) errors.code = "Enter the 6-digit code from your email.";
  if (Object.keys(errors).length) return { status: "error", errors, values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: "signup" });
  if (error) {
    logAuthFailure("verifySignupOtp", error);
    return {
      status: "error",
      message: authErrorMessage(error.code, "We couldn't verify that code. Request a new code and try again."),
      values,
    };
  }
  if (!data.user) {
    return { status: "error", message: "We couldn't verify your account. Please try again.", values };
  }

  const { role, error: roleError } = await getProfileRole(supabase, data.user.id);
  if (roleError) {
    return { status: "error", message: "We couldn't verify your account type. Please try again.", values };
  }
  redirect(nextPathForRole(role, "/account"));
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
    logAuthFailure("signIn", error);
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

export async function requestEmailOtp(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email").toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    return { status: "error", errors: { email: "Enter a valid email address." }, values: { email } };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  });
  if (error) {
    logAuthFailure("requestEmailOtp", error);
    return {
      status: "error",
      message: authErrorMessage(error.code, "We couldn't send a sign-in code. Please try again shortly."),
      values: { email },
    };
  }

  return { status: "sent", email };
}

export async function verifyEmailOtp(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email").toLowerCase();
  const code = text(formData, "code");
  const values = { email };
  const errors: FormState["errors"] = {};

  if (!EMAIL_PATTERN.test(email)) errors.email = "Enter a valid email address.";
  if (!/^\d{6}$/.test(code)) errors.code = "Enter the 6-digit code from your email.";
  if (Object.keys(errors).length) return { status: "error", errors, values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
  if (error) {
    logAuthFailure("verifyEmailOtp", error);
    return {
      status: "error",
      message: authErrorMessage(error.code, "We couldn't verify that code. Request a new one and try again."),
      values,
    };
  }
  if (!data.user) {
    return { status: "error", message: "We couldn't verify your account. Please try again.", values };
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

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const fullName = text(formData, "fullName");
  const phoneInput = text(formData, "phone");
  const phone = normalisePhone(phoneInput);
  const values = { fullName, phone: phoneInput };
  const errors: FormState["errors"] = {};

  if (!fullName) errors.fullName = "Enter your full name.";
  else if (fullName.length > 80) errors.fullName = "Use 80 characters or fewer.";
  if (!phone) errors.phone = "Enter a South African mobile number, like 082 123 4567.";
  if (Object.keys(errors).length) return { status: "error", errors, values };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) {
    return { status: "error", message: "Your session has expired. Sign in again to update your profile.", values };
  }

  const { error } = await supabase.rpc("update_own_profile", {
    new_full_name: fullName,
    new_phone: phone,
  });
  if (error) {
    if (error.code === "23505") {
      return { status: "error", errors: { phone: "This mobile number is already in use." }, values };
    }
    console.error(`[auth.updateProfile] Supabase request failed code=${error.code ?? "unknown"}`);
    return { status: "error", message: "Could not update your profile. Please try again.", values };
  }

  revalidatePath("/account/profile");
  revalidatePath("/account");
  revalidatePath("/account/driver");
  return { status: "success", message: "Your profile has been updated." };
}

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email").toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    return { status: "error", errors: { email: "Enter a valid email address." }, values: { email } };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  });
  if (error) {
    logAuthFailure("requestPasswordReset", error);
    return {
      status: "error",
      message: authErrorMessage(error.code, "We couldn't send a reset code right now. Please try again shortly."),
      values: { email },
    };
  }

  return { status: "sent", email };
}

export async function verifyPasswordResetOtp(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email").toLowerCase();
  const code = text(formData, "code");
  const values = { email };
  const errors: FormState["errors"] = {};

  if (!EMAIL_PATTERN.test(email)) errors.email = "Enter a valid email address.";
  if (!/^\d{6}$/.test(code)) errors.code = "Enter the 6-digit code from your email.";
  if (Object.keys(errors).length) return { status: "error", errors, values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
  if (error) {
    logAuthFailure("verifyPasswordResetOtp", error);
    return {
      status: "error",
      message: authErrorMessage(error.code, "We couldn't verify that code. Request a new one and try again."),
      values,
    };
  }
  if (!data.session) {
    return { status: "error", message: "We couldn't verify your identity. Please try again.", values };
  }

  redirect("/reset-password");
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
    logAuthFailure("updatePassword", error);
    const message =
      error.name === "AuthSessionMissingError" || error.code === "session_not_found"
        ? "Your reset link has expired."
        : authErrorMessage(error.code, "We couldn't update your password. Please try again.");
    return { status: "error", message };
  }

  redirect("/account");
}

export async function changePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const currentPassword = String(formData.get("currentPassword") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const pwError = passwordError(password);
  if (!currentPassword) return { status: "error", errors: { currentPassword: "Enter your current password." } };
  if (pwError) return { status: "error", errors: { password: pwError } };
  if (password !== confirmPassword) {
    return { status: "error", errors: { confirmPassword: "The passwords don't match." } };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const email = claims?.claims.email;
  if (typeof email !== "string") {
    return { status: "error", message: "Your session has expired. Sign in again to change your password." };
  }

  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email,
    password: currentPassword,
  });
  if (verifyError) {
    return { status: "error", errors: { currentPassword: "That current password is incorrect." } };
  }

  const { error: samePasswordError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (!samePasswordError) {
    return {
      status: "error",
      errors: { password: "Choose a different password from the one you are currently using." },
    };
  }

  const { error: updateError } = await supabase.auth.updateUser({ password });
  if (updateError) {
    logAuthFailure("changePassword", updateError);
    return {
      status: "error",
      message: authErrorMessage(updateError.code, "We couldn't update your password. Please try again."),
    };
  }

  return { status: "success", message: "Your password has been updated." };
}

export async function signInWithGoogle(formData: FormData) {
  const roleValue = formData.get("role");
  const role = isRole(roleValue) ? roleValue : null;
  const cookieStore = await cookies();
  if (role) {
    cookieStore.set("liftclub-oauth-role", role, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/auth/callback",
      maxAge: 10 * 60,
    });
  } else {
    cookieStore.delete("liftclub-oauth-role");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${await siteOrigin()}/auth/callback?next=/account`,
    },
  });
  if (error || !data.url) {
    if (error) logAuthFailure("signInWithGoogle", error);
    redirect("/sign-in?error=google");
  }
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
