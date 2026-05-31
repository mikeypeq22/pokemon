import { NextResponse, type NextRequest } from "next/server";
import { authCookieName, isAuthConfigured, verifySessionToken } from "@/lib/auth/session";

const publicFilePattern = /\.(?:ico|png|jpg|jpeg|gif|svg|webp|txt|xml|json|webmanifest)$/i;

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const configured = isAuthConfigured();
  const sessionCookie = request.cookies.get(authCookieName)?.value;
  const isSignedIn = configured && (await verifySessionToken(sessionCookie));

  if (isSignedIn) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      {
        message: configured
          ? "Authentication required."
          : "Authentication is not configured. Set APP_AUTH_PASSWORD before using the app."
      },
      { status: 401 }
    );
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("returnTo", `${pathname}${search}`);

  if (!configured) {
    loginUrl.searchParams.set("setup", "missing-password");
  }

  return NextResponse.redirect(loginUrl);
}

export default proxy;

function isPublicPath(pathname: string) {
  return (
    pathname === "/login" ||
    pathname === "/api/auth/login" ||
    pathname === "/api/auth/logout" ||
    pathname.startsWith("/_next/") ||
    publicFilePattern.test(pathname)
  );
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"]
};
