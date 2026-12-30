LiftClub
Daily commuter lift club in South Africa

Share the ride, split the cost. LiftClub connects commuters with verified drivers who already drive their route.

Getting Started

You need Node.js 20.9.0 or newer.

1. Install dependencies
   npm install

2. Set up environment
   Copy .env.example to .env.local and add your Supabase credentials. To enable Nala AI, set the server-side OPENAI_API_KEY.

   For no-billing Maps prototyping, get a [Google Maps Demo Key](https://developers.google.com/maps/billing-and-pricing/demo-key-setup). It requires a personal Google Account, is intended for testing/prototyping (not production), and allows up to 100 requests per day to each supported API; requests pause at the limit without charges. Keep the key server-side in `GOOGLE_MAPS_API_KEY` and set `GOOGLE_MAPS_DEMO_MODE=true`. The app uses Geocoding v4 and Routes Compute Routes in this mode. Google’s Demo Key does not support Compute Route Matrix, so passenger stops are displayed in request order rather than optimized by road time. A standard Maps key can enable road-time stop optimization with `GOOGLE_MAPS_DEMO_MODE=false`, but requires billing and may incur pay-as-you-go charges beyond applicable free usage caps.

   Signup confirmation uses Supabase Auth. In Authentication > Email Templates, configure the Confirm signup template to include `{{ .Token }}`; otherwise the default template sends a link rather than a visible code. Email-code sign-in uses the separate Magic Link template, which should also include `{{ .Token }}`. Configure a working SMTP provider in Authentication > SMTP Settings; Supabase's default email service has restricted delivery. For Resend, use the SMTP password from a valid API key and a sender address on a domain verified in Resend. The `onboarding@resend.dev` test sender is not suitable for general customer signups. Do not disable email confirmation to work around delivery failures.

    In-app booking voice calls use Daily Prebuilt. Add a server-side `DAILY_API_KEY` in local and deployment settings; never expose it with a `NEXT_PUBLIC_` prefix. Calls use private, expiring rooms with video, recording, and screen sharing disabled. Users still need to grant microphone access in their browser.

    Paystack checkout requires server-side `PAYSTACK_SECRET_KEY` and `SUPABASE_SERVICE_ROLE_KEY`, plus `NEXT_PUBLIC_SITE_URL`. Run migration `0038_paystack_payments.sql`, configure the Paystack webhook URL as `https://lftclub.co.za/api/payments/webhook`, and use a ZAR-enabled Paystack account for `ZAR` transactions. Never expose the secret key or put it in a `NEXT_PUBLIC_` variable.

   For deployment, add the environment variables from `.env.example` in your hosting provider's project settings; do not commit `.env.local`. Set production `NEXT_PUBLIC_SITE_URL` to `https://lftclub.co.za`; keep `http://localhost:3000` in local development. Add and verify `lftclub.co.za` in Resend, publish the DNS records Resend provides at the domain registrar, and configure Supabase Auth SMTP with a verified sender address on `lftclub.co.za`. Google OAuth credentials belong in Supabase Authentication > Providers, not the app environment.

   Google sign-in is free through Supabase Auth:

   1. In Supabase Dashboard, open Authentication > Providers and enable Google.
   2. Create an OAuth 2.0 Client ID at Google Cloud Console > APIs & Services > Credentials, with application type `Web application`.
   3. Add the Supabase callback URL shown in the provider settings to Google under Authorized redirect URIs. It is usually `https://<project-ref>.supabase.co/auth/v1/callback`.
   4. Paste the Google Client ID and Client Secret into the Supabase Google provider settings.
   5. In Supabase Dashboard > Authentication > URL Configuration, set the Site URL and add production and local redirect URLs. For local development, set the Site URL to `http://localhost:3000` and add `http://localhost:3000/auth/callback` to Redirect URLs.

   Google OAuth sign-in does not require a Google Maps API key. Google Maps Geocoding and Routes APIs are separate services and may incur usage charges after their free credit or allowance is used.

   Location entry uses curated Gauteng town, suburb, campus, and mall suggestions, plus Google Places Autocomplete across South Africa. Selecting a Google place confirms its full address and coordinates. Custom addresses can be confirmed with Google Geocoding. Driving estimates use Google Routes and depend on the server-side Maps key.

3. Run the dev server
   npm run dev

4. Open http://localhost:3000

Android users can install the HTTPS-hosted site from their browser using its web app manifest. A Google Play release additionally needs a production site URL and a signed Android package; the Capacitor/Play Store package is not configured yet.

Tech Stack

Next.js 16
React 19
Supabase (auth, database, storage)
Tailwind CSS 4
TypeScript

Project Structure

app/ - Next.js app router pages
lib/ - Shared utilities and server actions
supabase/ - Database migrations
public/ - Static assets

Database migrations

Review migrations against the target Supabase project's schema before applying them. The hosted LiftClub project was updated through migration 0027 in the Supabase SQL Editor. Migrations 0016 and 0017 were applied first to expand existing enums and reconcile the hosted schema; migration 0017 creates `vehicles` if it is missing. Migrations 0023–0027 were then applied and their resulting columns, tables, and functions verified. Existing legacy tables were left intact.
Nala AI requires `supabase/migrations/0018_nala_request_limit.sql` for its per-user request limit. Verification status notifications require `supabase/migrations/0019_driver_verification_notifications.sql`. Profile editing requires `supabase/migrations/0020_update_own_profile.sql`.
Ride request creation and driver responses use atomic transactions from `supabase/migrations/0021_atomic_ride_requests.sql`.
Passenger pickup and drop-off addresses and their coordinates require `supabase/migrations/0022_booking_route_stops.sql`. Google Maps receives the entered route and stop locations for geocoding and driving-time calculations; see the location privacy page for details. Keep `GOOGLE_MAPS_API_KEY` server-side. Road-time stop optimization requires a standard key with Routes Compute Route Matrix enabled; the no-billing Demo Key lists stops in passenger-request order instead.
Fixed distance-based fares and cent-accurate driver/company splits require `supabase/migrations/0023_fixed_distance_pricing.sql`. Rider accounts that upgrade to driver onboarding and can continue booking rides require `supabase/migrations/0024_driver_onboarding.sql`. Apply these migrations only to the intended development Supabase project before using the updated ride and onboarding flows.
Recurring booking requests require `supabase/migrations/0025_recurring_bookings.sql` after migrations 0021–0024. The pilot allows one- or two-week series, skips South African public holidays, and matches existing rides from the same driver and route within one hour of the selected departure. Return series also require a later reverse-route trip from that driver on each selected date. Drivers approve or decline the series as a group; riders can cancel each individual trip under the existing cancellation rules. Recurring bookings currently do not collect payments: Paystack checkout and automatic charges are not implemented.

Vehicle roadworthiness checks require `supabase/migrations/0026_vehicle_compliance.sql` after migration 0025. Each vehicle needs an approved registration document, a current licence disc, current insurance documentation, and either a roadworthy certificate dated within 12 months or an administrator-approved, timestamped checklist covering tyres, brakes, lights, and seatbelts within the last 30 days. Vehicle-issue reports pause that vehicle until its documents are reviewed again. Insurance-document wording should receive legal review before production use.

Mutual driver/rider ratings require `supabase/migrations/0027_mutual_ratings.sql` after migration 0026. Both parties can submit a 1–5 star rating, optional short review, and quick tags (`On time`, `No-show`, `Safe driving`, `Rude`). Ratings remain hidden from the other party until both submit or 48 hours after ride completion. Public scores use a Bayesian average with a five-review prior based on the visible global mean; unreviewed rides are not included. Safety incidents are reported separately and do not become ratings.

Migration `0028_accepted_ride_locations.sql` enables public reads of scheduled ride listings under row-level security and lets accepted riders access opt-in live locations before a ride starts. Apply it after migration 0027.
Migration `0029_realtime_trip_updates.sql` enables Supabase Realtime for participant-only chat, location, and notification changes and notifies accepted riders when the driver starts a ride. Apply it after migration 0028. Live trip ETAs use the server-side Google Routes API key; browser notification permission is optional and must be enabled by each user.
Migration `0030_booking_voice_calls.sql` creates participant-only call sessions and incoming/missed-call notifications. Apply it after migration 0029.
Migration `0031_booking_pickup_verification.sql` gives each accepted booking a rider-only, six-digit pickup PIN and prevents a driver from starting until every accepted rider's code has been verified. The database limits incorrect entries to five attempts before a 15-minute lock. Apply it after migration 0030.
Migration `0032_additive_app_admin_access.sql` adds a separate app-admin grant table without changing a person's rider or driver role. It grants app-admin access to the existing `poomeigh503@gmail.com` profile and keeps admin assignment out of the app. The admin dashboard can invite standard rider accounts; invitations require the server-only `SUPABASE_SERVICE_ROLE_KEY` and configured Supabase email delivery. Apply it after migration 0031.
Migration `0033_document_level_driver_reviews.sql` adds per-document review feedback and audit history, supports non-rejection requests for clearer replacement uploads, accepts Green Book or Smart Card registration-certificate formats, and blocks ride requests and acceptance when driver identity or vehicle compliance is not currently approved. Apply it after migration 0032. Existing registration documents remain valid; their format is shown as unspecified until replaced with a newly typed upload.
Migration `0034_exclusive_app_admin_roles.sql` makes every app-admin profile role exclusive: admin grants promote the profile to `admin`, active admins cannot use rider or driver roles, and revoking a grant restores the prior role. Admin sign-in defaults to the admin dashboard. Apply it after migration 0033.
Migration `0035_public_active_ride_vehicle_search.sql` grants anonymous ride search access only to the public vehicle display fields. The existing row-level-security policy still limits those results to active vehicles. Apply it after migration 0034.
Migration `0036_track_accepted_bookings.sql` restricts live trip-location access to accepted participants and clears shared locations when a ride or booking ends. Apply it after migration 0035.
Migration `0037_public_search_driver_profiles.sql` lets anonymous ride search display only the names of approved drivers with currently available, compliant rides. It grants access only to profile IDs and names, not private profile fields. Apply it after migration 0036.

Women-only trips remain disabled pending legal review of equality-law and POPIA implications. Paystack is also not configured: no live checkout or recurring payment is available until valid provider credentials and production setup are supplied.
