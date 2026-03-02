import { describe, expect, it } from "vitest";
import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  setSessionCookie,
} from "@/modules/auth/session-cookie";
import { SESSION_COOKIE_NAME } from "@/modules/auth/constants";

describe("session-cookie", () => {
  it("sets and clears session cookie", () => {
    const response = NextResponse.json({ ok: true });
    setSessionCookie(response, "token-123");

    const setCookieHeader = response.headers.get("set-cookie");
    expect(setCookieHeader).toContain(`${SESSION_COOKIE_NAME}=token-123`);
    expect(setCookieHeader).toContain("HttpOnly");

    clearSessionCookie(response);
    const clearedHeader = response.headers.get("set-cookie");
    expect(clearedHeader).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(clearedHeader).toContain("Max-Age=0");
  });
});
