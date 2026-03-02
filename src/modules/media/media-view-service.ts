import fs from "node:fs/promises";
import path from "node:path";
import type { PoolClient } from "pg";

export type MediaViewVariant = "lg" | "sm";

type MediaEntityType = "user_profile" | "recipe";
type Visibility = "private" | "friends" | "public";

type MediaLookupRow = {
  image_id: string;
  storage_key: string;
  owner_id: string;
  entity_type: MediaEntityType;
  entity_id: string;
  variant: MediaViewVariant;
  mime_type: string;
  size_bytes: number;
  profile_visibility: Visibility | null;
  recipe_visibility: Visibility | null;
  recipe_author_id: string | null;
};

export type MediaPayload = {
  imageId: string;
  variant: MediaViewVariant;
  mimeType: string;
  sizeBytes: number;
  bytes: Buffer;
  isProtected: boolean;
};

type MediaMessageKey =
  | "mediaNotFound"
  | "mediaForbidden"
  | "mediaReadFailed"
  | "invalidMediaVariant";

export class MediaViewError extends Error {
  status: number;
  messageKey: MediaMessageKey;

  constructor(status: number, messageKey: MediaMessageKey, message: string) {
    super(message);
    this.name = "MediaViewError";
    this.status = status;
    this.messageKey = messageKey;
  }
}

function getUploadRoot(): string {
  return process.env.MEDIA_UPLOAD_ROOT ?? "/data/uploads";
}

export async function isAcceptedFriendship(
  client: PoolClient,
  userId: string,
  otherUserId: string,
): Promise<boolean> {
  const result = await client.query(
    `
      select 1
      from friendships
      where status = 'accepted'
        and (
          (requester_id = $1 and addressee_id = $2)
          or
          (requester_id = $2 and addressee_id = $1)
        )
      limit 1
    `,
    [userId, otherUserId],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function canViewByVisibility(
  client: PoolClient,
  input: {
    visibility: Visibility;
    ownerId: string;
    viewerId: string | null;
  },
): Promise<boolean> {
  if (input.viewerId === input.ownerId) {
    return true;
  }

  if (input.visibility === "public") {
    return true;
  }

  if (input.visibility === "private") {
    return false;
  }

  if (!input.viewerId) {
    return false;
  }

  return isAcceptedFriendship(client, input.viewerId, input.ownerId);
}

async function findMediaRow(
  client: PoolClient,
  imageId: string,
  variant: MediaViewVariant,
): Promise<MediaLookupRow | null> {
  const result = await client.query<MediaLookupRow>(
    `
      select
        m.image_id,
        m.storage_key,
        m.owner_id,
        m.entity_type,
        m.entity_id,
        m.variant,
        m.mime_type,
        m.size_bytes,
        u.profile_visibility,
        r.visibility as recipe_visibility,
        r.author_id as recipe_author_id
      from media_assets m
      left join users u
        on m.entity_type = 'user_profile'
       and u.id = m.entity_id
       and u.deleted_at is null
      left join recipes r
        on m.entity_type = 'recipe'
       and r.id = m.entity_id
       and r.deleted_at is null
      where m.image_id = $1
        and m.variant = $2
      limit 1
    `,
    [imageId, variant],
  );

  if (result.rowCount === 0) {
    return null;
  }

  return result.rows[0];
}

function resolveVisibilityContext(row: MediaLookupRow): {
  visibility: Visibility;
  ownerId: string;
} | null {
  if (row.entity_type === "user_profile") {
    if (!row.profile_visibility) {
      return null;
    }
    return {
      visibility: row.profile_visibility,
      ownerId: row.entity_id,
    };
  }

  if (!row.recipe_visibility || !row.recipe_author_id) {
    return null;
  }

  return {
    visibility: row.recipe_visibility,
    ownerId: row.recipe_author_id,
  };
}

export async function readMediaForViewer(
  client: PoolClient,
  input: {
    imageId: string;
    variant: MediaViewVariant;
    viewerId: string | null;
  },
): Promise<MediaPayload> {
  if (!["lg", "sm"].includes(input.variant)) {
    throw new MediaViewError(400, "invalidMediaVariant", "Invalid media variant.");
  }

  const row = await findMediaRow(client, input.imageId, input.variant);
  if (!row) {
    throw new MediaViewError(404, "mediaNotFound", "Media not found.");
  }

  const context = resolveVisibilityContext(row);
  if (!context) {
    throw new MediaViewError(404, "mediaNotFound", "Media not found.");
  }

  const allowed = await canViewByVisibility(client, {
    visibility: context.visibility,
    ownerId: context.ownerId,
    viewerId: input.viewerId,
  });

  if (!allowed) {
    throw new MediaViewError(403, "mediaForbidden", "Forbidden.");
  }

  try {
    const absolutePath = path.join(getUploadRoot(), row.storage_key);
    const bytes = await fs.readFile(absolutePath);
    return {
      imageId: row.image_id,
      variant: row.variant,
      mimeType: row.mime_type,
      sizeBytes: row.size_bytes,
      bytes,
      isProtected: context.visibility !== "public",
    };
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new MediaViewError(404, "mediaNotFound", "Media file not found.");
    }
    throw new MediaViewError(
      500,
      "mediaReadFailed",
      error instanceof Error ? error.message : "Failed to read media bytes.",
    );
  }
}
