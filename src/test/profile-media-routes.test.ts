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

const listProfileMediaMock = vi.fn();
const setMainProfileImageMock = vi.fn();
const deleteProfileImageMock = vi.fn();
class MockProfileMediaError extends Error {
  status: number;
  messageKey: "profileMediaNotFound";
  constructor(status: number, messageKey: "profileMediaNotFound", message: string) {
    super(message);
    this.status = status;
    this.messageKey = messageKey;
  }
}

vi.mock("@/modules/profiles/profile-media-service", () => ({
  ProfileMediaError: MockProfileMediaError,
  listProfileMedia: listProfileMediaMock,
  setMainProfileImage: setMainProfileImageMock,
  deleteProfileImage: deleteProfileImageMock,
}));

describe("profile media routes", () => {
  beforeEach(() => {
    connectMock.mockReset();
    releaseMock.mockReset();
    requireAuthenticatedUserMock.mockReset();
    listProfileMediaMock.mockReset();
    setMainProfileImageMock.mockReset();
    deleteProfileImageMock.mockReset();
    connectMock.mockResolvedValue({ release: releaseMock, query: vi.fn() });
  });

  it("handles list route", async () => {
    const { GET } = await import("@/app/api/profile/media/route");

    requireAuthenticatedUserMock.mockResolvedValueOnce({ id: "u1" });
    listProfileMediaMock.mockResolvedValueOnce({ images: [] });
    const ok = await GET(new NextRequest("http://localhost/api/profile/media"));
    expect(ok.status).toBe(200);

    requireAuthenticatedUserMock.mockRejectedValueOnce(new Error("UNAUTHENTICATED"));
    const unauthorized = await GET(new NextRequest("http://localhost/api/profile/media"));
    expect(unauthorized.status).toBe(401);
  });

  it("handles set main route", async () => {
    const { PATCH } = await import("@/app/api/profile/media/main/route");

    const invalid = await PATCH(
      new NextRequest("http://localhost/api/profile/media/main", {
        method: "PATCH",
        body: JSON.stringify({ bad: true }),
      }),
    );
    expect(invalid.status).toBe(400);

    requireAuthenticatedUserMock.mockResolvedValueOnce({ id: "u1" });
    setMainProfileImageMock.mockResolvedValueOnce(undefined);
    const ok = await PATCH(
      new NextRequest("http://localhost/api/profile/media/main", {
        method: "PATCH",
        body: JSON.stringify({ imageId: "img1" }),
      }),
    );
    expect(ok.status).toBe(200);

    requireAuthenticatedUserMock.mockResolvedValueOnce({ id: "u1" });
    setMainProfileImageMock.mockRejectedValueOnce(
      new MockProfileMediaError(404, "profileMediaNotFound", "not found"),
    );
    const notFound = await PATCH(
      new NextRequest("http://localhost/api/profile/media/main", {
        method: "PATCH",
        body: JSON.stringify({ imageId: "img1" }),
      }),
    );
    expect(notFound.status).toBe(404);
  });

  it("handles delete route", async () => {
    const { DELETE } = await import("@/app/api/profile/media/[imageId]/route");

    requireAuthenticatedUserMock.mockResolvedValueOnce({ id: "u1" });
    deleteProfileImageMock.mockResolvedValueOnce(undefined);
    const ok = await DELETE(
      new NextRequest("http://localhost/api/profile/media/img1", { method: "DELETE" }),
      { params: Promise.resolve({ imageId: "img1" }) },
    );
    expect(ok.status).toBe(200);

    requireAuthenticatedUserMock.mockResolvedValueOnce({ id: "u1" });
    deleteProfileImageMock.mockRejectedValueOnce(
      new MockProfileMediaError(404, "profileMediaNotFound", "not found"),
    );
    const notFound = await DELETE(
      new NextRequest("http://localhost/api/profile/media/img1", { method: "DELETE" }),
      { params: Promise.resolve({ imageId: "img1" }) },
    );
    expect(notFound.status).toBe(404);
  });
});
