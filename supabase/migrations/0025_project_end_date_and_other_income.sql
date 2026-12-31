-- 1. A project remembers the day it ended, shown in the "Ended" list. Projects completed before this have none
--    until you add it with the pencil.
-- 2. Income that is not from a client (scrap sale, commission, interest ...). Client payments stay in the
--    client's ledger; this money has no ledger and is counted in the dashboard's Revenue and Net.
--
-- Run once in the Supabase SQL editor. Safe to re-run.

alter table projects add column if not exists ended_on date;

create table if not exists other_income (
  id uuid primary key default gen_random_uuid(),
  income_date date not null default current_date,
  category text not null check (length(trim(category)) > 0),
  amount numeric(12,2) not null check (amount > 0),
  payment_mode text,
  note text,
  created_at timestamptz not null default now(),
  created_by text
);

create index if not exists idx_other_income_date on other_income(income_date);

alter table other_income enable row level security;
drop policy if exists "authenticated full access" on other_income;
create policy "authenticated full access" on other_income
  for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

notify pgrst, 'reload schema';
