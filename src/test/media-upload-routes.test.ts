// @vitest-environment node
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

const ensureRecipeOwnedByUserMock = vi.fn();
const processAndStoreUploadedMediaMock = vi.fn();
class MockMediaUploadError extends Error {
  status: number;
  messageKey: "mediaUnsupportedType";

  constructor(status: number, messageKey: "mediaUnsupportedType", message: string) {
    super(message);
    this.status = status;
    this.messageKey = messageKey;
  }
}

vi.mock("@/modules/media/media-upload-service", () => ({
  MediaUploadError: MockMediaUploadError,
  ensureRecipeOwnedByUser: ensureRecipeOwnedByUserMock,
  processAndStoreUploadedMedia: processAndStoreUploadedMediaMock,
}));

function buildRequestWithFile(url: string): NextRequest {
  const form = new FormData();
  form.append("file", new File([Buffer.from("abc")], "x.png", { type: "image/png" }));
  return new NextRequest(url, { method: "POST", body: form });
}

describe("media upload routes", () => {
  beforeEach(() => {
    connectMock.mockReset();
    releaseMock.mockReset();
    requireAuthenticatedUserMock.mockReset();
    ensureRecipeOwnedByUserMock.mockReset();
    processAndStoreUploadedMediaMock.mockReset();
    connectMock.mockResolvedValue({ query: vi.fn(), release: releaseMock });
  });

  it("handles profile upload branches", async () => {
    const { POST } = await import("@/app/api/media/profile/upload/route");

    const missingFile = await POST(
      new NextRequest("http://localhost/api/media/profile/upload", { method: "POST" }),
    );
    expect(missingFile.status).toBe(400);

    requireAuthenticatedUserMock.mockResolvedValueOnce({ id: "u1" });
    processAndStoreUploadedMediaMock.mockResolvedValueOnce({ imageId: "img1" });
    const success = await POST(
      buildRequestWithFile("http://localhost/api/media/profile/upload"),
    );
    expect(success.status).toBe(201);

    requireAuthenticatedUserMock.mockResolvedValueOnce({ id: "u1" });
    processAndStoreUploadedMediaMock.mockRejectedValueOnce(
      new MockMediaUploadError(415, "mediaUnsupportedType", "bad"),
    );
    const invalid = await POST(
      buildRequestWithFile("http://localhost/api/media/profile/upload"),
    );
    expect(invalid.status).toBe(415);

    requireAuthenticatedUserMock.mockRejectedValueOnce(new Error("UNAUTHENTICATED"));
    const unauth = await POST(
      buildRequestWithFile("http://localhost/api/media/profile/upload"),
    );
    expect(unauth.status).toBe(401);

    requireAuthenticatedUserMock.mockRejectedValueOnce(new Error("DB exploded"));
    const internal = await POST(
      buildRequestWithFile("http://localhost/api/media/profile/upload"),
    );
    expect(internal.status).toBe(500);
  });

  it("handles recipe upload branches", async () => {
    const { POST } = await import("@/app/api/media/recipes/[recipeId]/upload/route");

    const missing = await POST(
      new NextRequest("http://localhost/api/media/recipes/r1/upload", {
        method: "POST",
      }),
      { params: Promise.resolve({ recipeId: "r1" }) },
    );
    expect(missing.status).toBe(400);

    requireAuthenticatedUserMock.mockResolvedValueOnce({ id: "u1" });
    ensureRecipeOwnedByUserMock.mockResolvedValueOnce(undefined);
    processAndStoreUploadedMediaMock.mockResolvedValueOnce({ imageId: "img1" });
    const success = await POST(
      buildRequestWithFile("http://localhost/api/media/recipes/r1/upload"),
      { params: Promise.resolve({ recipeId: "r1" }) },
    );
    expect(success.status).toBe(201);

    requireAuthenticatedUserMock.mockResolvedValueOnce({ id: "u1" });
    ensureRecipeOwnedByUserMock.mockRejectedValueOnce(
      new MockMediaUploadError(404, "mediaUnsupportedType", "no"),
    );
    const mediaError = await POST(
      buildRequestWithFile("http://localhost/api/media/recipes/r1/upload"),
      { params: Promise.resolve({ recipeId: "r1" }) },
    );
    expect(mediaError.status).toBe(404);

    requireAuthenticatedUserMock.mockRejectedValueOnce(new Error("UNAUTHENTICATED"));
    const unauth = await POST(
      buildRequestWithFile("http://localhost/api/media/recipes/r1/upload"),
      { params: Promise.resolve({ recipeId: "r1" }) },
    );
    expect(unauth.status).toBe(401);

    requireAuthenticatedUserMock.mockRejectedValueOnce(new Error("explode"));
    const internal = await POST(
      buildRequestWithFile("http://localhost/api/media/recipes/r1/upload"),
      { params: Promise.resolve({ recipeId: "r1" }) },
    );
    expect(internal.status).toBe(500);
  });
});
