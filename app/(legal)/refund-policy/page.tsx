import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Section } from "../_components/legal-page";

export const metadata: Metadata = {
  title: "Refund Policy | LiftClub",
  description: "When you get your money back if a trip is cancelled.",
};

export default function RefundPolicyPage() {
  return (
    <LegalPage
      title="Refund Policy"
      updated="12 December 2026"
      current="/refund-policy"
      summary="If your driver cancels, you get your money back in full. If you cancel at least 2 hours before departure, you get your money back in full. Cancelling later than that may cost you."
    >
      <Section title="Who this applies to">
        <p>
          This policy covers seats paid for by card through LiftClub. Your price
          is fixed when you request a seat: the number of seats times the
          driver&apos;s price per seat.
        </p>
      </Section>

      <Section title="If the driver cancels">
        <ul>
          <li>
            If the driver cancels your booking, or cancels the whole ride, you
            get a <strong>full refund</strong> to the card you paid with. You
            don&apos;t need to ask for it.
          </li>
          <li>We notify you as soon as the driver cancels, so you can book another ride.</li>
        </ul>
      </Section>

      <Section title="If the driver declines or doesn't answer">
        <p>
          If the driver declines your request, or doesn&apos;t answer within 15
          minutes, the booking doesn&apos;t go ahead and you are not charged for it.
        </p>
      </Section>

      <Section title="If you cancel">
        <ul>
          <li>
            <strong>2 hours or more before departure:</strong> full refund.
          </li>
          <li>
            <strong>Less than 2 hours before departure:</strong> the booking is
            marked as a late cancellation and may not be refunded in full,
            because your driver has held the seat for you.
          </li>
          <li>You can cancel a request that the driver hasn&apos;t answered yet at any time, free of charge.</li>
        </ul>
      </Section>

      <Section title="How long refunds take">
        <p>
          We start your refund as soon as the booking is cancelled. Card
          refunds usually reach your account within 5 to 10 business days,
          depending on your bank.
        </p>
      </Section>

      <Section title="Problems with a trip">
        <p>
          If a trip didn&apos;t happen as agreed, for example the driver never
          arrived, report it in the app from your booking. Our team will review
          it and may refund you. See our <Link href="/terms">Terms &amp; Conditions</Link>{" "}
          for how reports are handled.
        </p>
      </Section>
    </LegalPage>
  );
}
