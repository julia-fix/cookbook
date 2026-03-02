import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { dbPool } from "@/shared/server/db";
import { requireAuthenticatedUser } from "@/modules/auth/request-auth";
import {
  MediaUploadError,
  ensureRecipeOwnedByUser,
  processAndStoreUploadedMedia,
} from "@/modules/media/media-upload-service";
import { getApiMessage } from "@/i18n/api-messages";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ recipeId: string }> },
): Promise<NextResponse> {
  const { recipeId } = await context.params;
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: getApiMessage(request, "missingRequiredFields") },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!recipeId || !(file instanceof File)) {
    return NextResponse.json(
      { error: getApiMessage(request, "missingRequiredFields") },
      { status: 400 },
    );
  }

  const client = await dbPool.connect();
  try {
    const user = await requireAuthenticatedUser(client, request);
    await ensureRecipeOwnedByUser(client, recipeId, user.id);
    const uploaded = await processAndStoreUploadedMedia(client, {
      file,
      ownerId: user.id,
      entityType: "recipe",
      entityId: recipeId,
    });

    return NextResponse.json({ media: uploaded }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof MediaUploadError) {
      return NextResponse.json(
        { error: getApiMessage(request, error.messageKey) },
        { status: error.status },
      );
    }

    if (error instanceof Error && error.message === "UNAUTHENTICATED") {
      return NextResponse.json(
        { error: getApiMessage(request, "unauthenticated") },
        { status: 401 },
      );
    }

    return NextResponse.json(
      { error: getApiMessage(request, "internalServerError") },
      { status: 500 },
    );
  } finally {
    client.release();
  }
}
