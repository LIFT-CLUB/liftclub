import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { nextPathForRole, safeNextPath } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  if (!code || searchParams.has("error")) {
    return NextResponse.redirect(new URL("/sign-in?error=google", request.url));
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    return NextResponse.redirect(new URL("/sign-in?error=google", request.url));
  }

  const cookieStore = await cookies();
  const requestedRole = cookieStore.get("liftclub-oauth-role")?.value;
  cookieStore.delete("liftclub-oauth-role");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();
  if (profileError || !profile) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/sign-in?error=google", request.url));
  }

  let role = profile.role;
  const isNewAccount = Date.now() - new Date(data.user.created_at).getTime() < 10 * 60 * 1000;
  if (isNewAccount && (requestedRole === "driver" || requestedRole === "rider") && role !== requestedRole) {
    const { error: roleError } = await supabase.rpc("set_initial_signup_role", {
      requested_role: requestedRole,
    });
    if (roleError) {
      await supabase.auth.signOut();
      return NextResponse.redirect(new URL("/sign-in?error=google", request.url));
    }
    role = requestedRole;
  }

  const next = safeNextPath(searchParams.get("next"));
  return NextResponse.redirect(new URL(nextPathForRole(role, next), request.url));
}
