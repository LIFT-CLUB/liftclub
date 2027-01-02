import type { createClient } from "@/lib/supabase/server";

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

export async function getProfileRole(supabase: ServerSupabaseClient, userId: string) {
  const { data, error } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  return { role: data?.role ?? null, error };
}

export async function getAppAdminStatus(supabase: ServerSupabaseClient) {
  const { data, error } = await supabase.rpc("is_app_admin");
  return { isAdmin: data === true, error };
}
