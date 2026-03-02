import type { PoolClient } from "pg";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "./constants";
import { getAuthenticatedUser } from "./auth-service";

export function getSessionTokenFromRequest(request: NextRequest): string | null {
  const cookie = request.cookies.get(SESSION_COOKIE_NAME);
  return cookie?.value ?? null;
}

export async function requireAuthenticatedUser(
  client: PoolClient,
  request: NextRequest,
): Promise<{
  id: string;
  email: string;
  username: string;
  displayName: string;
  profileVisibility?: "private" | "friends" | "public";
}> {
  const token = getSessionTokenFromRequest(request);
  if (!token) {
    throw new Error("UNAUTHENTICATED");
  }

  const user = await getAuthenticatedUser(client, token);
  if (!user) {
    throw new Error("UNAUTHENTICATED");
  }
  return user;
}

export async function getOptionalAuthenticatedUser(
  client: PoolClient,
  request: NextRequest,
): Promise<{
  id: string;
  email: string;
  username: string;
  displayName: string;
  profileVisibility?: "private" | "friends" | "public";
} | null> {
  const token = getSessionTokenFromRequest(request);
  if (!token) {
    return null;
  }

  return getAuthenticatedUser(client, token);
}
