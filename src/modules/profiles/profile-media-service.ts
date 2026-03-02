import fs from "node:fs/promises";
import path from "node:path";
import type { PoolClient } from "pg";

type MediaVariant = "lg" | "sm";

type ProfileMediaRow = {
  id: string;
  image_id: string;
  variant: MediaVariant;
  storage_key: string;
  mime_type: string;
  size_bytes: number;
  width: number;
  height: number;
  created_at: string;
};

export type ProfileMediaImage = {
  imageId: string;
  createdAt: string;
  variants: Array<{
    id: string;
    variant: MediaVariant;
    url: string;
    mimeType: string;
    sizeBytes: number;
    width: number;
    height: number;
  }>;
};

export type ProfileMediaList = {
  mainImageId: string | null;
  images: ProfileMediaImage[];
};

export class ProfileMediaError extends Error {
  status: number;
  messageKey:
    | "profileMediaNotFound"
    | "invalidProfileMediaPayload"
    | "mediaStorageFailed";

  constructor(
    status: number,
    messageKey: ProfileMediaError["messageKey"],
    message: string,
  ) {
    super(message);
    this.name = "ProfileMediaError";
    this.status = status;
    this.messageKey = messageKey;
  }
}

function getUploadRoot(): string {
  return process.env.MEDIA_UPLOAD_ROOT ?? "/data/uploads";
}

async function removeIfExists(filePath: string): Promise<void> {
  try {
    await fs.unlink(filePath);
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }
}

export async function listProfileMedia(
  client: PoolClient,
  userId: string,
): Promise<ProfileMediaList> {
  const mainResult = await client.query<{
    image_id: string | null;
  }>(
    `
      select m.image_id
      from users u
      left join media_assets m on m.id = u.main_profile_media_id
      where u.id = $1
      limit 1
    `,
    [userId],
  );

  const mediaResult = await client.query<ProfileMediaRow>(
    `
      select
        id,
        image_id,
        variant,
        storage_key,
        mime_type,
        size_bytes,
        width,
        height,
        created_at::text
      from media_assets
      where entity_type = 'user_profile'
        and entity_id = $1
      order by created_at desc, variant asc
    `,
    [userId],
  );

  const grouped = new Map<string, ProfileMediaImage>();
  for (const row of mediaResult.rows) {
    if (!grouped.has(row.image_id)) {
      grouped.set(row.image_id, {
        imageId: row.image_id,
        createdAt: row.created_at,
        variants: [],
      });
    }

    grouped.get(row.image_id)?.variants.push({
      id: row.id,
      variant: row.variant,
      url: `/api/media/${row.image_id}/${row.variant}`,
      mimeType: row.mime_type,
      sizeBytes: row.size_bytes,
      width: row.width,
      height: row.height,
    });
  }

  return {
    mainImageId: mainResult.rows[0]?.image_id ?? null,
    images: Array.from(grouped.values()),
  };
}

export async function setMainProfileImage(
  client: PoolClient,
  userId: string,
  imageId: string | null,
): Promise<void> {
  if (!imageId) {
    await client.query(
      `
        update users
        set main_profile_media_id = null, updated_at = now()
        where id = $1
      `,
      [userId],
    );
    return;
  }

  const mediaResult = await client.query<{ id: string }>(
    `
      select id
      from media_assets
      where entity_type = 'user_profile'
        and entity_id = $1
        and image_id = $2
      order by case when variant = 'lg' then 0 else 1 end
      limit 1
    `,
    [userId, imageId],
  );

  if (mediaResult.rowCount === 0) {
    throw new ProfileMediaError(
      404,
      "profileMediaNotFound",
      "Profile media image not found.",
    );
  }

  await client.query(
    `
      update users
      set main_profile_media_id = $2, updated_at = now()
      where id = $1
    `,
    [userId, mediaResult.rows[0].id],
  );
}

export async function deleteProfileImage(
  client: PoolClient,
  userId: string,
  imageId: string,
): Promise<void> {
  const mediaResult = await client.query<{ id: string; storage_key: string }>(
    `
      select id, storage_key
      from media_assets
      where entity_type = 'user_profile'
        and entity_id = $1
        and image_id = $2
    `,
    [userId, imageId],
  );

  if (mediaResult.rowCount === 0) {
    throw new ProfileMediaError(
      404,
      "profileMediaNotFound",
      "Profile media image not found.",
    );
  }

  const mediaIds = mediaResult.rows.map((row) => row.id);
  const storageKeys = mediaResult.rows.map((row) => row.storage_key);

  await client.query("begin");
  try {
    await client.query(
      `
        update users
        set main_profile_media_id = null, updated_at = now()
        where id = $1
          and main_profile_media_id = any($2::uuid[])
      `,
      [userId, mediaIds],
    );

    await client.query(
      `
        delete from media_assets
        where entity_type = 'user_profile'
          and entity_id = $1
          and image_id = $2
      `,
      [userId, imageId],
    );
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  }

  const uploadRoot = getUploadRoot();
  await Promise.all(
    storageKeys.map((storageKey) => removeIfExists(path.join(uploadRoot, storageKey))),
  );
}
