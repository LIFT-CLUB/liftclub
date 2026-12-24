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

   Signup confirmation uses Supabase Auth. In Authentication > Email Templates, configure the Confirm signup template to include `{{ .Token }}`; otherwise the default template sends a link rather than a visible code. Email-code sign-in uses the separate Magic Link template, which should also include `{{ .Token }}`. Configure a working SMTP provider in Authentication > SMTP Settings; Supabase's default email service has restricted delivery.

   For deployment, add the environment variables from `.env.example` in your hosting provider's project settings; do not commit `.env.local`. Set `NEXT_PUBLIC_SITE_URL` to the deployed app's canonical origin, or leave it blank to use the request origin. Google OAuth credentials belong in Supabase Authentication > Providers, not the app environment.

   Google sign-in is free through Supabase Auth:

   1. In Supabase Dashboard, open Authentication > Providers and enable Google.
   2. Create an OAuth 2.0 Client ID at Google Cloud Console > APIs & Services > Credentials, with application type `Web application`.
   3. Add the Supabase callback URL shown in the provider settings to Google under Authorized redirect URIs. It is usually `https://<project-ref>.supabase.co/auth/v1/callback`.
   4. Paste the Google Client ID and Client Secret into the Supabase Google provider settings.
   5. In Supabase Dashboard > Authentication > URL Configuration, set the Site URL and add production and local redirect URLs. For local development, set the Site URL to `http://localhost:3000` and add `http://localhost:3000/auth/callback` to Redirect URLs.

   Google OAuth sign-in does not require a Google Maps API key. Google Maps Geocoding and Routes APIs are separate services and may incur usage charges after their free credit or allowance is used.

   Location autocomplete uses a curated local list of Gauteng towns and suburbs plus locations from upcoming published rides. Results match from the beginning of the name after the first character; users can still enter custom addresses. It does not call the paid Google Places API.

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

Women-only trips remain disabled pending legal review of equality-law and POPIA implications. Paystack is also not configured: no live checkout or recurring payment is available until valid provider credentials and production setup are supplied.
