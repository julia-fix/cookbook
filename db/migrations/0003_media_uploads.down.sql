alter table users
drop column if exists main_profile_media_id;

drop table if exists media_assets;

drop type if exists recipe_image_role;
drop type if exists media_variant;
drop type if exists media_entity_type;
