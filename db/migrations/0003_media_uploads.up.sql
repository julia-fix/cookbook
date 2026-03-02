create type media_entity_type as enum ('user_profile', 'recipe');
create type media_variant as enum ('lg', 'sm');
create type recipe_image_role as enum ('main', 'step');

create table media_assets (
  id uuid primary key default gen_random_uuid(),
  image_id uuid not null,
  storage_key text not null unique,
  owner_id uuid not null references users(id) on delete cascade,
  entity_type media_entity_type not null,
  entity_id uuid not null,
  variant media_variant not null,
  recipe_image_role recipe_image_role,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  width int not null check (width > 0),
  height int not null check (height > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_media_assets_entity on media_assets(entity_type, entity_id);
create index idx_media_assets_owner on media_assets(owner_id, created_at desc);
create index idx_media_assets_image_variant on media_assets(image_id, variant);

alter table users
add column main_profile_media_id uuid references media_assets(id) on delete set null;
