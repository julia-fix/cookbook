// @vitest-environment node
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { describe, expect, it } from "vitest";
import { getDatabaseUrl } from "../migrator";
import { prepareDatabase } from "./helpers";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { NextRequest } from "next/server";

const ONE_PIXEL_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5nXioAAAAASUVORK5CYII=";

function extractSessionCookie(setCookie: string | null): string {
  if (!setCookie) {
    throw new Error("Missing set-cookie header");
  }
  return setCookie.split(";")[0];
}

type RegisteredUser = {
  id: string;
  cookie: string;
};

async function registerUser(
  email: string,
  username: string,
  displayName: string,
): Promise<RegisteredUser> {
  const response = await registerPost(
    new Request("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email,
        username,
        displayName,
        password: "password123",
      }),
    }),
  );
  if (response.status !== 201) {
    throw new Error(`Failed to register user ${email}`);
  }
  const payload = (await response.json()) as { user: { id: string } };
  return {
    id: payload.user.id,
    cookie: extractSessionCookie(response.headers.get("set-cookie")),
  };
}

async function createRecipe(authorId: string, visibility: "private" | "friends" | "public") {
  const client = new Client({ connectionString: getDatabaseUrl() });
  await client.connect();
  try {
    const result = await client.query<{ id: string }>(
      `
        insert into recipes(author_id, visibility, source_locale)
        values($1, $2, 'en')
        returning id
      `,
      [authorId, visibility],
    );
    return result.rows[0].id;
  } finally {
    await client.end();
  }
}

async function setProfileVisibility(userId: string, visibility: "private" | "friends" | "public") {
  const client = new Client({ connectionString: getDatabaseUrl() });
  await client.connect();
  try {
    await client.query(
      `
        update users
        set profile_visibility = $2, updated_at = now()
        where id = $1
      `,
      [userId, visibility],
    );
  } finally {
    await client.end();
  }
}

async function setRecipeVisibility(recipeId: string, visibility: "private" | "friends" | "public") {
  const client = new Client({ connectionString: getDatabaseUrl() });
  await client.connect();
  try {
    await client.query(
      `
        update recipes
        set visibility = $2, updated_at = now()
        where id = $1
      `,
      [recipeId, visibility],
    );
  } finally {
    await client.end();
  }
}

async function createAcceptedFriendship(userA: string, userB: string): Promise<void> {
  const client = new Client({ connectionString: getDatabaseUrl() });
  await client.connect();
  try {
    await client.query(
      `
        insert into friendships(requester_id, addressee_id, status, responded_at)
        values($1, $2, 'accepted', now())
      `,
      [userA, userB],
    );
  } finally {
    await client.end();
  }
}

async function uploadProfileImage(cookie: string): Promise<string> {
  const { POST: profileUploadPost } = await import("@/app/api/media/profile/upload/route");
  const formData = new FormData();
  formData.append(
    "file",
    new File([Buffer.from(ONE_PIXEL_PNG_BASE64, "base64")], "avatar.png", {
      type: "image/png",
    }),
  );

  const response = await profileUploadPost(
    new NextRequest("http://localhost/api/media/profile/upload", {
      method: "POST",
      headers: { cookie },
      body: formData,
    }),
  );
  expect(response.status).toBe(201);
  const payload = (await response.json()) as { media: { imageId: string } };
  return payload.media.imageId;
}

async function uploadRecipeImage(cookie: string, recipeId: string): Promise<string> {
  const { POST: recipeUploadPost } = await import(
    "@/app/api/media/recipes/[recipeId]/upload/route"
  );
  const formData = new FormData();
  formData.append(
    "file",
    new File([Buffer.from(ONE_PIXEL_PNG_BASE64, "base64")], "dish.png", {
      type: "image/png",
    }),
  );

  const response = await recipeUploadPost(
    new NextRequest(`http://localhost/api/media/recipes/${recipeId}/upload`, {
      method: "POST",
      headers: { cookie },
      body: formData,
    }),
    { params: Promise.resolve({ recipeId }) },
  );
  expect(response.status).toBe(201);
  const payload = (await response.json()) as { media: { imageId: string } };
  return payload.media.imageId;
}

