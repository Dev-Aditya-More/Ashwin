-- Other daily expenses of the business (petrol, tea, rent, tools …): money paid out that belongs to no client,
-- labourer or vendor. Payments to and from those stay in their own ledgers; the Income & Expenses page shows
-- both together, month by month.
--
-- Run once in the Supabase SQL editor. Safe to re-run.
create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  expense_date date not null default current_date,
  category text not null check (length(trim(category)) > 0),
  amount numeric(12,2) not null check (amount > 0),
  payment_mode text,
  note text,
  created_at timestamptz not null default now(),
  created_by text
);

create index if not exists idx_expenses_date on expenses(expense_date);

alter table expenses enable row level security;
drop policy if exists "authenticated full access" on expenses;
create policy "authenticated full access" on expenses
  for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');
