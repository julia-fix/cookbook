import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { dbPool } from "@/shared/server/db";
import { requireAuthenticatedUser } from "@/modules/auth/request-auth";
import { listProfileMedia } from "@/modules/profiles/profile-media-service";
import { getApiMessage } from "@/i18n/api-messages";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const client = await dbPool.connect();
  try {
    const user = await requireAuthenticatedUser(client, request);
    const media = await listProfileMedia(client, user.id);
    return NextResponse.json({ media }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: getApiMessage(request, "unauthenticated") },
      { status: 401 },
    );
  } finally {
    client.release();
  }
}
