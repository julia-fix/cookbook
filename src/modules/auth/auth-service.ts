import { randomBytes, scrypt as nodeScrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import type { PoolClient } from "pg";
import { SESSION_TTL_SECONDS } from "./constants";

const scrypt = promisify(nodeScrypt);

export type AuthUser = {
  id: string;
  email: string;
  username: string;
  display_name: string;
  status: "active" | "blocked" | "deleted";
  password_hash: string | null;
};

type PublicUser = {
  id: string;
  email: string;
  username: string;
  displayName: string;
  profileVisibility?: "private" | "friends" | "public";
  mainProfileMediaId?: string | null;
};

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  storedPasswordHash: string,
): Promise<boolean> {
  const [algorithm, salt, expectedHex] = storedPasswordHash.split("$");
  if (algorithm !== "scrypt" || !salt || !expectedHex) {
    return false;
  }
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  const expected = Buffer.from(expectedHex, "hex");
  if (expected.length !== derived.length) {
    return false;
  }
  return timingSafeEqual(expected, derived);
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  client: PoolClient,
  userId: string,
): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(token);

  await client.query(
    `
      insert into sessions(user_id, token_hash, expires_at)
      values($1, $2, now() + ($3 || ' second')::interval)
    `,
    [userId, tokenHash, SESSION_TTL_SECONDS],
  );

  return token;
}

export async function revokeSession(
  client: PoolClient,
  sessionToken: string,
): Promise<void> {
  await client.query(
    `
      update sessions
      set revoked_at = now()
      where token_hash = $1 and revoked_at is null
    `,
    [hashSessionToken(sessionToken)],
  );
}

export async function register(
  client: PoolClient,
  input: {
    email: string;
    username: string;
    displayName: string;
    password: string;
  },
): Promise<PublicUser> {
  if (input.password.length < 8) {
    throw new AuthError("Password must be at least 8 characters.");
  }

  const passwordHash = await hashPassword(input.password);
  const result = await client.query<{
    id: string;
    email: string;
    username: string;
    display_name: string;
  }>(
    `
      insert into users(email, username, display_name, password_hash)
      values($1, $2, $3, $4)
      returning id, email, username, display_name
    `,
    [input.email.toLowerCase(), input.username, input.displayName, passwordHash],
  );

  const row = result.rows[0];
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    displayName: row.display_name,
  };
}

export async function login(
  client: PoolClient,
  input: { email: string; password: string },
): Promise<PublicUser> {
  const result = await client.query<AuthUser>(
    `
      select id, email, username, display_name, status, password_hash
      from users
      where email = $1
      limit 1
    `,
    [input.email.toLowerCase()],
  );
  if (result.rowCount === 0) {
    throw new AuthError("Invalid email or password.");
  }

  const user = result.rows[0];
  if (user.status !== "active") {
    throw new AuthError("Account is not active.");
  }

  if (!user.password_hash) {
    throw new AuthError("Invalid email or password.");
  }

  const validPassword = await verifyPassword(input.password, user.password_hash);
  if (!validPassword) {
    throw new AuthError("Invalid email or password.");
  }

  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.display_name,
  };
}

export async function getAuthenticatedUser(
  client: PoolClient,
  sessionToken: string,
): Promise<PublicUser | null> {
  const result = await client.query<{
    id: string;
    email: string;
    username: string;
    display_name: string;
    profile_visibility: "private" | "friends" | "public";
    main_profile_media_id: string | null;
  }>(
    `
      select
        u.id,
        u.email,
        u.username,
        u.display_name,
        u.profile_visibility,
        u.main_profile_media_id
      from sessions s
      join users u on u.id = s.user_id
      where s.token_hash = $1
        and s.revoked_at is null
        and s.expires_at > now()
        and u.status = 'active'
      limit 1
    `,
    [hashSessionToken(sessionToken)],
  );

  if (result.rowCount === 0) {
    return null;
  }

  const row = result.rows[0];
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    displayName: row.display_name,
    profileVisibility: row.profile_visibility,
    mainProfileMediaId: row.main_profile_media_id,
  };
}