async function fetchMedia(
  imageId: string,
  variant: "lg" | "sm",
  cookie?: string,
): Promise<Response> {
  const { GET: mediaGet } = await import("@/app/api/media/[imageId]/[variant]/route");
  const headers = cookie ? { cookie } : undefined;
  return mediaGet(
    new NextRequest(`http://localhost/api/media/${imageId}/${variant}`, {
      headers,
    }),
    { params: Promise.resolve({ imageId, variant }) },
  );
}

describe.sequential("Media view integration", () => {
  it("enforces profile media policy matrix for owner/friend/other/anonymous", async () => {
    const uploadRoot = path.join("/tmp", `cookbook-media-view-${randomUUID()}`);
    process.env.MEDIA_UPLOAD_ROOT = uploadRoot;
    await prepareDatabase();
    await fs.mkdir(uploadRoot, { recursive: true });

    const owner = await registerUser("owner@example.com", "owner", "Owner");
    const friend = await registerUser("friend@example.com", "friend", "Friend");
    const other = await registerUser("other@example.com", "other", "Other");

    await createAcceptedFriendship(owner.id, friend.id);
    const imageId = await uploadProfileImage(owner.cookie);

    await setProfileVisibility(owner.id, "public");
    const publicResponse = await fetchMedia(imageId, "lg");
    expect(publicResponse.status).toBe(200);
    expect(publicResponse.headers.get("cache-control")).toContain("public");

    await setProfileVisibility(owner.id, "friends");
    expect((await fetchMedia(imageId, "lg", owner.cookie)).status).toBe(200);
    expect((await fetchMedia(imageId, "lg", friend.cookie)).status).toBe(200);
    expect((await fetchMedia(imageId, "lg", other.cookie)).status).toBe(403);
    expect((await fetchMedia(imageId, "lg")).status).toBe(403);

    await setProfileVisibility(owner.id, "private");
    expect((await fetchMedia(imageId, "lg", owner.cookie)).status).toBe(200);
    expect((await fetchMedia(imageId, "lg", friend.cookie)).status).toBe(403);
    expect((await fetchMedia(imageId, "lg", other.cookie)).status).toBe(403);
    expect((await fetchMedia(imageId, "lg")).status).toBe(403);

    const protectedResponse = await fetchMedia(imageId, "lg", owner.cookie);
    expect(protectedResponse.headers.get("cache-control")).toBe("private, no-store");

    await fs.rm(uploadRoot, { recursive: true, force: true });
  }, 30000);

  it("enforces recipe media policy matrix and supports upload -> protected read flow", async () => {
    const uploadRoot = path.join("/tmp", `cookbook-media-view-${randomUUID()}`);
    process.env.MEDIA_UPLOAD_ROOT = uploadRoot;
    await prepareDatabase();
    await fs.mkdir(uploadRoot, { recursive: true });

    const owner = await registerUser("author@example.com", "author", "Author");
    const friend = await registerUser("chef-friend@example.com", "chef-friend", "Chef Friend");
    const other = await registerUser("chef-other@example.com", "chef-other", "Chef Other");
    await createAcceptedFriendship(owner.id, friend.id);

    const recipeId = await createRecipe(owner.id, "public");
    const imageId = await uploadRecipeImage(owner.cookie, recipeId);

    const publicResponse = await fetchMedia(imageId, "sm");
    expect(publicResponse.status).toBe(200);
    expect(publicResponse.headers.get("cache-control")).toContain("public");
    const publicBytes = Buffer.from(await publicResponse.arrayBuffer());
    expect(publicBytes.byteLength).toBeGreaterThan(0);

    await setRecipeVisibility(recipeId, "friends");
    expect((await fetchMedia(imageId, "sm", owner.cookie)).status).toBe(200);
    expect((await fetchMedia(imageId, "sm", friend.cookie)).status).toBe(200);
    expect((await fetchMedia(imageId, "sm", other.cookie)).status).toBe(403);
    expect((await fetchMedia(imageId, "sm")).status).toBe(403);

    await setRecipeVisibility(recipeId, "private");
    expect((await fetchMedia(imageId, "sm", owner.cookie)).status).toBe(200);
    expect((await fetchMedia(imageId, "sm", friend.cookie)).status).toBe(403);
    expect((await fetchMedia(imageId, "sm", other.cookie)).status).toBe(403);
    expect((await fetchMedia(imageId, "sm")).status).toBe(403);

    const missing = await fetchMedia("00000000-0000-0000-0000-000000000000", "lg");
    expect(missing.status).toBe(404);

    await fs.rm(uploadRoot, { recursive: true, force: true });
  }, 30000);
});
