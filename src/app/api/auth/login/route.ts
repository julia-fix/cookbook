import { NextResponse } from "next/server";
import { dbPool } from "@/shared/server/db";
import { AuthError, createSession, login } from "@/modules/auth/auth-service";
import { setSessionCookie } from "@/modules/auth/session-cookie";
import { getApiMessage, getLocalizedAuthError } from "@/i18n/api-messages";

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as
    | {
        email?: string;
        password?: string;
      }
    | undefined;

  if (!body?.email || !body.password) {
    return NextResponse.json(
      { error: getApiMessage(request, "missingRequiredFields") },
      { status: 400 },
    );
  }

  const client = await dbPool.connect();
  try {
    await client.query("begin");
    const user = await login(client, {
      email: body.email,
      password: body.password,
    });
    const sessionToken = await createSession(client, user.id);
    await client.query("commit");

    const response = NextResponse.json({ user }, { status: 200 });
    setSessionCookie(response, sessionToken);
    return response;
  } catch (error: unknown) {
    await client.query("rollback");
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: getLocalizedAuthError(request, error.message) },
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
