import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { dbPool } from "@/shared/server/db";
import { getOptionalAuthenticatedUser } from "@/modules/auth/request-auth";
import { MediaViewError, readMediaForViewer } from "@/modules/media/media-view-service";
import { getApiMessage } from "@/i18n/api-messages";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ imageId: string; variant: string }> },
): Promise<NextResponse> {
  const params = await context.params;
  const client = await dbPool.connect();
  try {
    const viewer = await getOptionalAuthenticatedUser(client, request);
    const media = await readMediaForViewer(client, {
      imageId: params.imageId,
      variant: params.variant as "lg" | "sm",
      viewerId: viewer?.id ?? null,
    });

    return new NextResponse(new Uint8Array(media.bytes), {
      status: 200,
      headers: {
        "content-type": media.mimeType,
        "content-length": String(media.bytes.byteLength),
        "cache-control": media.isProtected
          ? "private, no-store"
          : "public, max-age=3600, immutable",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (error: unknown) {
    if (error instanceof MediaViewError) {
      return NextResponse.json(
        { error: getApiMessage(request, error.messageKey) },
        { status: error.status },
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
