"use server";

import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { EMAIL_PATTERN } from "@/lib/auth/validation";
import { getAppAdminStatus } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";

export type InviteUserState = {
  status?: "error" | "success";
  message?: string;
};

export async function inviteRegularUser(
  _previous: InviteUserState,
  formData: FormData,
): Promise<InviteUserState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    return { status: "error", message: "Enter a valid email address." };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) return { status: "error", message: "Sign in with an administrator account." };
  const { isAdmin, error: accessError } = await getAppAdminStatus(supabase);
  if (accessError) return { status: "error", message: "Could not verify administrator access." };
  if (!isAdmin) return { status: "error", message: "Administrator access is required." };

  const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!projectUrl || !serviceRoleKey) {
    return {
      status: "error",
      message: "User invitations are not configured. Add the server-only Supabase service key to deployment settings.",
    };
  }

  const requestHeaders = await headers();
  const requestOrigin =
    requestHeaders.get("origin") ??
    `${requestHeaders.get("x-forwarded-proto") ?? "http"}://${requestHeaders.get("host")}`;
  const redirectOrigin = process.env.NEXT_PUBLIC_SITE_URL?.trim() || requestOrigin;
  let redirectUrl: string;
  try {
    const parsed = new URL(redirectOrigin);
    if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") {
      return { status: "error", message: "The invitation redirect URL must use HTTPS." };
    }
    redirectUrl = `${parsed.origin}/auth/confirm?next=/account`;
  } catch {
    return { status: "error", message: "The invitation redirect URL is invalid." };
  }

  const adminClient = createSupabaseClient(projectUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
  const { error } = await adminClient.auth.admin.inviteUserByEmail(email, {
    redirectTo: redirectUrl,
    data: { role: "rider" },
  });
  if (error) {
    if (error.code === "email_exists" || error.code === "user_already_exists") {
      return { status: "error", message: "An account already exists for this email. Ask them to sign in instead." };
    }
    return { status: "error", message: "Could not send the invitation. Check the Supabase email configuration and try again." };
  }

  return { status: "success", message: "Invitation sent. The recipient will join as a standard rider account." };
}
