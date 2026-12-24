-- Add estimate product and billing unit details to each measurement row.
-- Run once in the Supabase SQL editor. Safe to re-run.
alter table measurement_items
  add column if not exists product_type text not null default '',
  add column if not exists unit text not null default 'Sq.Ft.';
