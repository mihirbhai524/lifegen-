-- Kisan Business Suite: per-shop isolated records.
-- Every business row belongs to exactly one shop; access is granted only
-- through shop_members. Existing users/accounts are untouched.

create table if not exists shops (
  id text primary key,
  name text not null,
  created_by text not null references users(id) on delete cascade,
  created_at text not null
);

create table if not exists shop_members (
  shop_id text not null references shops(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at text not null,
  primary key (shop_id, user_id)
);

create index if not exists shop_members_user_idx on shop_members(user_id);

create table if not exists parties (
  id text primary key,
  shop_id text not null references shops(id) on delete cascade,
  name text not null,
  phone text not null default '',
  type text not null default 'customer' check (type in ('customer', 'supplier', 'both')),
  village text not null default '',
  balance real not null default 0,
  created_at text not null
);

create index if not exists parties_shop_idx on parties(shop_id);

create table if not exists inventory_items (
  id text primary key,
  shop_id text not null references shops(id) on delete cascade,
  name text not null,
  sku text not null default '',
  unit text not null default 'kg',
  stock real not null default 0,
  rate real not null default 0,
  reorder_level real not null default 0,
  created_at text not null
);

create index if not exists inventory_shop_idx on inventory_items(shop_id);

create table if not exists entries (
  id text primary key,
  shop_id text not null references shops(id) on delete cascade,
  kind text not null check (kind in ('sale', 'purchase', 'payment-in', 'payment-out')),
  party_id text not null default '',
  party_name text not null default '',
  item_id text not null default '',
  item_name text not null default '',
  quantity real not null default 0,
  rate real not null default 0,
  amount real not null default 0,
  paid real not null default 0,
  date text not null default '',
  note text not null default '',
  created_at text not null
);

create index if not exists entries_shop_idx on entries(shop_id);

create table if not exists expenses (
  id text primary key,
  shop_id text not null references shops(id) on delete cascade,
  category text not null,
  amount real not null default 0,
  date text not null default '',
  note text not null default '',
  created_at text not null
);

create index if not exists expenses_shop_idx on expenses(shop_id);
