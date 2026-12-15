"use server";

import { revalidatePath } from "next/cache";
import { normalisePhone } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/server";

export type TrustedContact = {
  id: string;
  name: string;
  phone: string;
};

export type SafetyActionState = {
  status?: "error" | "success";
  message?: string;
  errors?: Partial<Record<"name" | "phone", string>>;
};

export async function addTrustedContact(
  _previousState: SafetyActionState,
  formData: FormData
): Promise<SafetyActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const phoneInput = String(formData.get("phone") ?? "").trim();
  const phone = normalisePhone(phoneInput);

  const errors: SafetyActionState["errors"] = {};
  if (!name) errors.name = "Enter your contact's name.";
  else if (name.length > 80) errors.name = "Use 80 characters or fewer.";
  if (!phone) errors.phone = "Enter a South African mobile number, like 082 123 4567.";
  if (Object.keys(errors).length > 0) return { status: "error", errors };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to manage trusted contacts." };

  const { error } = await supabase.from("trusted_contacts").insert({
    user_id: userId,
    name,
    phone,
  });

  if (error?.code === "23505") {
    return { status: "error", message: "That phone number is already in your trusted contacts." };
  }
  if (error) return { status: "error", message: "Could not save this contact. Try again." };

  revalidateSafetyPages();
  return { status: "success", message: "Trusted contact saved." };
}

export async function removeTrustedContact(
  previousState: SafetyActionState,
  formData: FormData
): Promise<SafetyActionState> {
  if (previousState.status === "success") return previousState;

  const contactId = String(formData.get("contactId") ?? "");
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to manage trusted contacts." };
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(contactId)) {
    return { status: "error", message: "Invalid contact." };
  }

  const { error, count } = await supabase
    .from("trusted_contacts")
    .delete({ count: "exact" })
    .eq("id", contactId)
    .eq("user_id", userId);

  if (error) return { status: "error", message: "Could not remove this contact. Try again." };
  if (!count) return { status: "error", message: "Contact not found." };

  revalidateSafetyPages();
  return { status: "success", message: "Trusted contact removed." };
}

function revalidateSafetyPages() {
  revalidatePath("/account/safety");
  revalidatePath("/account/rides/[id]", "page");
  revalidatePath("/account/driver/rides/[id]", "page");
}
