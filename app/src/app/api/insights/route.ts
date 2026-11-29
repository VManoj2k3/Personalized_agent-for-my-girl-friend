import { NextResponse } from "next/server";
import { igConfigured, recentMedia } from "@/lib/instagram";

// "Best time to post": average engagement of her own posts by weekday and hour (Europe/Berlin).
export async function GET() {
  if (!igConfigured()) return NextResponse.json({ connected: false });
  try {
    const media = await recentMedia(50);
    const byDay: Record<string, { n: number; eng: number }> = {};
    const byHour: Record<string, { n: number; eng: number }> = {};
    for (const m of media) {
      const d = new Date(m.timestamp);
      const day = d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "Europe/Berlin" });
      const hour = d.toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Europe/Berlin" });
      const eng = (m.like_count ?? 0) + 2 * (m.comments_count ?? 0);
      for (const [map, k] of [[byDay, day], [byHour, hour]] as const) {
        map[k] ??= { n: 0, eng: 0 };
        map[k].n++;
        map[k].eng += eng;
      }
    }
    const rank = (m: typeof byDay) => Object.entries(m).map(([k, v]) => ({ key: k, posts: v.n, avg: Math.round(v.eng / v.n) })).sort((a, b) => b.avg - a.avg);
    return NextResponse.json({ connected: true, sample: media.length, days: rank(byDay), hours: rank(byHour) });
  } catch (e) {
    return NextResponse.json({ connected: true, error: (e as Error).message });
  }
}
