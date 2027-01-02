-- A picture for each Measurement Book row: the kind of window or door (see lib/designs.ts). Empty means no picture.
-- Run once in the Supabase SQL editor. Safe to re-run.
alter table measurement_items add column if not exists design text;

notify pgrst, 'reload schema';
