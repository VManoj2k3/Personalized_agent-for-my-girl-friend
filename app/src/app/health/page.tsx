"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

const GOAL = 8000;

export default function Health() {
  const [rows, setRows] = useState<{ date: string; steps: number }[]>([]);
  const [val, setVal] = useState("");
  const load = () => fetch("/api/steps").then((r) => r.json()).then(setRows);
  useEffect(() => { load(); }, []);

  const last7 = [...rows].slice(0, 7).reverse();
  const todayRow = rows.find((r) => r.date === new Date().toLocaleDateString("en-CA"));
  const avg = last7.length ? Math.round(last7.reduce((a, r) => a + r.steps, 0) / last7.length) : 0;
  const max = Math.max(GOAL, ...last7.map((r) => r.steps));

  return (
    <div className="space-y-4">
      <h1 className="title">Health & Glow</h1>
      <div className="card">
        <p className="text-sm text-muted">Today</p>
        <p className="font-serif text-4xl">{todayRow?.steps.toLocaleString() ?? "—"} <span className="text-base text-muted">/ {GOAL.toLocaleString()} steps</span></p>
        <div className="mt-4 flex h-32 items-end gap-2">
          {last7.map((r) => (
            <div key={r.date} className="flex flex-1 flex-col items-center gap-1">
              <div className={`w-full rounded-t ${r.steps >= GOAL ? "bg-accent" : "bg-accent-soft"}`} style={{ height: `${(r.steps / max) * 100}%` }} />
              <span className="text-[10px] text-muted">{new Date(r.date).toLocaleDateString("en-GB", { weekday: "short" })}</span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">7-day average: {avg.toLocaleString()}</p>
      </div>
      <form className="card flex gap-2" onSubmit={async (e) => { e.preventDefault(); await fetch("/api/steps", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ steps: val, source: "manual" }) }); setVal(""); load(); }}>
        <input className="input" inputMode="numeric" placeholder="Enter today's steps" value={val} onChange={(e) => setVal(e.target.value)} />
        <button className="btn">Save</button>
      </form>
      <div className="card text-sm space-y-1">
        <b>Ideas for today</b>
        <p>🚶‍♀️ Walk along the Danube to the Steinerne Brücke - easy 3k steps.</p>
        <p>🏋️‍♀️ McFit: 30 min strength + 10 min incline walk beats long cardio for energy.</p>
        <p>💧 2L water, protein with every meal, sleep by midnight = glowing skin ✨</p>
        <Link href="/chat" className="text-accent">Ask me for a plan for this week →</Link>
      </div>
      <p className="text-xs text-muted">Auto-sync steps from her iPhone: see <Link href="/settings" className="underline">Settings → iPhone steps</Link>.</p>
    </div>
  );
}
