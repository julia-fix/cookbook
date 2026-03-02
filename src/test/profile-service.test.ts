import { describe, expect, it, vi } from "vitest";
import { getProfileByUserId, updateProfile } from "@/modules/profiles/profile-service";

describe("profile-service", () => {
  it("returns null when profile not found", async () => {
    const client = {
      query: vi.fn().mockResolvedValue({ rowCount: 0, rows: [] }),
    };

    await expect(getProfileByUserId(client as never, "u1")).resolves.toBeNull();
  });

  it("maps profile rows", async () => {
    const client = {
      query: vi.fn().mockResolvedValue({
        rowCount: 1,
        rows: [
          {
            id: "u1",
            email: "a@example.com",
            username: "alice",
            display_name: "Alice",
            profile_visibility: "friends",
            main_profile_media_id: null,
          },
        ],
      }),
    };

    await expect(getProfileByUserId(client as never, "u1")).resolves.toEqual({
      id: "u1",
      email: "a@example.com",
      username: "alice",
      displayName: "Alice",
      profileVisibility: "friends",
      mainProfileMediaId: null,
    });

    await expect(
      updateProfile(client as never, "u1", {
        displayName: "Alice 2",
        profileVisibility: "public",
      }),
    ).resolves.toEqual({
      id: "u1",
      email: "a@example.com",
      username: "alice",
      displayName: "Alice",
      profileVisibility: "friends",
      mainProfileMediaId: null,
    });
  });
});
