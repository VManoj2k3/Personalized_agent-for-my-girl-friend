import { NextResponse } from "next/server";
import { db, today } from "@/lib/db";
import { igConfigured, profile, liveStories, recentMedia, publishStory } from "@/lib/instagram";
import { uploadPath } from "@/lib/files";

export async function GET() {
  if (!igConfigured()) return NextResponse.json({ connected: false });
  try {
    const [p, stories, media] = await Promise.all([profile(), liveStories(), recentMedia(9)]);
    return NextResponse.json({ connected: true, profile: p, storiesLive: stories.length, media });
  } catch (e) {
    return NextResponse.json({ connected: false, error: (e as Error).message });
  }
}

// Publishes a story. The UI only calls this after she taps "Yes, post it".
export async function POST(req: Request) {
  const { file, confirm } = await req.json();
  if (confirm !== true) return NextResponse.json({ error: "needs her confirmation" }, { status: 400 });
  if (!igConfigured() || !process.env.PUBLIC_BASE_URL) return NextResponse.json({ error: "Instagram not connected" }, { status: 400 });
  if (!uploadPath(file)) return NextResponse.json({ error: "file not found" }, { status: 404 });
  try {
    const r = await publishStory(`${process.env.PUBLIC_BASE_URL}/api/files/${file}`);
    db.prepare("INSERT OR REPLACE INTO story_log (date,source) VALUES (?, 'app')").run(today());
    return NextResponse.json({ ok: true, id: r.id });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
