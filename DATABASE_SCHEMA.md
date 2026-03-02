# Database Schema (Draft v1)

This draft captures the agreed table structure for the MVP.

## Conventions
- Database: PostgreSQL
- Primary keys: `uuid`
- Timestamps: `created_at`, `updated_at` (UTC)
- Soft delete where needed: `deleted_at`

## Enums
```sql
create type user_status as enum ('active', 'blocked', 'deleted');
create type visibility_level as enum ('private', 'friends', 'public');
create type friendship_status as enum ('pending', 'accepted', 'rejected', 'aborted');
create type app_locale as enum ('en', 'ru');
```

## `users`
```sql
create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  username text not null unique,
  display_name text not null,
  password_hash text,
  main_photo_url text,
  main_profile_media_id uuid references media_assets(id) on delete set null,
  status user_status not null default 'active',
  profile_visibility visibility_level not null default 'public',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
```

## `user_photos` (album)
```sql
create table user_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  photo_url text not null,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_user_photos_user_position on user_photos(user_id, position);
```

## `recipes`
```sql
create table recipes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references users(id) on delete cascade,
  forked_from_recipe_id uuid references recipes(id) on delete set null,
  visibility visibility_level not null default 'public',
  source_locale app_locale not null default 'en',
  main_image_url text,
  external_link text,
  time_to_make_minutes int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index idx_recipes_author on recipes(author_id);
create index idx_recipes_visibility_created on recipes(visibility, created_at desc);
create index idx_recipes_forked_from on recipes(forked_from_recipe_id);
```

Notes:
## `recipe_translations`
```sql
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
```

Notes:
- `ingredients_json` is stored per translation to keep the schema simple at this stage.
- Ingredient search is locale-scoped (searches ingredient text within a chosen locale).
- Keep ingredient JSON structure stable to allow future normalization.

## `friendships` (requests + accepted in one table)
```sql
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
```

Notes:
- This table handles request lifecycle (`pending` -> `accepted`/`rejected`/`aborted`).
- Unordered unique pair prevents duplicate relationships.

## `sessions`
```sql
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
```

Notes:
- Session cookie stores raw token; DB stores `sha256` token hash.
- Session is valid only when `revoked_at is null` and `expires_at > now()`.

## Media metadata

```sql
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
```

Notes:
- Uploaded originals are stored under `/data/uploads/...` only during processing and removed after variant generation.
- Persisted variants are normalized to JPG and tracked by immutable storage keys (`.lg.jpg`, `.sm.jpg`).
- For user profile images, `entity_type = 'user_profile'` and `entity_id = users.id`.
- For recipe images, `entity_type = 'recipe'` and `entity_id = recipes.id`.
- Recipe image role (`main` vs `step`) is modeled in metadata (`recipe_image_role`), not folder paths.
- Media read access is visibility-aware and evaluated per entity:
  - `user_profile`: `users.profile_visibility`
  - `recipe`: `recipes.visibility`

## Query Strategy Notes
- Recipe details page:
- Load `recipes` row.
- Load `recipe_translations` for the requested locale.
- Fallback to `source_locale` translation when requested locale is missing.
- Feed:
- Load `recipes` + locale translation fields needed in feed.
- Ingredient search:
- Filter through `recipe_translations.ingredients_json` in the requested locale.
