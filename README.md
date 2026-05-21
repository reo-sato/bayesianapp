# bayesianapp

Bayesian Experiment Decision OS — see `PRD` for product details.

This repository currently contains the Task 1 foundation: Next.js (App Router) +
TypeScript + Tailwind CSS + Supabase Auth, with a login page and a protected
`/dashboard`.

## Prerequisites

- Node.js 20+
- pnpm 9+
- A Supabase project (free tier is fine)

## Setup

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Copy the env template and fill in values from your Supabase project
   (Project Settings → API):

   ```bash
   cp .env.example .env.local
   ```

   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

3. Create a test user in Supabase (Authentication → Users → Add user) since
   the MVP does not include a sign-up screen yet.

4. Start the dev server:

   ```bash
   pnpm dev
   ```

   Open http://localhost:3000 — you will be redirected to `/login`.

## Scripts

- `pnpm dev` — start the dev server
- `pnpm build` — production build
- `pnpm start` — run the production build
- `pnpm lint` — run ESLint

## Layout

```
src/
  app/
    login/page.tsx        # Sign-in page
    dashboard/page.tsx    # Protected page
    auth/signout/route.ts # POST endpoint to sign out
    page.tsx              # Redirects based on auth state
    layout.tsx
  components/
    auth/login-form.tsx   # Client component for sign-in
  lib/
    supabase/
      client.ts           # Browser Supabase client
      server.ts           # Server Supabase client (RSC / route handlers)
      middleware.ts       # Session-refresh helper
middleware.ts             # Refreshes Supabase session on every request
```
