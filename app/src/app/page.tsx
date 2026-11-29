import Link from "next/link";
import { db, today, getKV } from "@/lib/db";
import { PROFILE } from "@/lib/profile";
import { budgetStatus, SKIN_INTERVAL_DAYS } from "@/lib/budget";

export const dynamic = "force-dynamic";

function greeting() {
  const h = Number(new Date().toLocaleString("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/Berlin" }));
  return h < 12 ? "Good morning" : h < 17 ? "Hey" : "Good evening";
}
const daysBetween = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000);

export default function Home() {
  const t = today();
  const events = db.prepare("SELECT title,start,category FROM events WHERE substr(start,1,10)=? ORDER BY start").all(t) as { title: string; start: string }[];
  const deadlines = db.prepare("SELECT title,start,category FROM events WHERE category IN ('exam','deadline') AND substr(start,1,10) BETWEEN ? AND date(?, '+7 day') ORDER BY start LIMIT 3").all(t, t) as { title: string; start: string; category: string }[];
  const posted = !!db.prepare("SELECT 1 FROM story_log WHERE date=?").get(t);
  const gymWeek = (db.prepare("SELECT COUNT(*) n FROM gym_log WHERE date >= date(?, '-6 day')").get(t) as { n: number }).n;
  const spent = (db.prepare("SELECT ROUND(SUM(amount),2) s FROM expenses WHERE currency='EUR' AND substr(date,1,7)=?").get(t.slice(0, 7)) as { s: number | null }).s ?? 0;
  const overBudget = budgetStatus().filter((b) => b.pct >= 80);
  const birthday = t.slice(5) === PROFILE.dob.slice(5);
  const nextDate = getKV<{ when: string; plan?: string } | null>("next_date", null);
  const dateIn = nextDate ? daysBetween(t, nextDate.when.slice(0, 10)) : null;
  const memCount = (db.prepare("SELECT COUNT(*) n FROM memories").get() as { n: number }).n;
  // Same memory all day, a new one each day.
  const memory = memCount
    ? (db.prepare("SELECT file, caption, date FROM memories ORDER BY id LIMIT 1 OFFSET ?").get(Number(t.replaceAll("-", "")) % memCount) as { file: string; caption: string | null; date: string })
    : null;
  const lastSkin = db.prepare("SELECT date FROM skincare WHERE treatment='dr_pen' ORDER BY date DESC LIMIT 1").get() as { date: string } | undefined;
  const skinDue = lastSkin && daysBetween(lastSkin.date, t) >= SKIN_INTERVAL_DAYS;

  return (
    <div className="space-y-4">
      <header
        className="relative overflow-hidden rounded-[2rem] p-5 text-white"
        style={{ background: "linear-gradient(135deg, var(--accent) 0%, var(--accent-2) 60%, #f3c9a8 100%)", boxShadow: "0 12px 30px color-mix(in srgb, var(--accent) 30%, transparent)" }}
      >
        <div className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-white/15" />
        <div className="pointer-events-none absolute -bottom-12 right-14 h-28 w-28 rounded-full bg-white/10" />
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-white/80">
          {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Berlin" })}
        </p>
        <h1 className="mt-1 font-serif text-[2rem] leading-tight">
          {birthday ? <>Happy birthday, <i>Varsha</i>! 🎂</> : <>{greeting()},<br /><i>{PROFILE.nickname}</i> 🌸</>}
        </h1>
      </header>

      {nextDate && dateIn !== null && dateIn >= 0 && (
        <div className="card bg-accent-soft text-center">
          <p className="text-sm">{dateIn === 0 ? "Date day!! 💕" : "Next date in"}</p>
          {dateIn > 0 && <p className="font-serif text-4xl">{dateIn} {dateIn === 1 ? "day" : "days"}</p>}
          {nextDate.plan && <p className="text-sm text-muted">{nextDate.plan}</p>}
        </div>
      )}

      <Link href="/story" className={`card flex items-center justify-between ${posted ? "" : "border-accent"}`}>
        <div>
          <b>{posted ? "Story posted today ✅" : "No story yet today"}</b>
          <p className="text-sm text-muted">{posted ? "Your followers are happy 😌" : "Drop a raw pic, I'll make it pretty ✨"}</p>
        </div>
        <span className="text-3xl">📸</span>
      </Link>

      <div className="grid grid-cols-2 gap-3">
        <Link href="/wellness" className="card"><p className="text-xs text-muted">Gym this week</p><p className="font-serif text-2xl">{gymWeek} 💪</p></Link>
        <Link href="/expenses" className="card"><p className="text-xs text-muted">Spent this month</p><p className="font-serif text-2xl">€{spent.toFixed(0)}</p></Link>
      </div>

      {(overBudget.length > 0 || skinDue || deadlines.length > 0) && (
        <div className="card space-y-1 text-sm">
          {deadlines.map((d, i) => <p key={i}>{d.category === "exam" ? "📚" : "⏰"} {d.title} · {new Date(d.start).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" })} {d.start.slice(11, 16)}</p>)}
          {overBudget.map((b) => <p key={b.category}>💶 {b.category.replace("_", " ")} at {b.pct}% of budget</p>)}
          {skinDue && <p>✨ Dr. Pen session is due</p>}
        </div>
      )}

      <Link href="/calendar" className="card block">
        <b className="text-sm">Today</b>
        {events.length === 0 ? <p className="text-sm text-muted">Nothing planned - Luna wants cuddles 🐱</p> : events.map((e, i) => <p key={i} className="text-sm"><span className="font-mono text-xs text-muted">{e.start.slice(11, 16)}</span> {e.title}</p>)}
      </Link>

      {memory && (
        <Link href="/memories" className="card block space-y-2">
          <b className="text-sm">From the memory jar 🫙</b>
          <img src={`/api/files/${memory.file}`} alt="" className="max-h-72 w-full rounded-xl object-cover" />
          {memory.caption && <p className="text-sm">{memory.caption}</p>}
        </Link>
      )}

      <div className="grid grid-cols-3 gap-3 text-center text-sm">
        <Link href="/ideas" className="card">💡<br />Ideas</Link>
        <Link href="/wardrobe" className="card">👗<br />Outfit</Link>
        <Link href="/dump" className="card">🗂️<br />Dump</Link>
      </div>
    </div>
  );
}
