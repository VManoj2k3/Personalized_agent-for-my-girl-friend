"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Slot = { time: string; end: string; kind: string; title: string; details: string; content_idea: string };
type Plan = { days: { date: string; headline: string; slots: Slot[] }[]; weekly_tips: string[]; grocery_list: string[] };
type Prefs = { wake?: string; sleep?: string; gym_days?: string; busy_notes?: string; goals?: string };

const ICON: Record<string, string> = { wake: "⏰", skincare: "🧴", breakfast: "🍳", meal: "🍲", content: "📸", class: "🎓", work: "💼", commute: "🚌", gym: "🏋️‍♀️", face_care: "💆‍♀️", study: "📚", chores: "🧺", rest: "☁️", sleep: "🌙" };
const ymd = (d: Date) => d.toLocaleDateString("en-CA");
function monday(d: Date) { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }

export default function Week() {
  const [start, setStart] = useState(() => monday(new Date()));
  const [plan, setPlan] = useState<Plan | null>(null);
  const [prefs, setPrefs] = useState<Prefs>({});
  const [showPrefs, setShowPrefs] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(ymd(new Date()));

  const load = useCallback(() => { fetch(`/api/week?start=${ymd(start)}`).then((r) => r.json()).then(setPlan); }, [start]);
  useEffect(load, [load]);
  useEffect(() => { fetch("/api/prefs").then((r) => r.json()).then((j) => setPrefs(j.routine_prefs || {})); }, []);

  async function savePrefs() {
    await fetch("/api/prefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ routine_prefs: prefs }) });
    setShowPrefs(false);
  }
  async function make() {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/week", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ start: ymd(start) }) });
      const j = await r.json();
      if (r.ok) setPlan(j); else setErr(j.error);
    } finally {
      setBusy(false);
    }
  }
  const shift = (n: number) => { const d = new Date(start); d.setDate(d.getDate() + 7 * n); setStart(d); };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="title">My week</h1>
        <div className="flex gap-1">
          <button className="btn-ghost" onClick={() => shift(-1)}>‹</button>
          <button className="btn-ghost" onClick={() => setStart(monday(new Date()))}>This week</button>
          <button className="btn-ghost" onClick={() => shift(1)}>›</button>
        </div>
      </div>
      <p className="text-xs text-muted">
        Classes, exams and shifts come from your <Link href="/calendar" className="underline">calendar</Link> (or tell the chat: “shift Tue 14-20”). Then I plan everything around them.
      </p>

      <div className="card space-y-2">
        <button className="flex w-full justify-between text-sm" onClick={() => setShowPrefs(!showPrefs)}><b>My routine settings</b><span>{showPrefs ? "▲" : "▼"}</span></button>
        {showPrefs && (
          <>
            <div className="flex gap-2">
              <label className="flex-1 text-xs text-muted">Wake up<input className="input" type="time" value={prefs.wake ?? ""} onChange={(e) => setPrefs({ ...prefs, wake: e.target.value })} /></label>
              <label className="flex-1 text-xs text-muted">Sleep<input className="input" type="time" value={prefs.sleep ?? ""} onChange={(e) => setPrefs({ ...prefs, sleep: e.target.value })} /></label>
            </div>
            <input className="input" placeholder="Gym days (e.g. Mon, Wed, Fri evening)" value={prefs.gym_days ?? ""} onChange={(e) => setPrefs({ ...prefs, gym_days: e.target.value })} />
            <textarea className="input" rows={2} placeholder="Other busy times / notes (e.g. cook lunch on Sundays, call home Sat 10am)" value={prefs.busy_notes ?? ""} onChange={(e) => setPrefs({ ...prefs, busy_notes: e.target.value })} />
            <input className="input" placeholder="Goals (e.g. glow up, 3 posts/week, sleep earlier)" value={prefs.goals ?? ""} onChange={(e) => setPrefs({ ...prefs, goals: e.target.value })} />
            <button className="btn-ghost" onClick={savePrefs}>Save</button>
          </>
        )}
      </div>

      <button className="btn w-full" onClick={make} disabled={busy}>{busy ? "Planning your week… (about a minute)" : plan ? "Re-plan this week ✨" : "Plan my week ✨"}</button>
      {err && <p className="text-sm text-accent">{err}</p>}

      {plan?.days.map((d) => (
        <div key={d.date} className={`card ${d.date === ymd(new Date()) ? "border-accent" : ""}`}>
          <button className="flex w-full items-center justify-between text-left" onClick={() => setOpen(open === d.date ? "" : d.date)}>
            <span>
              <b className="text-sm">{new Date(d.date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" })}</b>
              <span className="block text-xs text-muted">{d.headline}</span>
            </span>
            <span className="text-muted">{open === d.date ? "▲" : "▼"}</span>
          </button>
          {open === d.date && (
            <ol className="mt-3 space-y-2 border-l border-line pl-3">
              {d.slots.map((s, i) => (
                <li key={i} className={`text-sm ${s.kind === "work" ? "opacity-60" : ""}`}>
                  <span className="font-mono text-xs text-muted">{s.time}{s.end ? `–${s.end}` : ""}</span> {ICON[s.kind] ?? "•"} <b>{s.title}</b>
                  {s.details && <p className="text-xs text-muted">{s.details}</p>}
                  {s.content_idea && <p className="mt-0.5 rounded-lg bg-accent-soft px-2 py-1 text-xs">📸 {s.content_idea}</p>}
                </li>
              ))}
            </ol>
          )}
        </div>
      ))}
      {plan && (
        <>
          <div className="card text-sm"><b>Tips for this week</b><ul className="list-disc pl-5">{plan.weekly_tips.map((t, i) => <li key={i}>{t}</li>)}</ul></div>
          <div className="card text-sm"><b>Grocery list 🛒</b><ul className="list-disc pl-5">{plan.grocery_list.map((t, i) => <li key={i}>{t}</li>)}</ul></div>
        </>
      )}
    </div>
  );
}
