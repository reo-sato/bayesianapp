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

3. Apply the database migrations in order, via Supabase Dashboard → SQL
   Editor:
   1. `supabase/migrations/0001_experiments.sql` — creates `experiments`
      and `metrics` with RLS.
   2. `supabase/migrations/0002_runs.sql` — creates `runs` (per-arm CVR
      observations stored as an append-only log) with RLS.

4. Create a test user in Supabase (Authentication → Users → Add user) since
   the MVP does not include a sign-up screen yet.

5. Start the dev server:

   ```bash
   pnpm dev
   ```

   Open http://localhost:3000 — you will be redirected to `/login`.

## Scripts

- `pnpm dev` — start the dev server
- `pnpm build` — production build
- `pnpm start` — run the production build
- `pnpm lint` — run ESLint

## Data model notes

- `metrics.role` is either `primary` or `guardrail` — the metric's purpose
  inside the experiment.
- `metrics.value_type` is the underlying data shape (`binary`, `continuous`,
  `count`). MVP only collects `binary` (CVR), but the column is in place so
  later metric types can be added without a schema change.
- `metrics.unit` is a free-form display unit (`rate`, `seconds`, `usd`, …).
- **Bayesian A/B (primary metric, CVR only)**: posteriors are
  `Beta(1 + conversions, 1 + visitors - conversions)` (prior `Beta(1, 1)`).
  `P(B beats A)` and `expected loss if choosing B = E[max(θ_A - θ_B, 0)]`
  are estimated with **50,000 Monte Carlo samples** per request, in
  `src/lib/stats/beta.ts`. No external stats library.
- **MVP decision rules** (fixed; the free-text `launch_condition` /
  `stop_condition` are shown but not parsed):
  - `Launch condition` is `Met` when both arms have a latest run and
    `P(B beats A) ≥ 0.95`.
  - `Stop condition` is `Met` when both arms have a latest run and each
    arm has `visitors ≥ 100`.
  - Otherwise `Not met`, or `Insufficient data` when a latest run is
    missing for either arm.
- `runs` is append-only. Each row is one observation of `(experiment_id,
  arm, visitors, conversions)`. The detail page shows the latest row per
  arm; history views will come later.
- `metrics.guardrail_threshold_pct` is **percent deterioration only** in MVP:
  e.g. `2` means "I am willing to accept up to a 2% degradation on this
  metric." Absolute-value and expected-loss thresholds will be modeled as
  separate columns when they are added.

## Layout

```
src/
  app/
    login/page.tsx                  # Sign-in page
    dashboard/page.tsx              # Protected landing page
    experiments/
      page.tsx                      # List of the user's experiments
      [id]/
        page.tsx                    # Experiment detail + latest A/B results
        result-form.tsx             # Client form to record a run
        actions.ts                  # Server Action to insert into runs
      new/
        page.tsx                    # New experiment page
        experiment-form.tsx         # Client form
        actions.ts                  # Server Action to create experiment + metrics
    auth/signout/route.ts           # POST endpoint to sign out
    page.tsx                        # Redirects based on auth state
    layout.tsx
  components/
    auth/login-form.tsx             # Client component for sign-in
  lib/
    db/types.ts                     # Hand-written DB row types
    supabase/
      client.ts                     # Browser Supabase client
      server.ts                     # Server Supabase client (RSC / route handlers)
      middleware.ts                 # Session-refresh helper
middleware.ts                       # Refreshes Supabase session on every request
supabase/migrations/                # SQL applied manually in Supabase SQL Editor
```
