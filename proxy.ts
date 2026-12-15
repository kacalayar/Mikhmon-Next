import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

const protectedRoutes = [
  "/",
  "/easy-setup",
  "/sessions",
  "/settings",
  "/hotspot",
  "/ppp",
  "/dhcp",
  "/reports",
  "/report",
  "/voucher",
  "/vouchers",
  "/router",
  "/traffic",
  "/log",
  "/system",
  "/quick-print",
  "/about",
];

<<<<<<< HEAD
const protectedApiRoutes = [
  "/api/routers",
  "/api/hotspot",
  "/api/ppp",
  "/api/dashboard",
  "/api/traffic",
  "/api/interfaces",
  "/api/logs",
  "/api/system",
  "/api/quick-print",
  "/api/setup",
  "/api/test-connection",
];

=======
>>>>>>> a551c8b059027a09c62c6e8d6db87faa22df057a
const publicRoutes = ["/login"];
const publicApiRoutes = ["/api/auth"];

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  const isApiRoute = path.startsWith("/api/");
  const isProtectedRoute = protectedRoutes.some(
    (route) => path === route || path.startsWith(route + "/"),
  );
  const isPublicRoute = publicRoutes.includes(path);
  const isPublicApiRoute = publicApiRoutes.some(
    (route) => path === route || path.startsWith(route + "/"),
  );

  // Cryptographically verify the NextAuth JWT token
  const token = await getToken({
    req: request,
    secret: process.env.AUTH_SECRET,
  });
  const isLoggedIn = !!token;

  if (isApiRoute) {
    if (!isPublicApiRoute && !isLoggedIn) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }
    return NextResponse.next();
  }

  if (isProtectedRoute && !isLoggedIn) {
    return NextResponse.redirect(new URL("/login", request.nextUrl));
  }

  if (isPublicRoute && isLoggedIn) {
    return NextResponse.redirect(new URL("/sessions", request.nextUrl));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.png$|.*\\.ico$|.*\\.svg$).*)",
  ],
};
