// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const connectMock = vi.fn();
const releaseMock = vi.fn();
vi.mock("@/shared/server/db", () => ({
  dbPool: { connect: connectMock },
}));

const getOptionalAuthenticatedUserMock = vi.fn();
vi.mock("@/modules/auth/request-auth", () => ({
  getOptionalAuthenticatedUser: getOptionalAuthenticatedUserMock,
}));

const readMediaForViewerMock = vi.fn();
class MockMediaViewError extends Error {
  status: number;
  messageKey: "mediaForbidden" | "mediaNotFound";

  constructor(
    status: number,
    messageKey: "mediaForbidden" | "mediaNotFound",
    message: string,
  ) {
    super(message);
    this.status = status;
    this.messageKey = messageKey;
  }
}

vi.mock("@/modules/media/media-view-service", () => ({
  MediaViewError: MockMediaViewError,
  readMediaForViewer: readMediaForViewerMock,
}));

describe("media view route", () => {
  beforeEach(() => {
    connectMock.mockReset();
    releaseMock.mockReset();
    getOptionalAuthenticatedUserMock.mockReset();
    readMediaForViewerMock.mockReset();
    connectMock.mockResolvedValue({ query: vi.fn(), release: releaseMock });
  });

  it("returns media bytes with cache headers", async () => {
    const { GET } = await import("@/app/api/media/[imageId]/[variant]/route");

    getOptionalAuthenticatedUserMock.mockResolvedValueOnce({ id: "u1" });
    readMediaForViewerMock.mockResolvedValueOnce({
      bytes: Buffer.from("bytes"),
      mimeType: "image/jpeg",
      isProtected: true,
    });
    const protectedResponse = await GET(
      new NextRequest("http://localhost/api/media/img1/lg"),
      { params: Promise.resolve({ imageId: "img1", variant: "lg" }) },
    );
    expect(protectedResponse.status).toBe(200);
    expect(protectedResponse.headers.get("cache-control")).toBe("private, no-store");

    getOptionalAuthenticatedUserMock.mockResolvedValueOnce(null);
    readMediaForViewerMock.mockResolvedValueOnce({
      bytes: Buffer.from("bytes"),
      mimeType: "image/jpeg",
      isProtected: false,
    });
    const publicResponse = await GET(
      new NextRequest("http://localhost/api/media/img2/sm"),
      { params: Promise.resolve({ imageId: "img2", variant: "sm" }) },
    );
    expect(publicResponse.status).toBe(200);
    expect(publicResponse.headers.get("cache-control")).toContain("public");
  });

  it("handles media and internal errors", async () => {
    const { GET } = await import("@/app/api/media/[imageId]/[variant]/route");

    getOptionalAuthenticatedUserMock.mockResolvedValueOnce(null);
    readMediaForViewerMock.mockRejectedValueOnce(
      new MockMediaViewError(403, "mediaForbidden", "forbidden"),
    );
    const forbidden = await GET(
      new NextRequest("http://localhost/api/media/img1/lg"),
      { params: Promise.resolve({ imageId: "img1", variant: "lg" }) },
    );
    expect(forbidden.status).toBe(403);

    getOptionalAuthenticatedUserMock.mockResolvedValueOnce(null);
    readMediaForViewerMock.mockRejectedValueOnce(new Error("explode"));
    const internal = await GET(
      new NextRequest("http://localhost/api/media/img1/lg"),
      { params: Promise.resolve({ imageId: "img1", variant: "lg" }) },
    );
    expect(internal.status).toBe(500);
  });
});
