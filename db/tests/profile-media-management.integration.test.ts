// @vitest-environment node
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { POST as profileUploadPost } from "@/app/api/media/profile/upload/route";
import { GET as listProfileMediaGet } from "@/app/api/profile/media/route";
import { PATCH as setMainProfileMediaPatch } from "@/app/api/profile/media/main/route";
import { DELETE as deleteProfileMediaDelete } from "@/app/api/profile/media/[imageId]/route";
import { NextRequest } from "next/server";
import { prepareDatabase } from "./helpers";

const ONE_PIXEL_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5nXioAAAAASUVORK5CYII=";

function extractSessionCookie(setCookie: string | null): string {
  if (!setCookie) {
    throw new Error("Missing set-cookie header");
  }
  return setCookie.split(";")[0];
}

describe.sequential("Profile media management integration", () => {
  it("supports list -> set main -> delete flow", async () => {
    const uploadRoot = path.join("/tmp", `cookbook-profile-media-${randomUUID()}`);
    process.env.MEDIA_UPLOAD_ROOT = uploadRoot;
    await prepareDatabase();
    await fs.mkdir(uploadRoot, { recursive: true });

    const registerResponse = await registerPost(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "profile-media@example.com",
          username: "profile-media",
          displayName: "Profile Media",
          password: "password123",
        }),
      }),
    );
    expect(registerResponse.status).toBe(201);
    const sessionCookie = extractSessionCookie(registerResponse.headers.get("set-cookie"));

    const uploadForm = new FormData();
    uploadForm.append(
      "file",
      new File([Buffer.from(ONE_PIXEL_PNG_BASE64, "base64")], "avatar.png", {
        type: "image/png",
      }),
    );
    const uploadResponse = await profileUploadPost(
      new NextRequest("http://localhost/api/media/profile/upload", {
        method: "POST",
        headers: { cookie: sessionCookie },
        body: uploadForm,
      }),
    );
    expect(uploadResponse.status).toBe(201);
    const uploadPayload = (await uploadResponse.json()) as {
      media: { imageId: string };
    };
    const imageId = uploadPayload.media.imageId;

    const listResponse = await listProfileMediaGet(
      new NextRequest("http://localhost/api/profile/media", {
        headers: { cookie: sessionCookie },
      }),
    );
    expect(listResponse.status).toBe(200);
    const listPayload = (await listResponse.json()) as {
      media: { images: Array<{ imageId: string }>; mainImageId: string | null };
    };
    expect(listPayload.media.images.some((item) => item.imageId === imageId)).toBe(true);
    expect(listPayload.media.mainImageId).toBeNull();

    const setMainResponse = await setMainProfileMediaPatch(
      new NextRequest("http://localhost/api/profile/media/main", {
        method: "PATCH",
        headers: { cookie: sessionCookie, "content-type": "application/json" },
        body: JSON.stringify({ imageId }),
      }),
    );
    expect(setMainResponse.status).toBe(200);

    const listAfterSetMain = await listProfileMediaGet(
      new NextRequest("http://localhost/api/profile/media", {
        headers: { cookie: sessionCookie },
      }),
    );
    const listAfterSetMainPayload = (await listAfterSetMain.json()) as {
      media: { mainImageId: string | null };
    };
    expect(listAfterSetMainPayload.media.mainImageId).toBe(imageId);

    const deleteResponse = await deleteProfileMediaDelete(
      new NextRequest(`http://localhost/api/profile/media/${imageId}`, {
        method: "DELETE",
        headers: { cookie: sessionCookie },
      }),
      { params: Promise.resolve({ imageId }) },
    );
    expect(deleteResponse.status).toBe(200);

    const listAfterDelete = await listProfileMediaGet(
      new NextRequest("http://localhost/api/profile/media", {
        headers: { cookie: sessionCookie },
      }),
    );
    const listAfterDeletePayload = (await listAfterDelete.json()) as {
      media: { images: Array<{ imageId: string }>; mainImageId: string | null };
    };
    expect(listAfterDeletePayload.media.images.some((item) => item.imageId === imageId)).toBe(
      false,
    );
    expect(listAfterDeletePayload.media.mainImageId).toBeNull();

    await fs.rm(uploadRoot, { recursive: true, force: true });
  }, 30000);
});
