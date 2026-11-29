import { NextRequest, NextResponse } from "next/server";
import { authToken } from "./lib/auth";

// Public: login, iPhone Shortcut steps webhook (own token), cron (own key), story files (Instagram must fetch them), PWA assets.
const PUBLIC = [/^\/login/, /^\/api\/login/, /^\/api\/steps/, /^\/api\/cron\//, /^\/api\/files\//, /^\/manifest\.json$/, /^\/sw\.js$/, /^\/icon/, /^\/_next\//, /^\/favicon/];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((r) => r.test(pathname))) return NextResponse.next();
  if (req.cookies.get("auth")?.value === (await authToken())) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = { matcher: "/((?!_next/static|_next/image).*)" };
