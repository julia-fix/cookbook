drop table if exists sessions;

alter table users
drop column if exists password_hash;
