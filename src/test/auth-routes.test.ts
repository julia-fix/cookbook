import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const connectMock = vi.fn();
const releaseMock = vi.fn();

vi.mock("@/shared/server/db", () => ({
  dbPool: {
    connect: connectMock,
  },
}));

class MockAuthError extends Error {}

const createSessionMock = vi.fn();
const loginMock = vi.fn();
const registerMock = vi.fn();
const revokeSessionMock = vi.fn();

vi.mock("@/modules/auth/auth-service", () => ({
  AuthError: MockAuthError,
  createSession: createSessionMock,
  login: loginMock,
  register: registerMock,
  revokeSession: revokeSessionMock,
}));

const setSessionCookieMock = vi.fn();
const clearSessionCookieMock = vi.fn();

vi.mock("@/modules/auth/session-cookie", () => ({
  setSessionCookie: setSessionCookieMock,
  clearSessionCookie: clearSessionCookieMock,
}));

const getSessionTokenFromRequestMock = vi.fn();
const requireAuthenticatedUserMock = vi.fn();

vi.mock("@/modules/auth/request-auth", () => ({
  getSessionTokenFromRequest: getSessionTokenFromRequestMock,
  requireAuthenticatedUser: requireAuthenticatedUserMock,
}));

describe("auth routes", () => {
  beforeEach(() => {
    connectMock.mockReset();
    releaseMock.mockReset();
    createSessionMock.mockReset();
    loginMock.mockReset();
    registerMock.mockReset();
    revokeSessionMock.mockReset();
    setSessionCookieMock.mockReset();
    clearSessionCookieMock.mockReset();
    getSessionTokenFromRequestMock.mockReset();
    requireAuthenticatedUserMock.mockReset();

    connectMock.mockResolvedValue({
      query: vi.fn().mockResolvedValue({ rowCount: 1 }),
      release: releaseMock,
    });
  });

  it("handles register route branches", async () => {
    const { POST } = await import("@/app/api/auth/register/route");

    const missing = await POST(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "a@example.com" }),
      }),
    );
    expect(missing.status).toBe(400);

    registerMock.mockResolvedValueOnce({
      id: "u1",
      email: "a@example.com",
      username: "alice",
      displayName: "Alice",
    });
    createSessionMock.mockResolvedValueOnce("token123");

    const ok = await POST(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "a@example.com",
          username: "alice",
          displayName: "Alice",
          password: "password123",
        }),
      }),
    );
    expect(ok.status).toBe(201);
    expect(setSessionCookieMock).toHaveBeenCalledWith(expect.anything(), "token123");
    expect(releaseMock).toHaveBeenCalled();

    registerMock.mockRejectedValueOnce({ code: "23505" });
    const duplicate = await POST(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "a@example.com",
          username: "alice",
          displayName: "Alice",
          password: "password123",
        }),
      }),
    );
    expect(duplicate.status).toBe(409);

    registerMock.mockRejectedValueOnce({ code: "22000" });
    const otherCode = await POST(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "a@example.com",
          username: "alice",
          displayName: "Alice",
          password: "password123",
        }),
      }),
    );
    expect(otherCode.status).toBe(500);

    registerMock.mockRejectedValueOnce(new MockAuthError("bad"));
    const authError = await POST(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "a@example.com",
          username: "alice",
          displayName: "Alice",
          password: "password123",
        }),
      }),
    );
    expect(authError.status).toBe(400);

    registerMock.mockRejectedValueOnce(new Error("boom"));
    const genericError = await POST(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "a@example.com",
          username: "alice",
          displayName: "Alice",
          password: "password123",
        }),
      }),
    );
    expect(genericError.status).toBe(500);
  });

  it("handles login route branches", async () => {
    const { POST } = await import("@/app/api/auth/login/route");

    const missing = await POST(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "a@example.com" }),
      }),
    );
    expect(missing.status).toBe(400);

    loginMock.mockResolvedValueOnce({
      id: "u1",
      email: "a@example.com",
      username: "alice",
      displayName: "Alice",
    });
    createSessionMock.mockResolvedValueOnce("token123");
    const ok = await POST(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "a@example.com", password: "password123" }),
      }),
    );
    expect(ok.status).toBe(200);
    expect(setSessionCookieMock).toHaveBeenCalled();

    loginMock.mockRejectedValueOnce(new MockAuthError("invalid"));
    const unauthorized = await POST(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "a@example.com", password: "password123" }),
      }),
    );
    expect(unauthorized.status).toBe(401);

    loginMock.mockRejectedValueOnce(new Error("boom"));
    const genericError = await POST(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "a@example.com", password: "password123" }),
      }),
    );
    expect(genericError.status).toBe(500);
  });

  it("handles logout route branches", async () => {
    const { POST } = await import("@/app/api/auth/logout/route");

    getSessionTokenFromRequestMock.mockReturnValueOnce(null);
    const noToken = await POST(new NextRequest("http://localhost/api/auth/logout", { method: "POST" }));
    expect(noToken.status).toBe(200);

    getSessionTokenFromRequestMock.mockReturnValueOnce("token");
    const withToken = await POST(new NextRequest("http://localhost/api/auth/logout", { method: "POST" }));
    expect(withToken.status).toBe(200);
    expect(revokeSessionMock).toHaveBeenCalled();
    expect(clearSessionCookieMock).toHaveBeenCalled();
  });

  it("handles me route branches", async () => {
    const { GET } = await import("@/app/api/auth/me/route");

    requireAuthenticatedUserMock.mockResolvedValueOnce({
      id: "u1",
      email: "a@example.com",
      username: "alice",
      displayName: "Alice",
    });
    const ok = await GET(new NextRequest("http://localhost/api/auth/me"));
    expect(ok.status).toBe(200);

    requireAuthenticatedUserMock.mockRejectedValueOnce(new Error("UNAUTHENTICATED"));
    const unauthorized = await GET(new NextRequest("http://localhost/api/auth/me"));
    expect(unauthorized.status).toBe(401);
  });

  it("handles protected route branches", async () => {
    const { GET } = await import("@/app/api/protected/ping/route");

    requireAuthenticatedUserMock.mockResolvedValueOnce({
      id: "u1",
      email: "a@example.com",
      username: "alice",
      displayName: "Alice",
    });
    const ok = await GET(new NextRequest("http://localhost/api/protected/ping"));
    expect(ok.status).toBe(200);

    requireAuthenticatedUserMock.mockRejectedValueOnce(new Error("UNAUTHENTICATED"));
    const unauthorized = await GET(
      new NextRequest("http://localhost/api/protected/ping"),
    );
    expect(unauthorized.status).toBe(401);
  });
});
