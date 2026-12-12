import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// A new client per request: the auth cookies (and their no-cache headers)
// belong to the request that set them.
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Server Components can't set cookies. proxy.ts refreshes the
            // session on every request, so a write missed here is not lost.
          }
        },
      },
    },
  );
}
