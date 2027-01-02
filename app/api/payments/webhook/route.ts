import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminSupabaseClient, getPaystackSecret } from "@/lib/payments/paystack";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature." }, { status: 401 });
  }

  const expected = createHmac("sha512", getPaystackSecret()).update(rawBody).digest("hex");
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (
    signatureBuffer.length !== expectedBuffer.length
    || !timingSafeEqual(signatureBuffer, expectedBuffer)
  ) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let event: {
    event?: string;
    data?: {
      reference?: string;
      status?: string;
      amount?: number;
      currency?: string;
      paid_at?: string;
      metadata?: { booking_id?: string; rider_id?: string };
    };
  };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  if (event.event !== "charge.success" || !event.data?.reference) {
    return NextResponse.json({ received: true });
  }

  try {
    const admin = getAdminSupabaseClient();
    const { data: transaction } = await admin
      .from("payment_transactions")
      .select("id, booking_id, rider_id, amount_cents")
      .eq("reference", event.data.reference)
      .maybeSingle();
    if (!transaction) {
      return NextResponse.json({ received: true });
    }

    const metadata = event.data.metadata;
    if (
      metadata?.booking_id && metadata.booking_id !== transaction.booking_id
      || metadata?.rider_id && metadata.rider_id !== transaction.rider_id
      || event.data.currency !== "ZAR"
      || event.data.amount !== transaction.amount_cents
      || event.data.status !== "success"
    ) {
      return NextResponse.json({ received: true });
    }

    await admin
      .from("payment_transactions")
      .update({
        status: "paid",
        paystack_status: event.data.status,
        paid_at: event.data.paid_at ?? new Date().toISOString(),
        raw_payload: event,
        updated_at: new Date().toISOString(),
      })
      .eq("id", transaction.id);
  } catch {
    return NextResponse.json({ error: "Could not process webhook." }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
