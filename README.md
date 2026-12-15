LiftClub
Daily commuter lift club in South Africa

Share the ride, split the cost. LiftClub connects commuters with verified drivers who already drive their route.

Getting Started

You need Node.js 20.9.0 or newer.

1. Install dependencies
   npm install

2. Set up environment
   Copy .env.example to .env.local and add your Supabase credentials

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

Review migrations against the target Supabase project's schema before applying them. The recent feature migrations target the schema in this repository and have not been applied to the separate hosted project.
