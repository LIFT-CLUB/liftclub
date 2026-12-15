import type { Metadata } from "next";
import { LegalPage, Section } from "../_components/legal-page";

export const metadata: Metadata = {
  title: "Location privacy | LiftClub",
  description: "What location information LiftClub keeps, who can see it and how to remove it.",
};

export default function LocationPrivacyPage() {
  return (
    <LegalPage
      title="Location privacy"
      updated="12 December 2026"
      current="/location-privacy"
      summary="LiftClub only keeps the places you type in: a ride's start and end points and your pickup point. We don't track your phone's location, and we never sell location information."
    >
      <Section title="What we keep">
        <ul>
          <li>
            <strong>Rides:</strong> the start and end points a driver enters,
            such as &ldquo;Braamfontein&rdquo; and &ldquo;Sandton&rdquo;, and
            optionally a point on the map for each.
          </li>
          <li>
            <strong>Bookings:</strong> the pickup point a rider enters, and
            optionally a point on the map for it.
          </li>
        </ul>
        <p>
          We do <strong>not</strong> track your device&apos;s live location or
          collect location in the background. If we ever add live trip
          tracking, we will ask for your permission first and update this notice.
        </p>
      </Section>

      <Section title="Who can see it">
        <ul>
          <li>
            The route and departure time of an upcoming ride are visible to
            signed-in LiftClub members, so riders can find it.
          </li>
          <li>
            Your pickup point is visible only to you, the driver of that ride,
            and our admin team.
          </li>
          <li>Signed-out visitors can&apos;t see any rides, bookings or locations.</li>
        </ul>
      </Section>

      <Section title="Who we share it with">
        <p>
          LiftClub does not sell location information or share it with
          advertisers. You can choose to send a trip&apos;s route and departure
          time to a trusted contact using your device&apos;s messaging app. This
          does not include live location, and LiftClub does not receive an SOS
          alert when you call emergency services.
        </p>
      </Section>

      <Section title="How long we keep it">
        <p>
          We keep rides and bookings while your account is open, so you can see
          your trip history. When you delete your account, your rides,
          bookings and pickup points are deleted with it.
        </p>
      </Section>

      <Section title="Your rights">
        <p>
          Under the Protection of Personal Information Act (POPIA) you may ask
          to see the personal information we hold about you, ask us to correct
          it, or ask us to delete it. You may also complain to the Information
          Regulator.
        </p>
      </Section>
    </LegalPage>
  );
}
