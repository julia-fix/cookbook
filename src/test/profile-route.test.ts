import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const connectMock = vi.fn();
const releaseMock = vi.fn();

vi.mock("@/shared/server/db", () => ({
  dbPool: { connect: connectMock },
}));

const requireAuthenticatedUserMock = vi.fn();
vi.mock("@/modules/auth/request-auth", () => ({
  requireAuthenticatedUser: requireAuthenticatedUserMock,
}));

const getProfileByUserIdMock = vi.fn();
const updateProfileMock = vi.fn();
vi.mock("@/modules/profiles/profile-service", () => ({
  getProfileByUserId: getProfileByUserIdMock,
  updateProfile: updateProfileMock,
}));

describe("profile route", () => {
  beforeEach(() => {
    releaseMock.mockReset();
    connectMock.mockReset();
    requireAuthenticatedUserMock.mockReset();
    getProfileByUserIdMock.mockReset();
    updateProfileMock.mockReset();

    connectMock.mockResolvedValue({
      release: releaseMock,
      query: vi.fn(),
    });
  });

  it("handles GET branches", async () => {
    const { GET } = await import("@/app/api/profile/me/route");

    requireAuthenticatedUserMock.mockResolvedValueOnce({ id: "u1" });
    getProfileByUserIdMock.mockResolvedValueOnce(null);
    const notFound = await GET(new NextRequest("http://localhost/api/profile/me"));
    expect(notFound.status).toBe(404);

    requireAuthenticatedUserMock.mockResolvedValueOnce({ id: "u1" });
    getProfileByUserIdMock.mockResolvedValueOnce({ id: "u1" });
    const ok = await GET(new NextRequest("http://localhost/api/profile/me"));
    expect(ok.status).toBe(200);

    requireAuthenticatedUserMock.mockRejectedValueOnce(new Error("UNAUTHENTICATED"));
    const unauthorized = await GET(new NextRequest("http://localhost/api/profile/me"));
    expect(unauthorized.status).toBe(401);
  });

  it("handles PATCH branches", async () => {
    const { PATCH } = await import("@/app/api/profile/me/route");

    const invalid = await PATCH(
      new NextRequest("http://localhost/api/profile/me", {
        method: "PATCH",
        body: JSON.stringify({ displayName: "", profileVisibility: "public" }),
      }),
    );
    expect(invalid.status).toBe(400);

    requireAuthenticatedUserMock.mockResolvedValueOnce({ id: "u1" });
    updateProfileMock.mockResolvedValueOnce({ id: "u1" });
    const ok = await PATCH(
      new NextRequest("http://localhost/api/profile/me", {
        method: "PATCH",
        body: JSON.stringify({
          displayName: "Alice",
          profileVisibility: "friends",
        }),
      }),
    );
    expect(ok.status).toBe(200);

    requireAuthenticatedUserMock.mockRejectedValueOnce(new Error("UNAUTHENTICATED"));
    const unauthorized = await PATCH(
      new NextRequest("http://localhost/api/profile/me", {
        method: "PATCH",
        body: JSON.stringify({
          displayName: "Alice",
          profileVisibility: "friends",
        }),
      }),
    );
    expect(unauthorized.status).toBe(401);
  });
});
