create table if not exists users (
  id          text primary key,
  email       text not null unique,
  name        text not null,
  password_hash text not null,
  role        text not null default 'USER' check (role in ('USER', 'OWNER_ADMIN')),
  email_verified integer not null default 0,
  created_at  text not null,
  updated_at  text not null
);

create table if not exists sessions (
  token_hash  text primary key,
  user_id     text not null references users(id) on delete cascade,
  expires_at  text not null,
  created_at  text not null
);

create index if not exists sessions_user_id_idx on sessions(user_id);

create table if not exists provider_settings (
  provider    text primary key check (provider in ('gemini', 'openrouter', 'custom')),
  encrypted_secret text not null,
  cipher_algo text not null default 'aes-256-gcm',
  mask_suffix text,
  created_at  text not null,
  updated_at  text not null
);

create table if not exists meta (
  key        text primary key,
  value      text not null,
  updated_at text not null
);
