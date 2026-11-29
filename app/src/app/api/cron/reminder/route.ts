import { NextResponse } from "next/server";
import { db, today, getKV } from "@/lib/db";
import { notifyAll } from "@/lib/push";
import { igConfigured, liveStories, refreshIgToken, profile } from "@/lib/instagram";
import { nextOccurrence } from "@/lib/dates";
import { budgetStatus, SKIN_INTERVAL_DAYS } from "@/lib/budget";
import { flirtyLine, warmTrends } from "@/lib/aiTasks";

// Two daily jobs, call from any free cron service:
//   08:30 Berlin  GET /api/cron/reminder?key=CRON_SECRET&job=morning   (deadlines, skincare, budget, date countdown)
//   19:00 Berlin  GET /api/cron/reminder?key=CRON_SECRET&job=evening   (story not posted yet)
export async function GET(req: Request) {
  const u = new URL(req.url);
  if (!process.env.CRON_SECRET || u.searchParams.get("key") !== process.env.CRON_SECRET) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(u.searchParams.get("job") === "morning" ? await morning() : await evening());
}

async function evening() {
  const t = today();
  let posted = !!db.prepare("SELECT 1 FROM story_log WHERE date=?").get(t);
  if (!posted && igConfigured()) {
    try {
      // IG timestamps are UTC; a story from the last 24h that is "today" in Berlin counts.
      posted = (await liveStories()).some((s) => !s.timestamp || new Date(s.timestamp).toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" }) === t);
      if (posted) db.prepare("INSERT OR REPLACE INTO story_log (date,source) VALUES (?, 'instagram')").run(t);
    } catch (e) {
      console.error("IG check failed", e);
    }
  }
  if (posted) return { job: "evening", posted: true, sent: 0 };
  const lines = [
    "No story today yet, bangaram 👀 Drop a raw pic, I'll make it pretty ✨",
    "Your followers miss you 🥺 One quick story? Luna approves 🐱",
    "Story o'clock! Dump a photo and I'll do the editing 💅",
  ];
  return { job: "evening", posted: false, sent: await notifyAll("Story reminder 💌", lines[new Date().getDate() % lines.length], "/story") };
}

async function morning() {
  const t = today();
  const notes: { title: string; body: string; url: string }[] = [];

  const due = db.prepare("SELECT title, start, category FROM events WHERE category IN ('exam','deadline') AND substr(start,1,10) BETWEEN ? AND date(?, '+1 day') ORDER BY start").all(t, t) as { title: string; start: string; category: string }[];
  for (const d of due) {
    const when = d.start.slice(0, 10) === t ? "today" : "tomorrow";
    notes.push({ title: d.category === "exam" ? "Exam 📚" : "Deadline ⏰", body: `${d.title} is ${when} at ${d.start.slice(11, 16)}. You've got this, smarty 💪`, url: "/calendar" });
  }

  const last = db.prepare("SELECT date FROM skincare WHERE treatment='dr_pen' ORDER BY date DESC LIMIT 1").get() as { date: string } | undefined;
  if (last) {
    const next = new Date(last.date);
    next.setDate(next.getDate() + SKIN_INTERVAL_DAYS);
    if (next.toISOString().slice(0, 10) === t) notes.push({ title: "Skin day ✨", body: "Your next Dr. Pen session is due today. Fresh cartridge, clean skin, SPF tomorrow!", url: "/wellness" });
  }

  const sentKey = (cat: string) => `budget_alert_${t.slice(0, 7)}_${cat}`;
  for (const b of budgetStatus()) {
    if (b.pct >= 80 && !db.prepare("SELECT 1 FROM kv WHERE key=?").get(sentKey(b.category))) {
      notes.push({ title: "Budget check 💶", body: `${b.category.replace("_", " ")}: €${b.spent} of €${b.monthly} (${b.pct}%) this month.`, url: "/expenses" });
      db.prepare("INSERT OR REPLACE INTO kv (key,value) VALUES (?, 'true')").run(sentKey(b.category));
    }
  }

  const nd = getKV<{ when: string; plan?: string } | null>("next_date", null);
  if (nd) {
    const days = Math.round((new Date(nd.when.slice(0, 10)).getTime() - new Date(t).getTime()) / 86400000);
    if (days === 0) notes.push({ title: "Date day 💕", body: `It's today! ${nd.plan ?? ""}`.trim(), url: "/" });
    else if (days === 1) notes.push({ title: "Tomorrow 💕", body: "Your date is tomorrow - outfit check?", url: "/wardrobe" });
  }

  // Special dates (anniversary, first date...): 7 days before, the day before, and on the day.
  for (const a of db.prepare("SELECT name, date FROM anniversaries").all() as { name: string; date: string }[]) {
    const o = nextOccurrence(a.date, t);
    const yrs = o.years > 0 ? ` (${o.years} year${o.years > 1 ? "s" : ""})` : "";
    if (o.days === 0) notes.push({ title: `${a.name} 💖`, body: `Today is ${a.name}${yrs}! Happy happy 🥹`, url: "/us" });
    else if (o.days === 1) notes.push({ title: `${a.name} tomorrow`, body: `${a.name}${yrs} is tomorrow ✨`, url: "/us" });
    else if (o.days === 7) notes.push({ title: `${a.name} in a week`, body: `${a.name}${yrs} is in 7 days - time to plan something cute`, url: "/us" });
  }

  // Daily follower snapshot for the monthly report.
  if (igConfigured()) {
    void profile()
      .then((p) => db.prepare("INSERT OR REPLACE INTO ig_stats (date, followers, media_count) VALUES (?,?,?)").run(t, p.followers_count, p.media_count))
      .catch((e) => console.error("[ig] snapshot failed", e));
  }

  // Pre-fetch today's trends so the Ideas page is fast all day (runs in the background).
  void warmTrends();
  // Keep the Instagram token alive (it expires after 60 days otherwise).
  void refreshIgToken().then((s) => console.log("[ig] token", s));

  // Flirty good-morning message, written fresh every day.
  const todays = db.prepare("SELECT title,start FROM events WHERE substr(start,1,10)=? ORDER BY start").all(t);
  const fallback = ["Good morning, bangaram ☀️ The sun is up, but you're still the brightest thing in Regensburg.", "Wake up, chinni 💕 Someone's boyfriend is very lucky today. (It's him.)", "Good morning, my Tirupati laddu 🍯 Go be cute and productive, in that order."];
  let gm = fallback[new Date().getDate() % fallback.length];
  try {
    gm = await flirtyLine(`Good-morning message. Today ${t}. Her plans today: ${JSON.stringify(todays)}.`);
  } catch (e) {
    console.error("flirty line failed", e);
  }
  notes.unshift({ title: "Good morning 💌", body: gm, url: "/chat" });

  let sent = 0;
  for (const n of notes) sent += await notifyAll(n.title, n.body, n.url);
  return { job: "morning", notes: notes.length, sent };
}
