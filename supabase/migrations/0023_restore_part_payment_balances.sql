-- Part payments used to save the whole remaining balance as discount, so clients who still owed money showed
-- a balance of 0. Discounts of 1000 rupees or more are taken off here, which puts that money back on the
-- client's balance. Discounts below 1000 are kept. The payment amounts themselves are not changed.
--
-- LOOK FIRST. Run only this query and check the list for any big discount you really gave:
--   select c.name, p.payment_date, p.amount, p.discount_amount, p.id
--   from client_payments p join clients c on c.id = p.client_id
--   where p.discount_amount >= 1000 order by c.name, p.payment_date;
-- To keep one of them, add its id to the update below:  and id not in ('...')
--
-- Then run the whole file once in the Supabase SQL editor. The old values stay in client_payments_discount_backup.
begin;

create table if not exists client_payments_discount_backup as
select id, client_id, payment_date, amount, discount_amount, now() as saved_at
from client_payments
where discount_amount >= 1000;

-- No policies: the backup is only readable from the Supabase dashboard.
alter table client_payments_discount_backup enable row level security;

update client_payments set discount_amount = 0
where discount_amount >= 1000;

commit;

-- To undo:
--   update client_payments p set discount_amount = b.discount_amount
--   from client_payments_discount_backup b where b.id = p.id;
