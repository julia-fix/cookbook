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

async function createRecipe(authorId: string): Promise<string> {
  const client = new Client({ connectionString: getDatabaseUrl() });
  await client.connect();
  try {
    const result = await client.query<{ id: string }>(
      `
        insert into recipes(author_id, visibility, source_locale)
        values($1, 'public', 'en')
        returning id
      `,
      [authorId],
    );
    return result.rows[0].id;
  } finally {
    await client.end();
  }
}

describe.sequential("Media upload integration", () => {
  it("uploads profile and recipe images and persists variant metadata", async () => {
    const uploadRoot = path.join("/tmp", `cookbook-media-${randomUUID()}`);
    process.env.MEDIA_UPLOAD_ROOT = uploadRoot;
    await prepareDatabase();
    await fs.mkdir(uploadRoot, { recursive: true });
    const { POST: profileUploadPost } = await import(
      "@/app/api/media/profile/upload/route"
    );
    const { POST: recipeUploadPost } = await import(
      "@/app/api/media/recipes/[recipeId]/upload/route"
    );

    const registerResponse = await registerPost(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "media-owner@example.com",
          username: "media-owner",
          displayName: "Media Owner",
          password: "password123",
        }),
      }),
    );
    expect(registerResponse.status).toBe(201);
    const body = (await registerResponse.json()) as { user: { id: string } };
    const sessionCookie = extractSessionCookie(registerResponse.headers.get("set-cookie"));
    const recipeId = await createRecipe(body.user.id);

    const profileFormData = new FormData();
    profileFormData.append(
      "file",
      new File([Buffer.from(ONE_PIXEL_PNG_BASE64, "base64")], "avatar.png", {
        type: "image/png",
      }),
    );
    const profileUploadResponse = await profileUploadPost(
      new NextRequest("http://localhost/api/media/profile/upload", {
        method: "POST",
        headers: { cookie: sessionCookie },
        body: profileFormData,
      }),
    );
    expect(profileUploadResponse.status).toBe(201);

    const recipeFormData = new FormData();
    recipeFormData.append(
      "file",
      new File([Buffer.from(ONE_PIXEL_PNG_BASE64, "base64")], "dish.png", {
        type: "image/png",
      }),
    );
    const recipeUploadResponse = await recipeUploadPost(
      new NextRequest(`http://localhost/api/media/recipes/${recipeId}/upload`, {
        method: "POST",
        headers: { cookie: sessionCookie },
        body: recipeFormData,
      }),
      { params: Promise.resolve({ recipeId }) },
    );
    expect(recipeUploadResponse.status).toBe(201);

    const client = new Client({ connectionString: getDatabaseUrl() });
    await client.connect();
    try {
      const profileRows = await client.query<{
        storage_key: string;
        variant: "lg" | "sm";
        entity_type: "user_profile";
        entity_id: string;
      }>(
        `
          select storage_key, variant, entity_type, entity_id
          from media_assets
          where entity_type = 'user_profile'
          order by variant asc
        `,
      );
      expect(profileRows.rowCount).toBe(2);
      expect(profileRows.rows.map((row) => row.variant)).toEqual(["lg", "sm"]);
      expect(profileRows.rows.every((row) => row.entity_id === body.user.id)).toBe(true);

      const recipeRows = await client.query<{
        storage_key: string;
        variant: "lg" | "sm";
        entity_type: "recipe";
        entity_id: string;
      }>(
        `
          select storage_key, variant, entity_type, entity_id
          from media_assets
          where entity_type = 'recipe'
          order by variant asc
        `,
      );
      expect(recipeRows.rowCount).toBe(2);
      expect(recipeRows.rows.map((row) => row.variant)).toEqual(["lg", "sm"]);
      expect(recipeRows.rows.every((row) => row.entity_id === recipeId)).toBe(true);

      for (const key of [
        ...profileRows.rows.map((row) => row.storage_key),
        ...recipeRows.rows.map((row) => row.storage_key),
      ]) {
        const file = await fs.readFile(path.join(uploadRoot, key));
        expect(file.byteLength).toBeGreaterThan(0);
      }

      const leftovers = await fs.readdir(path.join(uploadRoot, "users", body.user.id, "profile"));
      expect(leftovers.some((name) => name.endsWith(".png"))).toBe(false);
    } finally {
      await client.end();
      await fs.rm(uploadRoot, { recursive: true, force: true });
    }
  }, 30000);

  it("rejects unsupported and corrupted payloads", async () => {
    const uploadRoot = path.join("/tmp", `cookbook-media-${randomUUID()}`);
    process.env.MEDIA_UPLOAD_ROOT = uploadRoot;
    await prepareDatabase();
    await fs.mkdir(uploadRoot, { recursive: true });
    const { POST: profileUploadPost } = await import(
      "@/app/api/media/profile/upload/route"
    );

    const registerResponse = await registerPost(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "media-negative@example.com",
          username: "media-negative",
          displayName: "Media Negative",
          password: "password123",
        }),
      }),
    );
    const sessionCookie = extractSessionCookie(registerResponse.headers.get("set-cookie"));

    const unsupportedFormData = new FormData();
    unsupportedFormData.append(
      "file",
      new File([Buffer.from("hello")], "note.txt", { type: "text/plain" }),
    );
    const unsupported = await profileUploadPost(
      new NextRequest("http://localhost/api/media/profile/upload", {
        method: "POST",
        headers: { cookie: sessionCookie },
        body: unsupportedFormData,
      }),
    );
    expect(unsupported.status).toBe(415);

    const corruptedPng = Buffer.from([
      0x89,
      0x50,
      0x4e,
      0x47,
      0x0d,
      0x0a,
      0x1a,
      0x0a,
      0x00,
      0x00,
      0x00,
      0x00,
      0x00,
      0x00,
      0x00,
      0x00,
    ]);
    const corruptedFormData = new FormData();
    corruptedFormData.append(
      "file",
      new File([corruptedPng], "broken.png", { type: "image/png" }),
    );
    const corrupted = await profileUploadPost(
      new NextRequest("http://localhost/api/media/profile/upload", {
        method: "POST",
        headers: { cookie: sessionCookie },
        body: corruptedFormData,
      }),
    );
    expect(corrupted.status).toBe(400);

    await fs.rm(uploadRoot, { recursive: true, force: true });
  }, 30000);
});
