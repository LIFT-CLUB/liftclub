import { NextRequest, NextResponse } from "next/server";
import { getAdminSupabaseClient, verifyPaystackTransaction } from "@/lib/payments/paystack";

export async function GET(request: NextRequest) {
  const reference = request.nextUrl.searchParams.get("reference");
  const bookingId = request.nextUrl.searchParams.get("bookingId");
  if (!reference || !bookingId) {
    return NextResponse.redirect(new URL("/account/rides", request.url));
  }

  try {
    const admin = getAdminSupabaseClient();
    const { data: transaction } = await admin
      .from("payment_transactions")
      .select("id, booking_id, amount_cents")
      .eq("reference", reference)
      .eq("booking_id", bookingId)
      .maybeSingle();
    if (!transaction) {
      return NextResponse.redirect(new URL(`/account/rides/${bookingId}?payment=failed`, request.url));
    }

    const verification = await verifyPaystackTransaction(reference);
    if (
      verification.status === "success"
      && verification.currency === "ZAR"
      && verification.amount === transaction.amount_cents
    ) {
      await admin
        .from("payment_transactions")
        .update({
          status: "paid",
          paystack_status: verification.status,
          paid_at: verification.paid_at ?? new Date().toISOString(),
          raw_payload: verification,
          updated_at: new Date().toISOString(),
        })
        .eq("id", transaction.id);
      return NextResponse.redirect(new URL(`/account/rides/${bookingId}?payment=success`, request.url));
    }

    await admin
      .from("payment_transactions")
      .update({
        status: verification.status === "abandoned" ? "abandoned" : "failed",
        paystack_status: verification.status,
        raw_payload: verification,
        updated_at: new Date().toISOString(),
      })
      .eq("id", transaction.id);
  } catch {
    return NextResponse.redirect(new URL(`/account/rides/${bookingId}?payment=failed`, request.url));
  }

  return NextResponse.redirect(new URL(`/account/rides/${bookingId}?payment=failed`, request.url));
}
