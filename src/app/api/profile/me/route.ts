import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { dbPool } from "@/shared/server/db";
import { requireAuthenticatedUser } from "@/modules/auth/request-auth";
import { getProfileByUserId, updateProfile } from "@/modules/profiles/profile-service";
import { getApiMessage } from "@/i18n/api-messages";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const client = await dbPool.connect();
  try {
    const user = await requireAuthenticatedUser(client, request);
    const profile = await getProfileByUserId(client, user.id);
    if (!profile) {
      return NextResponse.json(
        { error: getApiMessage(request, "profileNotFound") },
        { status: 404 },
      );
    }
    return NextResponse.json({ user: profile }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: getApiMessage(request, "unauthenticated") },
      { status: 401 },
    );
  } finally {
    client.release();
  }
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  const body = (await request.json()) as
    | {
        displayName?: string;
        profileVisibility?: "private" | "friends" | "public";
      }
    | undefined;

  if (
    !body?.displayName ||
    !body.profileVisibility ||
    !["private", "friends", "public"].includes(body.profileVisibility)
  ) {
    return NextResponse.json(
      { error: getApiMessage(request, "invalidProfilePayload") },
      { status: 400 },
    );
  }

  const client = await dbPool.connect();
  try {
    const user = await requireAuthenticatedUser(client, request);
    const updated = await updateProfile(client, user.id, {
      displayName: body.displayName,
      profileVisibility: body.profileVisibility,
    });
    return NextResponse.json({ user: updated }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: getApiMessage(request, "unauthenticated") },
      { status: 401 },
    );
  } finally {
    client.release();
  }
}
