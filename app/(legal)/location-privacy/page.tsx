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
      updated="17 December 2026"
      current="/location-privacy"
      summary="LiftClub keeps ride and pickup points. During an active ride, you can choose to share your live location with ride participants. We keep only the latest point and remove it when you stop sharing or the ride ends."
    >
      <Section title="What we keep">
        <ul>
          <li>
            <strong>Rides:</strong> the start and end points a driver enters,
            such as &ldquo;Braamfontein&rdquo; and &ldquo;Sandton&rdquo;, and
            optionally a point on the map for each.
          </li>
          <li>
            <strong>Bookings:</strong> the pickup and drop-off addresses a
            rider enters, plus their geocoded coordinates.
          </li>
          <li>
            <strong>Live trip location:</strong> only when you choose to share
            during an active ride. LiftClub stores your latest point, replaces
            it as you move, and removes it when you stop sharing or the ride ends.
          </li>
        </ul>
        <p>
          We do <strong>not</strong> collect location in the background. Your
          browser asks for location permission when you choose to start sharing.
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
          <li>
            A live point is visible only to participants in that active ride.
          </li>
          <li>Signed-out visitors can&apos;t see any rides, bookings or locations.</li>
        </ul>
      </Section>

      <Section title="Who we share it with">
        <p>
          We do not sell location information or share it with advertisers.
          We send ride start and destination addresses and booking pickup and
          drop-off addresses to Google Maps Platform to geocode them and
          calculate driving times for stop ordering. We do not send live
          location-sharing updates to Google Maps. Loading an optional
          OpenStreetMap preview sends the displayed coordinates to
          OpenStreetMap. LiftClub does not automatically send your location
          to emergency services or trusted contacts. If you are in immediate
          danger, call 112 or SAPS 10111.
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
