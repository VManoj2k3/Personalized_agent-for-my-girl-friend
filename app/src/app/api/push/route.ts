import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isExpoToken, notifyAll } from "@/lib/push";

// Subscribe a device: either a web PushSubscription, or { expo: "ExponentPushToken[...]" } from the Android app.
export async function POST(req: Request) {
  const sub = await req.json();
  if (isExpoToken(sub?.expo)) {
    db.prepare("INSERT OR REPLACE INTO push_subs (endpoint,json) VALUES (?,?)").run(`expo:${sub.expo}`, JSON.stringify({ expo: sub.expo }));
    return NextResponse.json({ ok: true, kind: "android" });
  }
  if (!sub?.endpoint || typeof sub.endpoint !== "string" || !/^https:\/\//.test(sub.endpoint)) return NextResponse.json({ error: "bad subscription" }, { status: 400 });
  db.prepare("INSERT OR REPLACE INTO push_subs (endpoint,json) VALUES (?,?)").run(sub.endpoint, JSON.stringify(sub));
  return NextResponse.json({ ok: true, kind: "web" });
}

// Public key served at runtime (NEXT_PUBLIC_* would be frozen at build time inside Docker).
export async function GET() {
  return NextResponse.json({ key: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null });
}

// "Send me a test notification" from Settings.
export async function PUT() {
  const sent = await notifyAll("Test from Varsha's app 💌", "If you can read this, reminders work ✨", "/settings");
  return NextResponse.json({ sent });
}
