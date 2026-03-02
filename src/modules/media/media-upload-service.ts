import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { PoolClient } from "pg";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
  "image/avif",
]);

const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const GIF87A = "GIF87a";
const GIF89A = "GIF89a";
const RIFF = "RIFF";
const WEBP = "WEBP";
const FTYP = "ftyp";

const AVIF_BRANDS = new Set(["avif", "avis"]);
const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx"]);
const HEIF_BRANDS = new Set(["mif1", "msf1"]);

function getUploadRoot(): string {
  return process.env.MEDIA_UPLOAD_ROOT ?? "/data/uploads";
}

type DetectedImage =
  | { ext: "jpg"; mimes: string[] }
  | { ext: "png"; mimes: string[] }
  | { ext: "webp"; mimes: string[] }
  | { ext: "gif"; mimes: string[] }
  | { ext: "avif"; mimes: string[] }
  | { ext: "heic"; mimes: string[] }
  | { ext: "heif"; mimes: string[] };

export type MediaEntityType = "user_profile" | "recipe";
export type MediaVariant = "lg" | "sm";

type UploadVariant = {
  variant: MediaVariant;
  maxWidth: number;
  maxHeight: number;
};

type MediaInsertRow = {
  id: string;
  variant: MediaVariant;
  storage_key: string;
  mime_type: string;
  size_bytes: number;
  width: number;
  height: number;
};

export type StoredVariant = {
  id: string;
  variant: MediaVariant;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
};

export type StoredMedia = {
  imageId: string;
  ownerId: string;
  entityType: MediaEntityType;
  entityId: string;
  variants: StoredVariant[];
};

export class MediaUploadError extends Error {
  status: number;
  messageKey: "missingRequiredFields" | "mediaUnsupportedType" | "mediaInvalidImagePayload" | "mediaProcessingFailed" | "mediaStorageFailed" | "mediaRecipeNotFound" | "mediaForbidden";

  constructor(
    status: number,
    messageKey: MediaUploadError["messageKey"],
    message: string,
  ) {
    super(message);
    this.name = "MediaUploadError";
    this.status = status;
    this.messageKey = messageKey;
  }
}

const VARIANTS: UploadVariant[] = [
  { variant: "lg", maxWidth: 1920, maxHeight: 1920 },
  { variant: "sm", maxWidth: 600, maxHeight: 600 },
];

function hasSignature(input: Uint8Array, signature: number[]): boolean {
  if (input.length < signature.length) {
    return false;
  }

  return signature.every((value, index) => input[index] === value);
}

function readAscii(input: Uint8Array, start: number, end: number): string {
  return Buffer.from(input.subarray(start, end)).toString("ascii");
}

export function detectImageSignature(input: Uint8Array): DetectedImage | null {
  if (hasSignature(input, JPEG_SIGNATURE)) {
    return { ext: "jpg", mimes: ["image/jpeg"] };
  }

  if (hasSignature(input, PNG_SIGNATURE)) {
    return { ext: "png", mimes: ["image/png"] };
  }

  const gifHeader = readAscii(input, 0, 6);
  if (gifHeader === GIF87A || gifHeader === GIF89A) {
    return { ext: "gif", mimes: ["image/gif"] };
  }

  const riffHeader = readAscii(input, 0, 4);
  const webpHeader = readAscii(input, 8, 12);
  if (riffHeader === RIFF && webpHeader === WEBP) {
    return { ext: "webp", mimes: ["image/webp"] };
  }

  const fileTypeBox = readAscii(input, 4, 8);
  const brand = readAscii(input, 8, 12);
  if (fileTypeBox === FTYP) {
    if (AVIF_BRANDS.has(brand)) {
      return { ext: "avif", mimes: ["image/avif"] };
    }
    if (HEIC_BRANDS.has(brand)) {
      return {
        ext: "heic",
        mimes: ["image/heic", "image/heic-sequence"],
      };
    }
    if (HEIF_BRANDS.has(brand)) {
      return {
        ext: "heif",
        mimes: ["image/heif", "image/heif-sequence"],
      };
    }
  }

  return null;
}

type ParseResult = {
  buffer: Buffer;
  detected: DetectedImage;
};

