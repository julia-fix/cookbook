alter table users
add column password_hash text;

create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);

create index idx_sessions_user_id on sessions(user_id);
create index idx_sessions_active on sessions(user_id, expires_at) where revoked_at is null;
