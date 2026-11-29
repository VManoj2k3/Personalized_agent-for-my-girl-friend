import { NextResponse } from "next/server";
import { db, getKV, setKV, today } from "@/lib/db";
import { reportSummary } from "@/lib/aiTasks";

export const maxDuration = 60;

// Monthly glow-up report: numbers from her own data + a short AI summary (cached per month).
export async function GET(req: Request) {
  const u = new URL(req.url);
  const month = /^\d{4}-\d{2}$/.test(u.searchParams.get("month") || "") ? u.searchParams.get("month")! : today().slice(0, 7);
  const like = `${month}%`;
  const n = (sql: string, ...a: unknown[]) => (db.prepare(sql).get(...a) as { n: number | null }).n ?? 0;

  const gymDays = (db.prepare("SELECT DISTINCT date FROM gym_log WHERE date LIKE ? ORDER BY date").all(like) as { date: string }[]).map((r) => r.date);
  // Best streak of weeks with 3+ workouts, and the longest run of consecutive gym days.
  let bestRun = 0, run = 0, prev = "";
  for (const d of gymDays) {
    const p = new Date(d); p.setDate(p.getDate() - 1);
    run = prev === p.toISOString().slice(0, 10) ? run + 1 : 1;
    bestRun = Math.max(bestRun, run);
    prev = d;
  }
  const spentByCat = db.prepare("SELECT category, ROUND(SUM(amount),2) total FROM expenses WHERE currency='EUR' AND date LIKE ? GROUP BY category ORDER BY total DESC").all(like) as { category: string; total: number }[];
  const budgets = db.prepare("SELECT category, monthly FROM budgets").all() as { category: string; monthly: number }[];
  const budgetResults = budgets.map((b) => ({ category: b.category, monthly: b.monthly, spent: spentByCat.find((s) => s.category === b.category)?.total ?? 0 }));
  const ig = db.prepare("SELECT date, followers, media_count FROM ig_stats WHERE date LIKE ? ORDER BY date").all(like) as { date: string; followers: number; media_count: number }[];

  const stats = {
    month,
    stories_posted_days: n("SELECT COUNT(*) n FROM story_log WHERE date LIKE ?", like),
    gym_sessions: n("SELECT COUNT(*) n FROM gym_log WHERE date LIKE ?", like),
    gym_minutes: n("SELECT SUM(minutes) n FROM gym_log WHERE date LIKE ?", like),
    longest_gym_day_streak: bestRun,
    skincare_sessions: n("SELECT COUNT(*) n FROM skincare WHERE date LIKE ?", like),
    spent_eur: Math.round(spentByCat.reduce((a, s) => a + s.total, 0) * 100) / 100,
    top_spending: spentByCat.slice(0, 3),
    budgets: budgetResults,
    outfits_logged: n("SELECT COUNT(*) n FROM outfit_calendar WHERE worn=1 AND date LIKE ?", like),
    new_clothes: n("SELECT COUNT(*) n FROM wardrobe WHERE created_at LIKE ?", like),
    memories_added: n("SELECT COUNT(*) n FROM memories WHERE date LIKE ?", like),
    followers_start: ig[0]?.followers ?? null,
    followers_end: ig.at(-1)?.followers ?? null,
  };

  const key = `report_summary:${month}`;
  let summary = getKV<string>(key, "");
  const isPast = month < today().slice(0, 7);
  if (!summary || !isPast || u.searchParams.get("refresh")) {
    try {
      summary = await reportSummary(stats);
      if (isPast) setKV(key, summary); // the current month keeps changing; past months are final
    } catch {
      summary = summary || "";
    }
  }
  return NextResponse.json({ stats, summary });
}
