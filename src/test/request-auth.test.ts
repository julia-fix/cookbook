import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  getOptionalAuthenticatedUser,
  getSessionTokenFromRequest,
  requireAuthenticatedUser,
} from "@/modules/auth/request-auth";

vi.mock("@/modules/auth/auth-service", () => ({
  getAuthenticatedUser: vi.fn(),
}));

describe("request-auth", () => {
  it("extracts session token from cookies", () => {
    const request = new NextRequest("http://localhost", {
      headers: { cookie: "cookbook_session=token123" },
    });
    expect(getSessionTokenFromRequest(request)).toBe("token123");

    const requestWithoutCookie = new NextRequest("http://localhost");
    expect(getSessionTokenFromRequest(requestWithoutCookie)).toBeNull();
  });

  it("requires authenticated user", async () => {
    const { getAuthenticatedUser } = await import("@/modules/auth/auth-service");
    vi.mocked(getAuthenticatedUser).mockResolvedValueOnce({
      id: "u1",
      email: "a@example.com",
      username: "alice",
      displayName: "Alice",
    });

    const request = new NextRequest("http://localhost", {
      headers: { cookie: "cookbook_session=token123" },
    });
    await expect(requireAuthenticatedUser({} as never, request)).resolves.toEqual({
      id: "u1",
      email: "a@example.com",
      username: "alice",
      displayName: "Alice",
    });

    vi.mocked(getAuthenticatedUser).mockResolvedValueOnce(null);
    await expect(requireAuthenticatedUser({} as never, request)).rejects.toThrow(
      "UNAUTHENTICATED",
    );

    const requestWithoutCookie = new NextRequest("http://localhost");
    await expect(
      requireAuthenticatedUser({} as never, requestWithoutCookie),
    ).rejects.toThrow("UNAUTHENTICATED");
  });

  it("resolves optional authenticated user", async () => {
    const { getAuthenticatedUser } = await import("@/modules/auth/auth-service");
    vi.mocked(getAuthenticatedUser).mockResolvedValueOnce({
      id: "u1",
      email: "a@example.com",
      username: "alice",
      displayName: "Alice",
    });

    const request = new NextRequest("http://localhost", {
      headers: { cookie: "cookbook_session=token123" },
    });
    await expect(getOptionalAuthenticatedUser({} as never, request)).resolves.toEqual({
      id: "u1",
      email: "a@example.com",
      username: "alice",
      displayName: "Alice",
    });

    const requestWithoutCookie = new NextRequest("http://localhost");
    await expect(
      getOptionalAuthenticatedUser({} as never, requestWithoutCookie),
    ).resolves.toBeNull();
  });
});
