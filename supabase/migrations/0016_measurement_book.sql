-- Measurement Book (Glass & Aluminium): site measurements recorded before the product is decided,
-- imported later into an Estimate. Run once in the Supabase SQL editor. Safe to re-run.

-- One measurement session: a client's site, measured on one date.
create table if not exists measurements (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  site_name text not null default '',
  measurement_date date not null default current_date,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by text
);

-- One measured opening. Serial numbers are unique within their session; dimensions are in inches.
create table if not exists measurement_items (
  id uuid primary key default gen_random_uuid(),
  measurement_id uuid not null references measurements(id) on delete cascade,
  serial_number integer not null check (serial_number > 0),
  floor text not null check (length(trim(floor)) > 0),
  specify text not null check (length(trim(specify)) > 0),
  custom_location text,
  height_inches numeric(10,3) not null check (height_inches > 0),
  length_inches numeric(10,3) not null check (length_inches > 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by text,
  constraint measurement_items_serial_unique unique (measurement_id, serial_number)
);

-- Which estimate a measurement row was imported into. The estimate keeps its own copy (snapshot) of the
-- dimensions and notes, so this is only the record of use; a row may be used in more than one estimate.
create table if not exists measurement_estimate_links (
  id uuid primary key default gen_random_uuid(),
  measurement_item_id uuid not null references measurement_items(id) on delete cascade,
  estimate_id uuid not null references estimates(id) on delete cascade,
  linked_at timestamptz not null default now(),
  constraint measurement_estimate_links_unique unique (measurement_item_id, estimate_id)
);

create index if not exists idx_measurements_client on measurements(client_id);
create index if not exists idx_measurement_items_measurement on measurement_items(measurement_id);
create index if not exists idx_measurement_links_item on measurement_estimate_links(measurement_item_id);
create index if not exists idx_measurement_links_estimate on measurement_estimate_links(estimate_id);

-- updated_at follows every change.
create or replace function measurement_touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_measurements_touch on measurements;
create trigger trg_measurements_touch before update on measurements
  for each row execute function measurement_touch_updated_at();
drop trigger if exists trg_measurement_items_touch on measurement_items;
create trigger trg_measurement_items_touch before update on measurement_items
  for each row execute function measurement_touch_updated_at();

alter table measurements enable row level security;
alter table measurement_items enable row level security;
alter table measurement_estimate_links enable row level security;

do $$
declare
  t text;
begin
  for t in select unnest(array['measurements','measurement_items','measurement_estimate_links'])
  loop
    execute format(
      'drop policy if exists "authenticated full access" on %I;
       create policy "authenticated full access" on %I
       for all
       using (auth.role() = ''authenticated'')
       with check (auth.role() = ''authenticated'');',
      t, t
    );
  end loop;
end $$;
