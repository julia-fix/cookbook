create extension if not exists pgcrypto;

create type user_status as enum ('active', 'blocked', 'deleted');
create type visibility_level as enum ('private', 'friends', 'public');
create type friendship_status as enum ('pending', 'accepted', 'rejected', 'aborted');
create type app_locale as enum ('en', 'ru');

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  username text not null unique,
  display_name text not null,
  main_photo_url text,
  status user_status not null default 'active',
  profile_visibility visibility_level not null default 'public',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table user_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  photo_url text not null,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_user_photos_user_position on user_photos(user_id, position);

create table recipes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references users(id) on delete cascade,
  forked_from_recipe_id uuid references recipes(id) on delete set null,
  visibility visibility_level not null default 'public',
  source_locale app_locale not null default 'en',
  main_image_url text,
  external_link text,
  time_to_make_minutes int check (time_to_make_minutes is null or time_to_make_minutes >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index idx_recipes_author on recipes(author_id);
create index idx_recipes_visibility_created on recipes(visibility, created_at desc);
create index idx_recipes_forked_from on recipes(forked_from_recipe_id);

create table recipe_translations (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes(id) on delete cascade,
  locale app_locale not null,
  title text not null,
  short_description text,
  ingredients_json jsonb not null default '[]'::jsonb,
  steps_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (recipe_id, locale)
);

create index idx_recipe_translations_recipe_locale on recipe_translations(recipe_id, locale);
create index idx_recipe_translations_locale on recipe_translations(locale);

create table friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references users(id) on delete cascade,
  addressee_id uuid not null references users(id) on delete cascade,
  status friendship_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_id <> addressee_id)
);

create unique index ux_friendship_pair
on friendships (
  least(requester_id::text, addressee_id::text),
  greatest(requester_id::text, addressee_id::text)
);

create index idx_friendships_requester on friendships(requester_id, status);
create index idx_friendships_addressee on friendships(addressee_id, status);
