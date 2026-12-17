import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Section } from "../_components/legal-page";

export const metadata: Metadata = {
  title: "Terms & Conditions | LiftClub",
  description: "The rules for using LiftClub as a rider or a driver.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms & Conditions"
      updated="12 December 2026"
      current="/terms"
      summary="LiftClub connects commuters with private drivers who are already making the same trip. By creating an account you agree to these terms. Please read them with our Refund Policy and Location privacy notice."
    >
      <Section title="1. What LiftClub is">
        <p>
          LiftClub is a matching platform. We help riders find drivers going the
          same way and help them agree on a seat and a price. <strong>We are not a
          transport operator</strong>, and drivers are not our employees or agents.
          Each trip is arranged between the rider and the driver.
        </p>
      </Section>

      <Section title="2. Your account">
        <ul>
          <li>You must be at least 18 years old to use LiftClub.</li>
          <li>Give us accurate details and keep your phone number up to date.</li>
          <li>You may hold one account, and you are responsible for what happens on it.</li>
          <li>You may start as a rider and use the same account to begin driver onboarding later.</li>
        </ul>
      </Section>

      <Section title="3. Drivers">
        <p>Before you can post a ride, you must:</p>
        <ul>
          <li>hold a valid driver&apos;s licence, and a PrDP where the law requires one;</li>
          <li>drive a roadworthy, licensed and insured vehicle;</li>
          <li>upload your driver&apos;s licence, PrDP, ID document, vehicle registration, licence disc, roadworthy certificate and insurance;</li>
          <li>have your account and vehicle approved by our team.</li>
        </ul>
        <p>
          Keep your documents current. We may reject a document, or suspend a
          driver or vehicle, if documents expire or are found to be invalid.
        </p>
      </Section>

      <Section title="4. Riders">
        <ul>
          <li>Be at your pickup point on time.</li>
          <li>Treat your driver and other riders with respect.</li>
          <li>Pay the price you agreed to when you requested your seat.</li>
        </ul>
      </Section>

      <Section title="5. Bookings and prices">
        <ul>
          <li>The fare is calculated automatically at R6.50 per seat-kilometre using the posted route distance. Drivers cannot set or override the rate.</li>
          <li>Of the rider rate, R4.50 per seat-kilometre is allocated to the driver and R2.00 is LiftClub&apos;s gross contribution before operating costs, taxes, refunds and payment-processing costs.</li>
          <li>You can request up to four seats on a ride. Your total is the calculated per-seat fare multiplied by the number of seats and is shown before you send the request.</li>
          <li>Commuter packages are priced per seat for 5 one-way trips (weekly), 10 one-way trips (two weeks), or 20, 21 or 22 one-way trips (monthly), with no package discount.</li>
          <li>The driver has 15 minutes to accept or decline. If they don&apos;t answer in time, the request expires.</li>
          <li>A booking is confirmed only once the driver accepts it.</li>
        </ul>
      </Section>

      <Section title="6. Cancellations and refunds">
        <p>
          Riders and drivers can cancel in the app. How cancellations affect
          what you pay is set out in our <Link href="/refund-policy">Refund Policy</Link>.
        </p>
      </Section>

      <Section title="7. Ratings and reports">
        <p>
          Riders and drivers can rate each other within 7 days of a completed
          trip. Ratings must be honest and fair. Each rating stays hidden until
          both sides have rated, or 48 hours have passed.
        </p>
        <p>
          You can report harassment, unsafe driving, vehicle problems, no-shows
          or anything else that worries you. Our team reviews every report.
        </p>
      </Section>

      <Section title="8. Suspension">
        <p>
          We may suspend or close an account for harassment, unsafe driving,
          fraud, false documents or repeated breaches of these terms. In an
          emergency, always contact SAPS on 10111 first.
        </p>
      </Section>

      <Section title="9. Our responsibility">
        <p>
          We check drivers&apos; documents before approving them, but we cannot
          control how riders and drivers behave on a trip. To the extent the law
          allows, LiftClub is not liable for loss or harm caused by another
          rider or driver. Nothing in these terms limits your rights under the
          Consumer Protection Act or other South African law.
        </p>
      </Section>

      <Section title="10. Changes and governing law">
        <p>
          We may update these terms. If a change is significant, we will tell
          you in the app before it takes effect. These terms are governed by
          the laws of the Republic of South Africa.
        </p>
      </Section>
    </LegalPage>
  );
}
