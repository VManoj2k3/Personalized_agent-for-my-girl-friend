import { NextResponse } from "next/server";
import { db, today } from "@/lib/db";
import { notifyAll } from "@/lib/push";
import { igConfigured, liveStories } from "@/lib/instagram";

// Call this once in the evening (e.g. 19:00 Berlin) from any cron service:
//   GET /api/cron/reminder?key=CRON_SECRET
export async function GET(req: Request) {
  if (new URL(req.url).searchParams.get("key") !== process.env.CRON_SECRET || !process.env.CRON_SECRET)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let posted = !!db.prepare("SELECT 1 FROM story_log WHERE date=?").get(today());
  if (!posted && igConfigured()) {
    try {
      posted = (await liveStories()).some((s) => !s.timestamp || s.timestamp.slice(0, 10) === today());
      if (posted) db.prepare("INSERT OR REPLACE INTO story_log (date,source) VALUES (?, 'instagram')").run(today());
    } catch (e) {
      console.error("IG check failed", e);
    }
  }
  if (posted) return NextResponse.json({ posted: true, sent: 0 });

  const lines = [
    "No story today yet, bangaram 👀 Drop a raw pic, I'll make it pretty ✨",
    "Your followers miss you 🥺 One quick story? Luna approves 🐱",
    "Story o'clock! Dump a photo and I'll do the editing 💅",
  ];
  const sent = await notifyAll("Story reminder 💌", lines[new Date().getDate() % lines.length], "/story");
  return NextResponse.json({ posted: false, sent });
}
