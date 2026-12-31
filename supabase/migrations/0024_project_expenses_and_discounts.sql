-- 1. Other expenses (petrol, transport, tools …) can belong to a project, so its page shows the full cost.
-- 2. A discount added by hand in a client's ledger is a client_payments row with amount 0 and only a discount.
--    It is not a payment, so the "last transaction" used in WhatsApp messages skips it.
--
-- Run once in the Supabase SQL editor (after 0022 and 0019). Safe to re-run.

alter table expenses add column if not exists project_id uuid references projects(id) on delete set null;
create index if not exists idx_expenses_project on expenses(project_id);

create or replace view party_last_txn as
select distinct on (entity_id)
  entity_id, kind, amount, txn_date, is_refund, note
from all_transactions
where not (kind = 'client_payment' and amount = 0)
order by entity_id, txn_date desc, created_at desc;

alter view party_last_txn set (security_invoker = on);

notify pgrst, 'reload schema';
