import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { dbPool } from "@/shared/server/db";
import { requireAuthenticatedUser } from "@/modules/auth/request-auth";
import {
  ProfileMediaError,
  deleteProfileImage,
} from "@/modules/profiles/profile-media-service";
import { getApiMessage } from "@/i18n/api-messages";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ imageId: string }> },
): Promise<NextResponse> {
  const { imageId } = await context.params;
  if (!imageId) {
    return NextResponse.json(
      { error: getApiMessage(request, "invalidProfileMediaPayload") },
      { status: 400 },
    );
  }

  const client = await dbPool.connect();
  try {
    const user = await requireAuthenticatedUser(client, request);
    await deleteProfileImage(client, user.id, imageId);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error: unknown) {
    if (error instanceof ProfileMediaError) {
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
