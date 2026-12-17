LiftClub
Daily commuter lift club in South Africa

Share the ride, split the cost. LiftClub connects commuters with verified drivers who already drive their route.

Getting Started

You need Node.js 20.9.0 or newer.

1. Install dependencies
   npm install

2. Set up environment
   Copy .env.example to .env.local and add your Supabase credentials. To enable Nala AI, also set the server-side OPENAI_API_KEY.

   Email-code sign-in uses Supabase Auth. Configure the Magic Link email template to show `{{ .Token }}` and configure a working email provider in Supabase.

3. Run the dev server
   npm run dev

4. Open http://localhost:3000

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

Review migrations against the target Supabase project's schema before applying them. The hosted LiftClub project was updated through migration 0021 in the Supabase SQL Editor. Migrations 0016 and 0017 were applied first to expand existing enums and reconcile the hosted schema; migration 0017 creates `vehicles` if it is missing. Existing legacy tables were left intact.
Nala AI requires `supabase/migrations/0018_nala_request_limit.sql` for its per-user request limit. Verification status notifications require `supabase/migrations/0019_driver_verification_notifications.sql`. Profile editing requires `supabase/migrations/0020_update_own_profile.sql`.
Ride request creation and driver responses use atomic transactions from `supabase/migrations/0021_atomic_ride_requests.sql`.
