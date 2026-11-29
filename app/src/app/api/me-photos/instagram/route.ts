import crypto from "crypto";
import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { db, UPLOAD_DIR } from "@/lib/db";
import { igConfigured, recentMedia } from "@/lib/instagram";

// Use one of her own Instagram photos as the try-on photo (needs the Instagram connection).
export async function GET() {
  if (!igConfigured()) return NextResponse.json({ connected: false, photos: [] });
  try {
    const media = await recentMedia(30);
    return NextResponse.json({ connected: true, photos: media.filter((m) => m.media_type !== "VIDEO" && m.media_url).map((m) => ({ id: m.id, url: m.media_url })) });
  } catch (e) {
    return NextResponse.json({ connected: true, photos: [], error: (e as Error).message });
  }
}

export async function POST(req: Request) {
  if (!igConfigured()) return NextResponse.json({ error: "Instagram not connected" }, { status: 400 });
  const { id } = await req.json();
  // Only accept a photo that is actually in her own recent media (never fetch arbitrary URLs).
  const m = (await recentMedia(30)).find((x) => x.id === String(id) && x.media_url);
  if (!m) return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  const r = await fetch(m.media_url!);
  if (!r.ok) return NextResponse.json({ error: "Download failed" }, { status: 502 });
  const name = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.jpg`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), Buffer.from(await r.arrayBuffer()));
  db.prepare("INSERT INTO my_photos (file) VALUES (?)").run(name);
  return NextResponse.json({ ok: true, file: name });
}