export async function parseUploadFile(file: File): Promise<ParseResult> {
  const normalizedMime = file.type.toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
    throw new MediaUploadError(
      415,
      "mediaUnsupportedType",
      "Unsupported content type.",
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageSignature(buffer);
  if (!detected) {
    throw new MediaUploadError(
      415,
      "mediaUnsupportedType",
      "Unsupported file signature.",
    );
  }

  if (!detected.mimes.includes(normalizedMime)) {
    throw new MediaUploadError(
      400,
      "mediaInvalidImagePayload",
      "File signature does not match the declared content type.",
    );
  }

  return { buffer, detected };
}

type BuildStorageKeyInput = {
  entityType: MediaEntityType;
  entityId: string;
  ownerId: string;
  imageId: string;
  originalExtension: string;
};

export function buildStorageKeys(input: BuildStorageKeyInput): {
  originalKey: string;
  variantKeys: Record<MediaVariant, string>;
} {
  const basePrefix =
    input.entityType === "user_profile"
      ? `users/${input.ownerId}/profile`
      : `recipes/${input.entityId}`;
  const baseName = `${basePrefix}/${input.imageId}`;
  return {
    originalKey: `${baseName}.${input.originalExtension}`,
    variantKeys: {
      lg: `${baseName}.lg.jpg`,
      sm: `${baseName}.sm.jpg`,
    },
  };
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

async function saveVariants(input: {
  originalPath: string;
  variantPaths: Record<MediaVariant, string>;
}): Promise<
  Array<{
    variant: MediaVariant;
    path: string;
    mimeType: string;
    sizeBytes: number;
    width: number;
    height: number;
  }>
> {
  const generated: Array<{
    variant: MediaVariant;
    path: string;
    mimeType: string;
    sizeBytes: number;
    width: number;
    height: number;
  }> = [];

  for (const variant of VARIANTS) {
    const outputPath = input.variantPaths[variant.variant];
    const info = await sharp(input.originalPath)
      .rotate()
      .resize({
        width: variant.maxWidth,
        height: variant.maxHeight,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 85 })
      .toFile(outputPath);

    if (!info.width || !info.height || !info.size) {
      throw new Error("Invalid generated image metadata.");
    }

    generated.push({
      variant: variant.variant,
      path: outputPath,
      mimeType: "image/jpeg",
      sizeBytes: info.size,
      width: info.width,
      height: info.height,
    });
  }

  return generated;
}

export async function ensureRecipeOwnedByUser(
  client: PoolClient,
  recipeId: string,
  userId: string,
): Promise<void> {
  const recipe = await client.query<{ author_id: string }>(
    `
      select author_id
      from recipes
      where id = $1 and deleted_at is null
      limit 1
    `,
    [recipeId],
  );

  if (recipe.rowCount === 0) {
    throw new MediaUploadError(404, "mediaRecipeNotFound", "Recipe not found.");
  }

  if (recipe.rows[0].author_id !== userId) {
    throw new MediaUploadError(403, "mediaForbidden", "Forbidden.");
  }
}

export async function processAndStoreUploadedMedia(
  client: PoolClient,
  input: {
    file: File;
    ownerId: string;
    entityType: MediaEntityType;
    entityId: string;
  },
): Promise<StoredMedia> {
  const parsed = await parseUploadFile(input.file);
  const imageId = randomUUID();
  const uploadRoot = getUploadRoot();
  const keys = buildStorageKeys({
    entityType: input.entityType,
    entityId: input.entityId,
    ownerId: input.ownerId,
    imageId,
    originalExtension: parsed.detected.ext,
  });

  const originalPath = path.join(uploadRoot, keys.originalKey);
  const variantPaths: Record<MediaVariant, string> = {
    lg: path.join(uploadRoot, keys.variantKeys.lg),
    sm: path.join(uploadRoot, keys.variantKeys.sm),
  };

  try {
    await fs.mkdir(path.dirname(originalPath), { recursive: true });
    await fs.writeFile(originalPath, parsed.buffer);
  } catch (error: unknown) {
    throw new MediaUploadError(
      500,
      "mediaStorageFailed",
      error instanceof Error ? error.message : "Failed to save uploaded file.",
    );
  }

  let generatedFiles: Array<{
    variant: MediaVariant;
    path: string;
    mimeType: string;
    sizeBytes: number;
    width: number;
    height: number;
  }> = [];

  try {
    generatedFiles = await saveVariants({
      originalPath,
      variantPaths,
    });
    await removeIfExists(originalPath);
  } catch (error: unknown) {
    await Promise.all([
      removeIfExists(originalPath),
      removeIfExists(variantPaths.lg),
      removeIfExists(variantPaths.sm),
    ]);
    throw new MediaUploadError(
      400,
      "mediaProcessingFailed",
      error instanceof Error ? error.message : "Failed to process image.",
    );
  }

  try {
    await client.query("begin");
    const variants: StoredVariant[] = [];
    for (const generated of generatedFiles) {
      const result = await client.query<MediaInsertRow>(
        `
          insert into media_assets(
            image_id,
            storage_key,
            owner_id,
            entity_type,
            entity_id,
            variant,
            mime_type,
            size_bytes,
            width,
            height
          )
          values($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          returning id, variant, storage_key, mime_type, size_bytes, width, height
        `,
        [
          imageId,
          path.relative(uploadRoot, generated.path).replaceAll(path.sep, "/"),
          input.ownerId,
          input.entityType,
          input.entityId,
          generated.variant,
          generated.mimeType,
          generated.sizeBytes,
          generated.width,
          generated.height,
        ],
      );
      const row = result.rows[0];
      variants.push({
        id: row.id,
        variant: row.variant,
        storageKey: row.storage_key,
        mimeType: row.mime_type,
        sizeBytes: row.size_bytes,
        width: row.width,
        height: row.height,
      });
    }
    await client.query("commit");

    return {
      imageId,
      ownerId: input.ownerId,
      entityType: input.entityType,
      entityId: input.entityId,
      variants: variants.sort((a, b) => a.variant.localeCompare(b.variant)),
    };
  } catch (error: unknown) {
    await client.query("rollback");
    await Promise.all(generatedFiles.map((item) => removeIfExists(item.path)));
    throw new MediaUploadError(
      500,
      "mediaStorageFailed",
      error instanceof Error ? error.message : "Failed to persist media metadata.",
    );
  }
}
