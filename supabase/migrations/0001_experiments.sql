-- Task 2: experiments + metrics
-- Apply via Supabase Dashboard → SQL Editor (no Supabase CLI yet).

create extension if not exists pgcrypto;

-- experiments -----------------------------------------------------------------
create table experiments (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references auth.users(id) on delete cascade,
  name              text not null,
  hypothesis        text,
  status            text not null default 'draft'
                    check (status in ('draft', 'running', 'decided')),
  launch_condition  text not null,
  stop_condition    text not null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index experiments_owner_id_idx on experiments(owner_id);

-- metrics ---------------------------------------------------------------------
create table metrics (
  id                       uuid primary key default gen_random_uuid(),
  experiment_id            uuid not null references experiments(id) on delete cascade,
  name                     text not null,
  role                     text not null
                           check (role in ('primary', 'guardrail')),
  value_type               text not null default 'binary'
                           check (value_type in ('binary', 'continuous', 'count')),
  unit                     text not null default 'rate',
  direction                text not null
                           check (direction in ('increase', 'decrease')),
  guardrail_threshold_pct  numeric,
  created_at               timestamptz not null default now(),
  -- MVP: guardrail_threshold_pct is a percent deterioration threshold (e.g. 2.0
  -- = "allow up to 2% degradation"). Required only for guardrail metrics.
  check (
    (role = 'guardrail' and guardrail_threshold_pct is not null)
    or (role = 'primary' and guardrail_threshold_pct is null)
  )
);

create index metrics_experiment_id_idx on metrics(experiment_id);

-- At most one primary metric per experiment.
create unique index metrics_one_primary_per_experiment_idx
  on metrics(experiment_id) where role = 'primary';

-- RLS -------------------------------------------------------------------------
alter table experiments enable row level security;
alter table metrics enable row level security;

create policy experiments_select on experiments
  for select to authenticated
  using (owner_id = auth.uid());

create policy experiments_insert on experiments
  for insert to authenticated
  with check (owner_id = auth.uid());

create policy experiments_update on experiments
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy experiments_delete on experiments
  for delete to authenticated
  using (owner_id = auth.uid());

create policy metrics_select on metrics
  for select to authenticated
  using (
    exists (
      select 1 from experiments e
      where e.id = metrics.experiment_id and e.owner_id = auth.uid()
    )
  );

create policy metrics_insert on metrics
  for insert to authenticated
  with check (
    exists (
      select 1 from experiments e
      where e.id = metrics.experiment_id and e.owner_id = auth.uid()
    )
  );

create policy metrics_update on metrics
  for update to authenticated
  using (
    exists (
      select 1 from experiments e
      where e.id = metrics.experiment_id and e.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from experiments e
      where e.id = metrics.experiment_id and e.owner_id = auth.uid()
    )
  );

create policy metrics_delete on metrics
  for delete to authenticated
  using (
    exists (
      select 1 from experiments e
      where e.id = metrics.experiment_id and e.owner_id = auth.uid()
    )
  );
