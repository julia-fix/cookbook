import { NextResponse } from "next/server";
import { dbPool } from "@/shared/server/db";
import { getSessionTokenFromRequest } from "@/modules/auth/request-auth";
import { revokeSession } from "@/modules/auth/auth-service";
import { clearSessionCookie } from "@/modules/auth/session-cookie";
import type { NextRequest } from "next/server";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const token = getSessionTokenFromRequest(request);
  if (!token) {
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  const client = await dbPool.connect();
  try {
    await revokeSession(client, token);
    const response = NextResponse.json({ ok: true }, { status: 200 });
    clearSessionCookie(response);
    return response;
  } finally {
    client.release();
  }
}
