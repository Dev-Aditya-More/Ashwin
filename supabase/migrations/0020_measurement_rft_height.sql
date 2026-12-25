-- Running-feet measurement rows only require a length, so height may be zero.
-- Other units still require a positive height.
alter table measurement_items
  drop constraint if exists measurement_items_height_inches_check;

alter table measurement_items
  add constraint measurement_items_height_inches_check
  check (
    (unit = 'Rft.' and height_inches >= 0)
    or (unit <> 'Rft.' and height_inches > 0)
  );
