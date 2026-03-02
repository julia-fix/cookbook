import { describe, expect, it, vi } from "vitest";
import {
  AuthError,
  createSession,
  getAuthenticatedUser,
  hashPassword,
  hashSessionToken,
  login,
  register,
  revokeSession,
  verifyPassword,
} from "@/modules/auth/auth-service";

type QueryFn = ReturnType<typeof vi.fn>;

function createClient(queryImpl?: (...args: unknown[]) => unknown): {
  query: QueryFn;
} {
  return {
    query: vi.fn(queryImpl),
  };
}

describe("auth-service", () => {
  it("hashes and verifies passwords", async () => {
    const hash = await hashPassword("very-secure-password");
    expect(hash.startsWith("scrypt$")).toBe(true);
    await expect(verifyPassword("very-secure-password", hash)).resolves.toBe(true);
    await expect(verifyPassword("wrong-password", hash)).resolves.toBe(false);
    await expect(verifyPassword("x", "bad-format")).resolves.toBe(false);
    await expect(verifyPassword("x", "scrypt$salt$00")).resolves.toBe(false);
  });

  it("hashes session token deterministically", () => {
    expect(hashSessionToken("abc")).toBe(hashSessionToken("abc"));
    expect(hashSessionToken("abc")).not.toBe(hashSessionToken("def"));
  });

  it("creates and revokes sessions", async () => {
    const client = createClient(async () => ({ rowCount: 1 }));
    const token = await createSession(client as never, "user-1");
    expect(token.length).toBeGreaterThan(10);
    await revokeSession(client as never, token);
    expect(client.query).toHaveBeenCalledTimes(2);
  });

  it("registers user and enforces password length", async () => {
    const client = createClient(async () => ({
      rows: [
        {
          id: "u1",
          email: "a@example.com",
          username: "alice",
          display_name: "Alice",
        },
      ],
    }));

    const user = await register(client as never, {
      email: "A@Example.com",
      username: "alice",
      displayName: "Alice",
      password: "strongpass",
    });
    expect(user.email).toBe("a@example.com");

    await expect(
      register(client as never, {
        email: "b@example.com",
        username: "bob",
        displayName: "Bob",
        password: "short",
      }),
    ).rejects.toBeInstanceOf(AuthError);
  });

  it("logs in active users and rejects invalid credentials", async () => {
    const hash = await hashPassword("password123");
    const client = createClient(async () => ({
      rowCount: 1,
      rows: [
        {
          id: "u1",
          email: "a@example.com",
          username: "alice",
          display_name: "Alice",
          status: "active",
          password_hash: hash,
        },
      ],
    }));

    const user = await login(client as never, {
      email: "A@example.com",
      password: "password123",
    });
    expect(user.username).toBe("alice");

    await expect(
      login(client as never, {
        email: "A@example.com",
        password: "wrong",
      }),
    ).rejects.toBeInstanceOf(AuthError);
  });

  it("rejects non-active and missing users on login", async () => {
    const missing = createClient(async () => ({ rowCount: 0, rows: [] }));
    await expect(
      login(missing as never, { email: "x@y.com", password: "password123" }),
    ).rejects.toBeInstanceOf(AuthError);

    const blocked = createClient(async () => ({
      rowCount: 1,
      rows: [
        {
          id: "u2",
          email: "b@example.com",
          username: "bob",
          display_name: "Bob",
          status: "blocked",
          password_hash: "scrypt$bad$bad",
        },
      ],
    }));
    await expect(
      login(blocked as never, { email: "b@example.com", password: "password123" }),
    ).rejects.toBeInstanceOf(AuthError);

    const noPassword = createClient(async () => ({
      rowCount: 1,
      rows: [
        {
          id: "u3",
          email: "c@example.com",
          username: "carol",
          display_name: "Carol",
          status: "active",
          password_hash: null,
        },
      ],
    }));
    await expect(
      login(noPassword as never, {
        email: "c@example.com",
        password: "password123",
      }),
    ).rejects.toBeInstanceOf(AuthError);
  });

  it("resolves authenticated user from session", async () => {
    const found = createClient(async () => ({
      rowCount: 1,
      rows: [
        {
          id: "u1",
          email: "a@example.com",
          username: "alice",
          display_name: "Alice",
          profile_visibility: "public",
          main_profile_media_id: null,
        },
      ],
    }));
    await expect(getAuthenticatedUser(found as never, "token")).resolves.toEqual({
      id: "u1",
      email: "a@example.com",
      username: "alice",
      displayName: "Alice",
      profileVisibility: "public",
      mainProfileMediaId: null,
    });

    const missing = createClient(async () => ({ rowCount: 0, rows: [] }));
    await expect(getAuthenticatedUser(missing as never, "token")).resolves.toBeNull();
  });
});
