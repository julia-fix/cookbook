import { NextResponse } from "next/server";
import { dbPool } from "@/shared/server/db";
import { AuthError, createSession, register } from "@/modules/auth/auth-service";
import { setSessionCookie } from "@/modules/auth/session-cookie";
import { getApiMessage, getLocalizedAuthError } from "@/i18n/api-messages";

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as
    | {
        email?: string;
        username?: string;
        displayName?: string;
        password?: string;
      }
    | undefined;

  if (!body?.email || !body.username || !body.displayName || !body.password) {
    return NextResponse.json(
      { error: getApiMessage(request, "missingRequiredFields") },
      { status: 400 },
    );
  }

  const client = await dbPool.connect();
  try {
    await client.query("begin");
    const user = await register(client, {
      email: body.email,
      username: body.username,
      displayName: body.displayName,
      password: body.password,
    });
    const sessionToken = await createSession(client, user.id);
    await client.query("commit");

    const response = NextResponse.json({ user }, { status: 201 });
    setSessionCookie(response, sessionToken);
    return response;
  } catch (error: unknown) {
    await client.query("rollback");
    if (error && typeof error === "object" && "code" in error) {
      const code = (error as { code?: string }).code;
      if (code === "23505") {
        return NextResponse.json(
          { error: getApiMessage(request, "emailOrUsernameTaken") },
          { status: 409 },
        );
      }
    }

    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: getLocalizedAuthError(request, error.message) },
        { status: 400 },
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
