import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  const sub = await req.json();
  if (!sub?.endpoint) return NextResponse.json({ error: "bad subscription" }, { status: 400 });
  db.prepare("INSERT OR REPLACE INTO push_subs (endpoint,json) VALUES (?,?)").run(sub.endpoint, JSON.stringify(sub));
  return NextResponse.json({ ok: true });
}
