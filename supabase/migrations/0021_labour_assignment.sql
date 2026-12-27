-- Links a labour work entry to the Detail Sheet (estimate) it was assigned from, so the
-- "Assign Labour" window can show, change and remove it later.
--   estimate_id : the Detail Sheet; cleared if that estimate is deleted (the labourer's entry stays).
--   work_item   : which kind of work on it, e.g. "3 track window|Sq. Ft."; null = work typed in by hand.
--
-- Run once in the Supabase SQL editor (after 0007). Safe to re-run.

alter table labour_work add column if not exists estimate_id uuid references estimates(id) on delete set null;
alter table labour_work add column if not exists work_item text;

create index if not exists idx_labour_work_estimate on labour_work(estimate_id);
