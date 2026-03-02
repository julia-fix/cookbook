// @vitest-environment node
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

async function withFreshMediaViewModule<T>(
  fn: (mod: typeof import("@/modules/media/media-view-service")) => Promise<T>,
): Promise<T> {
  vi.resetModules();
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "media-view-test-"));
  process.env.MEDIA_UPLOAD_ROOT = root;
  const mod = await import("@/modules/media/media-view-service");
  try {
    return await fn(mod);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
}

describe("media view service", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("evaluates visibility access rules", async () => {
    await withFreshMediaViewModule(async ({ canViewByVisibility }) => {
      const friendClient = {
        query: vi.fn().mockResolvedValueOnce({ rowCount: 1 }),
      } as unknown as Parameters<typeof canViewByVisibility>[0];
      const notFriendClient = {
        query: vi.fn().mockResolvedValueOnce({ rowCount: 0 }),
      } as unknown as Parameters<typeof canViewByVisibility>[0];

      await expect(
        canViewByVisibility(friendClient, {
          visibility: "private",
          ownerId: "u1",
          viewerId: "u1",
        }),
      ).resolves.toBe(true);

      await expect(
        canViewByVisibility(friendClient, {
          visibility: "public",
          ownerId: "u1",
          viewerId: null,
        }),
      ).resolves.toBe(true);

      await expect(
        canViewByVisibility(friendClient, {
          visibility: "private",
          ownerId: "u1",
          viewerId: "u2",
        }),
      ).resolves.toBe(false);

      await expect(
        canViewByVisibility(friendClient, {
          visibility: "friends",
          ownerId: "u1",
          viewerId: null,
        }),
      ).resolves.toBe(false);

      await expect(
        canViewByVisibility(friendClient, {
          visibility: "friends",
          ownerId: "u1",
          viewerId: "u2",
        }),
      ).resolves.toBe(true);

      await expect(
        canViewByVisibility(notFriendClient, {
          visibility: "friends",
          ownerId: "u1",
          viewerId: "u3",
        }),
      ).resolves.toBe(false);
    });
  });

  it("resolves and reads profile media with policy checks", async () => {
    await withFreshMediaViewModule(
      async ({ readMediaForViewer, MediaViewError }) => {
        const imagePath = path.join(
          process.env.MEDIA_UPLOAD_ROOT as string,
          "users/u1/profile/img-1.lg.jpg",
        );
        await fs.mkdir(path.dirname(imagePath), { recursive: true });
        await fs.writeFile(imagePath, Buffer.from("image-bytes"));

        const client = {
          query: vi
            .fn()
            .mockResolvedValueOnce({
              rowCount: 1,
              rows: [
                {
                  image_id: "img-1",
                  storage_key: "users/u1/profile/img-1.lg.jpg",
                  owner_id: "u1",
                  entity_type: "user_profile",
                  entity_id: "u1",
                  variant: "lg",
                  mime_type: "image/jpeg",
                  size_bytes: 10,
                  profile_visibility: "friends",
                  recipe_visibility: null,
                  recipe_author_id: null,
                },
              ],
            })
            .mockResolvedValueOnce({ rowCount: 1 }),
        } as unknown as Parameters<typeof readMediaForViewer>[0];

        const payload = await readMediaForViewer(client, {
          imageId: "img-1",
          variant: "lg",
          viewerId: "u2",
        });
        expect(payload.bytes.toString()).toBe("image-bytes");
        expect(payload.isProtected).toBe(true);

        const missingClient = {
          query: vi.fn().mockResolvedValueOnce({ rowCount: 0, rows: [] }),
        } as unknown as Parameters<typeof readMediaForViewer>[0];
        await expect(
          readMediaForViewer(missingClient, {
            imageId: "missing",
            variant: "lg",
            viewerId: null,
          }),
        ).rejects.toMatchObject({ status: 404, messageKey: "mediaNotFound" });

        const forbiddenClient = {
          query: vi.fn().mockResolvedValueOnce({
            rowCount: 1,
            rows: [
              {
                image_id: "img-2",
                storage_key: "users/u1/profile/img-2.lg.jpg",
                owner_id: "u1",
                entity_type: "user_profile",
                entity_id: "u1",
                variant: "lg",
                mime_type: "image/jpeg",
                size_bytes: 10,
                profile_visibility: "private",
                recipe_visibility: null,
                recipe_author_id: null,
              },
            ],
          }),
        } as unknown as Parameters<typeof readMediaForViewer>[0];
        await expect(
          readMediaForViewer(forbiddenClient, {
            imageId: "img-2",
            variant: "lg",
            viewerId: "u3",
          }),
        ).rejects.toBeInstanceOf(MediaViewError);
      },
    );
  });

  it("reads recipe media and validates variant input", async () => {
    await withFreshMediaViewModule(async ({ readMediaForViewer }) => {
      const imagePath = path.join(
        process.env.MEDIA_UPLOAD_ROOT as string,
        "recipes/r1/img-1.sm.jpg",
      );
      await fs.mkdir(path.dirname(imagePath), { recursive: true });
      await fs.writeFile(imagePath, Buffer.from("recipe-bytes"));

      const client = {
        query: vi.fn().mockResolvedValueOnce({
          rowCount: 1,
          rows: [
            {
              image_id: "img-1",
              storage_key: "recipes/r1/img-1.sm.jpg",
              owner_id: "u1",
              entity_type: "recipe",
              entity_id: "r1",
              variant: "sm",
              mime_type: "image/jpeg",
              size_bytes: 12,
              profile_visibility: null,
              recipe_visibility: "public",
              recipe_author_id: "u1",
            },
          ],
        }),
      } as unknown as Parameters<typeof readMediaForViewer>[0];

      const payload = await readMediaForViewer(client, {
        imageId: "img-1",
        variant: "sm",
        viewerId: null,
      });
      expect(payload.bytes.toString()).toBe("recipe-bytes");
      expect(payload.isProtected).toBe(false);

      await expect(
        readMediaForViewer(client, {
          imageId: "img-1",
          variant: "bad" as "lg",
          viewerId: null,
        }),
      ).rejects.toMatchObject({ status: 400, messageKey: "invalidMediaVariant" });

      const missingFileClient = {
        query: vi.fn().mockResolvedValueOnce({
          rowCount: 1,
          rows: [
            {
              image_id: "img-3",
              storage_key: "recipes/r1/img-3.sm.jpg",
              owner_id: "u1",
              entity_type: "recipe",
              entity_id: "r1",
              variant: "sm",
              mime_type: "image/jpeg",
              size_bytes: 12,
              profile_visibility: null,
              recipe_visibility: "public",
              recipe_author_id: "u1",
            },
          ],
        }),
      } as unknown as Parameters<typeof readMediaForViewer>[0];
      await expect(
        readMediaForViewer(missingFileClient, {
          imageId: "img-3",
          variant: "sm",
          viewerId: null,
        }),
      ).rejects.toMatchObject({ status: 404, messageKey: "mediaNotFound" });
    });
  });
});
