import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export function getPaystackSecret() {
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secret) throw new Error("Paystack is not configured.");
  return secret;
}

export function getAdminSupabaseClient() {
  const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!projectUrl || !serviceRoleKey) {
    throw new Error("Supabase service role access is not configured.");
  }
  return createSupabaseClient(projectUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function initializePaystackTransaction(input: {
  email: string;
  amountCents: number;
  reference: string;
  callbackUrl: string;
  bookingId: string;
  riderId: string;
}) {
  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getPaystackSecret()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: input.email,
      amount: input.amountCents,
      currency: "ZAR",
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: {
        booking_id: input.bookingId,
        rider_id: input.riderId,
        app: "LiftClub",
      },
    }),
  });

  const payload = await response.json();
  if (!response.ok || !payload.status) {
    throw new Error(payload.message || "Could not start Paystack checkout.");
  }
  return payload.data as { authorization_url: string; access_code: string; reference: string };
}

export async function verifyPaystackTransaction(reference: string) {
  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: { Authorization: `Bearer ${getPaystackSecret()}` },
      cache: "no-store",
    },
  );
  const payload = await response.json();
  if (!response.ok || !payload.status) {
    throw new Error(payload.message || "Could not verify Paystack payment.");
  }
  return payload.data as {
    reference: string;
    status: string;
    amount: number;
    currency: string;
    paid_at?: string;
  };
}
