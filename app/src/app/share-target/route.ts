import { NextResponse } from "next/server";

// Normally the service worker handles shared photos. If it isn't active yet, just open the dump page.
export async function POST(req: Request) {
  return NextResponse.redirect(new URL("/dump", req.url), 303);
}
