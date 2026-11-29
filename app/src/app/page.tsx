import Link from "next/link";
import { db, today } from "@/lib/db";
import { PROFILE } from "@/lib/profile";

export const dynamic = "force-dynamic";

function greeting() {
  const h = Number(new Date().toLocaleString("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/Berlin" }));
  return h < 12 ? "Good morning" : h < 17 ? "Hey" : "Good evening";
}

export default function Home() {
  const t = today();
  const events = db.prepare("SELECT title,start,category FROM events WHERE substr(start,1,10)=? ORDER BY start").all(t) as { title: string; start: string }[];
  const posted = !!db.prepare("SELECT 1 FROM story_log WHERE date=?").get(t);
  const steps = (db.prepare("SELECT steps FROM steps WHERE date=?").get(t) as { steps: number } | undefined)?.steps;
  const spent = (db.prepare("SELECT ROUND(SUM(amount),2) s FROM expenses WHERE currency='EUR' AND substr(date,1,7)=?").get(t.slice(0, 7)) as { s: number | null }).s ?? 0;
  const birthday = t.slice(5) === PROFILE.dob.slice(5);

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-muted">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Berlin" })}</p>
        <h1 className="title">{birthday ? "Happy birthday, Varsha! 🎂💖" : `${greeting()}, ${PROFILE.nickname} 🌸`}</h1>
      </div>

      <Link href="/story" className={`card flex items-center justify-between ${posted ? "" : "border-accent"}`}>
        <div>
          <b>{posted ? "Story posted today ✅" : "No story yet today"}</b>
          <p className="text-sm text-muted">{posted ? "Your followers are happy 😌" : "Drop a raw pic, I'll make it pretty ✨"}</p>
        </div>
        <span className="text-3xl">📸</span>
      </Link>

      <div className="grid grid-cols-2 gap-3">
        <Link href="/health" className="card"><p className="text-xs text-muted">Steps today</p><p className="font-serif text-2xl">{steps?.toLocaleString() ?? "—"}</p></Link>
        <Link href="/expenses" className="card"><p className="text-xs text-muted">Spent this month</p><p className="font-serif text-2xl">€{spent.toFixed(0)}</p></Link>
      </div>

      <Link href="/calendar" className="card block">
        <b className="text-sm">Today</b>
        {events.length === 0 ? <p className="text-sm text-muted">Nothing planned - Luna wants cuddles 🐱</p> : events.map((e, i) => <p key={i} className="text-sm"><span className="font-mono text-xs text-muted">{e.start.slice(11, 16)}</span> {e.title}</p>)}
      </Link>

      <div className="grid grid-cols-3 gap-3 text-center text-sm">
        <Link href="/ideas" className="card">💡<br />Ideas</Link>
        <Link href="/wardrobe" className="card">👗<br />Outfit</Link>
        <Link href="/chat" className="card">💬<br />Chat</Link>
      </div>
    </div>
  );
}
