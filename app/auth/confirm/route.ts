import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/server";

// Where links in Supabase's emails land: sign-up confirmation and password reset.
// Handles both link styles:
//  - ?token_hash=…&type=… from a customised email template (works on any device)
//  - ?code=… from Supabase's default templates (works only in the browser that asked for the email)
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"));
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  if (!searchParams.get("error_code")) {
    const supabase = await createClient();
    const { error } = tokenHash && type
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : code
        ? await supabase.auth.exchangeCodeForSession(code)
        : { error: true };

    if (!error) {
      const destination = type === "recovery" ? "/reset-password" : next;
      return NextResponse.redirect(new URL(destination, request.url));
    }
  }

  const failed = new URL("/sign-in", request.url);
  failed.searchParams.set("error", "link");
  return NextResponse.redirect(failed);
}
