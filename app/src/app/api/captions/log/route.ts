import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { igConfigured, recentMedia } from "@/lib/instagram";

// Caption A/B testing: she marks which caption style she used; once Instagram is connected we
// match those captions to her posts and compare average likes per style.
export async function POST(req: Request) {
  const { style, text } = await req.json();
  if (!style || !text) return NextResponse.json({ error: "style and text required" }, { status: 400 });
  db.prepare("INSERT INTO caption_log (style,text) VALUES (?,?)").run(String(style), String(text));
  return NextResponse.json({ ok: true });
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40);

export async function GET() {
  const logged = db.prepare("SELECT style, text FROM caption_log ORDER BY id DESC LIMIT 200").all() as { style: string; text: string }[];
  const counts: Record<string, { used: number; matched: number; likes: number; comments: number }> = {};
  for (const l of logged) (counts[l.style] ??= { used: 0, matched: 0, likes: 0, comments: 0 }).used++;
  let connected = false;
  if (igConfigured()) {
    try {
      const media = await recentMedia(50);
      connected = true;
      for (const l of logged) {
        const m = media.find((x) => x.caption && norm(x.caption).startsWith(norm(l.text).slice(0, 25)));
        if (m) {
          const c = counts[l.style];
          c.matched++;
          c.likes += m.like_count ?? 0;
          c.comments += m.comments_count ?? 0;
        }
      }
    } catch {
      /* show counts without likes */
    }
  }
  const styles = Object.entries(counts)
    .map(([style, c]) => ({ style, used: c.used, matched: c.matched, avg_likes: c.matched ? Math.round(c.likes / c.matched) : null, avg_comments: c.matched ? Math.round(c.comments / c.matched) : null }))
    .sort((a, b) => (b.avg_likes ?? -1) - (a.avg_likes ?? -1));
  return NextResponse.json({ connected, styles });
}
