// @vitest-environment node
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const ONE_PIXEL_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5nXioAAAAASUVORK5CYII=";

async function withFreshMediaModule<T>(
  fn: (mod: typeof import("@/modules/media/media-upload-service")) => Promise<T>,
): Promise<T> {
  vi.resetModules();
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "media-upload-test-"));
  process.env.MEDIA_UPLOAD_ROOT = root;
  const mod = await import("@/modules/media/media-upload-service");
  try {
    return await fn(mod);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
}

describe("media upload service", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("detects all supported image signatures", async () => {
    await withFreshMediaModule(async ({ detectImageSignature }) => {
      expect(detectImageSignature(Uint8Array.from([0xff, 0xd8, 0xff]))?.ext).toBe(
        "jpg",
      );
      expect(
        detectImageSignature(
          Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        )?.ext,
      ).toBe("png");
      expect(
        detectImageSignature(Buffer.from("GIF89a123456", "ascii"))?.ext,
      ).toBe("gif");
      expect(
        detectImageSignature(Buffer.from("RIFFabcdWEBPtest", "ascii"))?.ext,
      ).toBe("webp");
      expect(
        detectImageSignature(
          Uint8Array.from([
            0,
            0,
            0,
            0,
            0x66,
            0x74,
            0x79,
            0x70,
            0x61,
            0x76,
            0x69,
            0x66,
          ]),
        )?.ext,
      ).toBe("avif");
      expect(
        detectImageSignature(
          Uint8Array.from([
            0,
            0,
            0,
            0,
            0x66,
            0x74,
            0x79,
            0x70,
            0x68,
            0x65,
            0x69,
            0x63,
          ]),
        )?.ext,
      ).toBe("heic");
      expect(
        detectImageSignature(
          Uint8Array.from([
            0,
            0,
            0,
            0,
            0x66,
            0x74,
            0x79,
            0x70,
            0x6d,
            0x69,
            0x66,
            0x31,
          ]),
        )?.ext,
      ).toBe("heif");
      expect(detectImageSignature(Uint8Array.from([1, 2, 3]))).toBeNull();
    });
  });

  it("validates mime type and signature for uploads", async () => {
    await withFreshMediaModule(async ({ MediaUploadError, parseUploadFile }) => {
      await expect(
        parseUploadFile(
          new File([Buffer.from("hello")], "x.txt", { type: "text/plain" }),
        ),
      ).rejects.toBeInstanceOf(MediaUploadError);

      await expect(
        parseUploadFile(
          new File([Buffer.from("hello")], "x.png", { type: "image/png" }),
        ),
      ).rejects.toMatchObject({ messageKey: "mediaUnsupportedType" });

      await expect(
        parseUploadFile(
          new File([Buffer.from(ONE_PIXEL_PNG_BASE64, "base64")], "x.png", {
            type: "image/jpeg",
          }),
        ),
      ).rejects.toMatchObject({ messageKey: "mediaInvalidImagePayload" });

      const parsed = await parseUploadFile(
        new File([Buffer.from(ONE_PIXEL_PNG_BASE64, "base64")], "x.png", {
          type: "image/png",
        }),
      );
      expect(parsed.detected.ext).toBe("png");
      expect(parsed.buffer.byteLength).toBeGreaterThan(0);
    });
  });

  it("builds immutable storage keys for profile and recipe media", async () => {
    await withFreshMediaModule(async ({ buildStorageKeys }) => {
      expect(
        buildStorageKeys({
          entityType: "user_profile",
          entityId: "user-1",
          ownerId: "user-1",
          imageId: "img-1",
          originalExtension: "png",
        }),
      ).toEqual({
        originalKey: "users/user-1/profile/img-1.png",
        variantKeys: {
          lg: "users/user-1/profile/img-1.lg.jpg",
          sm: "users/user-1/profile/img-1.sm.jpg",
        },
      });

      expect(
        buildStorageKeys({
          entityType: "recipe",
          entityId: "recipe-1",
          ownerId: "user-1",
          imageId: "img-2",
          originalExtension: "jpg",
        }),
      ).toEqual({
        originalKey: "recipes/recipe-1/img-2.jpg",
        variantKeys: {
          lg: "recipes/recipe-1/img-2.lg.jpg",
          sm: "recipes/recipe-1/img-2.sm.jpg",
        },
      });
    });
  });

  it("checks recipe ownership before upload", async () => {
    await withFreshMediaModule(
      async ({ MediaUploadError, ensureRecipeOwnedByUser }) => {
        const missingClient = {
          query: vi.fn().mockResolvedValueOnce({ rowCount: 0, rows: [] }),
        } as unknown as Parameters<typeof ensureRecipeOwnedByUser>[0];
        await expect(
          ensureRecipeOwnedByUser(missingClient, "r1", "u1"),
        ).rejects.toMatchObject({
          status: 404,
          messageKey: "mediaRecipeNotFound",
        });

        const forbiddenClient = {
          query: vi.fn().mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ author_id: "u2" }],
          }),
        } as unknown as Parameters<typeof ensureRecipeOwnedByUser>[0];
        await expect(
          ensureRecipeOwnedByUser(forbiddenClient, "r1", "u1"),
        ).rejects.toBeInstanceOf(MediaUploadError);

        const ownedClient = {
          query: vi.fn().mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ author_id: "u1" }],
          }),
        } as unknown as Parameters<typeof ensureRecipeOwnedByUser>[0];
        await expect(
          ensureRecipeOwnedByUser(ownedClient, "r1", "u1"),
        ).resolves.toBeUndefined();
      },
    );
  });

  it("processes image variants, persists metadata, and cleans up original upload", async () => {
    await withFreshMediaModule(
      async ({ processAndStoreUploadedMedia, MediaUploadError }) => {
        const successQuery = vi
          .fn()
          .mockResolvedValueOnce(undefined)
          .mockResolvedValueOnce({
            rows: [
              {
                id: "media-lg",
                variant: "lg",
                storage_key: "users/u1/profile/image-a.lg.jpg",
                mime_type: "image/jpeg",
                size_bytes: 123,
                width: 1,
                height: 1,
              },
            ],
          })
          .mockResolvedValueOnce({
            rows: [
              {
                id: "media-sm",
                variant: "sm",
                storage_key: "users/u1/profile/image-a.sm.jpg",
                mime_type: "image/jpeg",
                size_bytes: 111,
                width: 1,
                height: 1,
              },
            ],
          })
          .mockResolvedValueOnce(undefined);

        const successClient = { query: successQuery } as unknown as Parameters<
          typeof processAndStoreUploadedMedia
        >[0];

        const file = new File([Buffer.from(ONE_PIXEL_PNG_BASE64, "base64")], "1.png", {
          type: "image/png",
        });
        const result = await processAndStoreUploadedMedia(successClient, {
          file,
          ownerId: "u1",
          entityType: "user_profile",
          entityId: "u1",
        });

        expect(result.imageId).toMatch(
          /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
        );
        expect(result.variants).toHaveLength(2);
        expect(successQuery).toHaveBeenCalledWith("begin");
        expect(successQuery).toHaveBeenLastCalledWith("commit");

        const insertArgs = successQuery.mock.calls
          .filter(([sql]) => typeof sql === "string" && sql.includes("insert into media_assets"))
          .map(([, params]) => params as unknown[]);
        expect(insertArgs).toHaveLength(2);
        const storageKeys = insertArgs.map((params) => params[1] as string);
        expect(storageKeys).toEqual(
          expect.arrayContaining([
            expect.stringMatching(/^users\/u1\/profile\/.+\.lg\.jpg$/),
            expect.stringMatching(/^users\/u1\/profile\/.+\.sm\.jpg$/),
          ]),
        );

        const failingClient = {
          query: vi
            .fn()
            .mockResolvedValueOnce(undefined)
            .mockRejectedValueOnce(new Error("db down"))
            .mockResolvedValueOnce(undefined),
        } as unknown as Parameters<typeof processAndStoreUploadedMedia>[0];

        await expect(
          processAndStoreUploadedMedia(failingClient, {
            file: new File([Buffer.from(ONE_PIXEL_PNG_BASE64, "base64")], "2.png", {
              type: "image/png",
            }),
            ownerId: "u1",
            entityType: "user_profile",
            entityId: "u1",
          }),
        ).rejects.toMatchObject({
          status: 500,
          messageKey: "mediaStorageFailed",
        });

        const corruptedPng = Buffer.from([
          0x89,
          0x50,
          0x4e,
          0x47,
          0x0d,
          0x0a,
          0x1a,
          0x0a,
          0x00,
          0x00,
          0x00,
          0x00,
          0x00,
          0x00,
          0x00,
          0x00,
        ]);
        const processingErrorClient = {
          query: vi.fn(),
        } as unknown as Parameters<typeof processAndStoreUploadedMedia>[0];
        await expect(
          processAndStoreUploadedMedia(processingErrorClient, {
            file: new File([corruptedPng], "3.png", {
              type: "image/png",
            }),
            ownerId: "u1",
            entityType: "recipe",
            entityId: "r1",
          }),
        ).rejects.toBeInstanceOf(MediaUploadError);
      },
    );
  });
});
