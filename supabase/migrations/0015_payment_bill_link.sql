-- A client payment can be recorded against one bill (a Work / Due entry: Detail Sheet, bill or manual work),
-- the way Vyapar links a payment-in to an invoice. Unlinked payments stay general advances / on-account money.
alter table client_payments add column if not exists client_work_id uuid references client_work(id) on delete set null;
create index if not exists idx_client_payments_work on client_payments(client_work_id);
