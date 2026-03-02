import type { PoolClient } from "pg";

export type ProfileUser = {
  id: string;
  email: string;
  username: string;
  displayName: string;
  profileVisibility: "private" | "friends" | "public";
  mainProfileMediaId: string | null;
};

export async function getProfileByUserId(
  client: PoolClient,
  userId: string,
): Promise<ProfileUser | null> {
  const result = await client.query<{
    id: string;
    email: string;
    username: string;
    display_name: string;
    profile_visibility: "private" | "friends" | "public";
    main_profile_media_id: string | null;
  }>(
    `
      select id, email, username, display_name, profile_visibility, main_profile_media_id
      from users
      where id = $1
      limit 1
    `,
    [userId],
  );

  if (result.rowCount === 0) {
    return null;
  }

  const row = result.rows[0];
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    displayName: row.display_name,
    profileVisibility: row.profile_visibility,
    mainProfileMediaId: row.main_profile_media_id,
  };
}

export async function updateProfile(
  client: PoolClient,
  userId: string,
  input: {
    displayName: string;
    profileVisibility: "private" | "friends" | "public";
  },
): Promise<ProfileUser> {
  const result = await client.query<{
    id: string;
    email: string;
    username: string;
    display_name: string;
    profile_visibility: "private" | "friends" | "public";
    main_profile_media_id: string | null;
  }>(
    `
      update users
      set display_name = $2, profile_visibility = $3, updated_at = now()
      where id = $1
      returning id, email, username, display_name, profile_visibility, main_profile_media_id
    `,
    [userId, input.displayName, input.profileVisibility],
  );

  const row = result.rows[0];
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    displayName: row.display_name,
    profileVisibility: row.profile_visibility,
    mainProfileMediaId: row.main_profile_media_id,
  };
}
