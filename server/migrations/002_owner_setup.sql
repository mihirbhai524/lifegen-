-- Owner setup state. `owner_setup_completed` is set to 'true' only inside the
-- same transaction that creates the first OWNER_ADMIN user. Once set, the
-- owner setup endpoint refuses to run, permanently.
create table if not exists owner_setup_state (
  id        integer primary key check (id = 1),
  completed integer not null default 0,
  updated_at text
);

insert into owner_setup_state (id, completed, updated_at)
values (1, 0, null)
on conflict(id) do nothing;
