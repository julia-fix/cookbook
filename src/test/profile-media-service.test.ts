// @vitest-environment node
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  ProfileMediaError,
  deleteProfileImage,
  listProfileMedia,
  setMainProfileImage,
} from "@/modules/profiles/profile-media-service";

describe("profile-media-service", () => {
  it("lists and groups profile media rows", async () => {
    const client = {
      query: vi
        .fn()
        .mockResolvedValueOnce({ rows: [{ image_id: "img-main" }] })
        .mockResolvedValueOnce({
          rows: [
            {
              id: "m1",
              image_id: "img-main",
              variant: "lg",
              storage_key: "users/u1/profile/img-main.lg.jpg",
              mime_type: "image/jpeg",
              size_bytes: 100,
              width: 100,
              height: 100,
              created_at: "2026-03-02T00:00:00.000Z",
            },
            {
              id: "m2",
              image_id: "img-main",
              variant: "sm",
              storage_key: "users/u1/profile/img-main.sm.jpg",
              mime_type: "image/jpeg",
              size_bytes: 90,
              width: 90,
              height: 90,
              created_at: "2026-03-02T00:00:00.000Z",
            },
          ],
        }),
    };

    const result = await listProfileMedia(client as never, "u1");
    expect(result.mainImageId).toBe("img-main");
    expect(result.images).toHaveLength(1);
    expect(result.images[0].variants).toHaveLength(2);
    expect(result.images[0].variants[0].url).toContain("/api/media/img-main/");
  });

  it("sets and clears main image with validation", async () => {
    const client = {
      query: vi
        .fn()
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [{ id: "media-lg" }],
        })
        .mockResolvedValueOnce({}),
    };

    await expect(setMainProfileImage(client as never, "u1", "img1")).resolves.toBeUndefined();
    await expect(setMainProfileImage(client as never, "u1", null)).resolves.toBeUndefined();

    const missingClient = {
      query: vi.fn().mockResolvedValueOnce({ rowCount: 0, rows: [] }),
    };
    await expect(
      setMainProfileImage(missingClient as never, "u1", "missing"),
    ).rejects.toBeInstanceOf(ProfileMediaError);
  });

  it("deletes profile image rows and files", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "profile-media-service-"));
    process.env.MEDIA_UPLOAD_ROOT = root;
    const key = "users/u1/profile/img1.lg.jpg";
    const filePath = path.join(root, key);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, "x");

    const client = {
      query: vi
        .fn()
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [{ id: "m1", storage_key: key }],
        })
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({}),
    };

    await deleteProfileImage(client as never, "u1", "img1");
    await expect(fs.readFile(filePath)).rejects.toBeTruthy();

    const missingClient = {
      query: vi.fn().mockResolvedValueOnce({ rowCount: 0, rows: [] }),
    };
    await expect(
      deleteProfileImage(missingClient as never, "u1", "missing"),
    ).rejects.toBeInstanceOf(ProfileMediaError);

    await fs.rm(root, { recursive: true, force: true });
  });
});
