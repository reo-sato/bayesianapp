-- Task 3: runs (per-arm CVR observations).
-- Apply via Supabase Dashboard → SQL Editor.

create table runs (
  id             uuid primary key default gen_random_uuid(),
  experiment_id  uuid not null references experiments(id) on delete cascade,
  arm            text not null check (arm in ('A', 'B')),
  visitors       integer not null check (visitors >= 0),
  conversions    integer not null check (conversions >= 0 and conversions <= visitors),
  recorded_at    timestamptz not null default now(),
  created_at     timestamptz not null default now()
);

create index runs_experiment_id_idx on runs(experiment_id);
create index runs_experiment_arm_recorded_at_idx
  on runs(experiment_id, arm, recorded_at desc);

alter table runs enable row level security;

create policy runs_select on runs
  for select to authenticated
  using (
    exists (
      select 1 from experiments e
      where e.id = runs.experiment_id and e.owner_id = auth.uid()
    )
  );

create policy runs_insert on runs
  for insert to authenticated
  with check (
    exists (
      select 1 from experiments e
      where e.id = runs.experiment_id and e.owner_id = auth.uid()
    )
  );

create policy runs_update on runs
  for update to authenticated
  using (
    exists (
      select 1 from experiments e
      where e.id = runs.experiment_id and e.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from experiments e
      where e.id = runs.experiment_id and e.owner_id = auth.uid()
    )
  );

create policy runs_delete on runs
  for delete to authenticated
  using (
    exists (
      select 1 from experiments e
      where e.id = runs.experiment_id and e.owner_id = auth.uid()
    )
  );
