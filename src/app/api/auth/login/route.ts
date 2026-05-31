import { NextResponse, type NextRequest } from "next/server";
import {
  authCookieName,
  createSessionToken,
  getReturnToPath,
  isAuthConfigured,
  verifyPassword
} from "@/lib/auth/session";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const returnTo = getReturnToPath(body.returnTo);

    if (!isAuthConfigured()) {
      return NextResponse.json(
        { message: "Authentication is not configured. Add APP_AUTH_PASSWORD to .env.local." },
        { status: 500 }
      );
    }

    const isValidPassword = await verifyPassword(body.password);

    if (!isValidPassword) {
      return NextResponse.json({ message: "That password did not match." }, { status: 401 });
    }

    const session = await createSessionToken();
    const response = NextResponse.json({ ok: true, returnTo });

    response.cookies.set(authCookieName, session.token, {
      expires: new Date(session.expiresAt),
      httpOnly: true,
      path: "/",
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production"
    });

    return response;
  } catch {
    return NextResponse.json({ message: "Sign in failed. Try again." }, { status: 400 });
  }
}
