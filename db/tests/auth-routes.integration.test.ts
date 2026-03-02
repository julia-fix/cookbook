// @vitest-environment node
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { prepareDatabase } from "./helpers";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { GET as meGet } from "@/app/api/auth/me/route";
import { GET as protectedPingGet } from "@/app/api/protected/ping/route";
import { PATCH as profilePatch } from "@/app/api/profile/me/route";

function extractSessionCookie(setCookie: string | null): string {
  if (!setCookie) {
    throw new Error("Missing set-cookie header");
  }
  const first = setCookie.split(";")[0];
  return first;
}

describe.sequential("Auth routes integration", () => {
  it("supports register -> me -> protected -> logout flow", async () => {
    await prepareDatabase();

    const registerResponse = await registerPost(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "alice@example.com",
          username: "alice",
          displayName: "Alice",
          password: "password123",
        }),
      }),
    );
    expect(registerResponse.status).toBe(201);
    const sessionCookie = extractSessionCookie(
      registerResponse.headers.get("set-cookie"),
    );

    const meResponse = await meGet(
      new NextRequest("http://localhost/api/auth/me", {
        headers: { cookie: sessionCookie },
      }),
    );
    expect(meResponse.status).toBe(200);

    const protectedResponse = await protectedPingGet(
      new NextRequest("http://localhost/api/protected/ping", {
        headers: { cookie: sessionCookie },
      }),
    );
    expect(protectedResponse.status).toBe(200);

    const logoutResponse = await logoutPost(
      new NextRequest("http://localhost/api/auth/logout", {
        method: "POST",
        headers: { cookie: sessionCookie },
      }),
    );
    expect(logoutResponse.status).toBe(200);

    const meAfterLogout = await meGet(
      new NextRequest("http://localhost/api/auth/me", {
        headers: { cookie: sessionCookie },
      }),
    );
    expect(meAfterLogout.status).toBe(401);
  }, 30000);

  it("supports login and rejects invalid password", async () => {
    await prepareDatabase();

    await registerPost(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "bob@example.com",
          username: "bob",
          displayName: "Bob",
          password: "password123",
        }),
      }),
    );

    const loginResponse = await loginPost(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "bob@example.com",
          password: "password123",
        }),
      }),
    );
    expect(loginResponse.status).toBe(200);

    const badLogin = await loginPost(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "bob@example.com",
          password: "wrong-password",
        }),
      }),
    );
    expect(badLogin.status).toBe(401);
  }, 30000);

  it("updates profile and exposes updated data via me", async () => {
    await prepareDatabase();

    const registerResponse = await registerPost(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "carol@example.com",
          username: "carol",
          displayName: "Carol",
          password: "password123",
        }),
      }),
    );
    const sessionCookie = extractSessionCookie(
      registerResponse.headers.get("set-cookie"),
    );

    const patchResponse = await profilePatch(
      new NextRequest("http://localhost/api/profile/me", {
        method: "PATCH",
        headers: { cookie: sessionCookie, "content-type": "application/json" },
        body: JSON.stringify({
          displayName: "Carol Updated",
          profileVisibility: "friends",
        }),
      }),
    );
    expect(patchResponse.status).toBe(200);

    const meResponse = await meGet(
      new NextRequest("http://localhost/api/auth/me", {
        headers: { cookie: sessionCookie },
      }),
    );
    expect(meResponse.status).toBe(200);
    const payload = (await meResponse.json()) as {
      user: { displayName: string; profileVisibility: string };
    };
    expect(payload.user.displayName).toBe("Carol Updated");
    expect(payload.user.profileVisibility).toBe("friends");
  }, 30000);
});
