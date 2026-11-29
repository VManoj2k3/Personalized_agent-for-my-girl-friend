"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

type W = {
  gym: { id: number; date: string; type: string; minutes: number | null; notes: string | null }[];
  gymWeek: number;
  skincare: { id: number; date: string; treatment: string; needle_mm: number | null; notes: string | null }[];
  nextSkin: string | null;
};
const TYPES = ["strength", "cardio", "class", "walk", "yoga", "other"];
const GOAL = 3;

export default function Wellness() {
  const [w, setW] = useState<W>();
  const [gym, setGym] = useState({ type: "strength", minutes: "" });
  const [skin, setSkin] = useState({ treatment: "dr_pen", needle_mm: "", notes: "" });
  const load = () => fetch("/api/wellness").then((r) => r.json()).then(setW);
  useEffect(() => { load(); }, []);
  const post = async (body: object) => { await fetch("/api/wellness", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); load(); };

  return (
    <div className="space-y-4">
      <h1 className="title">Gym & Glow</h1>
      <div className="card space-y-3">
        <div className="flex items-end justify-between">
          <div><p className="text-sm text-muted">McFit this week</p><p className="font-serif text-4xl">{w?.gymWeek ?? 0}<span className="text-base text-muted"> / {GOAL}</span></p></div>
          <span className="text-4xl">{(w?.gymWeek ?? 0) >= GOAL ? "🏆" : "💪"}</span>
        </div>
        <div className="flex gap-1 overflow-x-auto">{TYPES.map((t) => <button key={t} className={`chip ${gym.type === t ? "chip-on" : ""}`} onClick={() => setGym({ ...gym, type: t })}>{t}</button>)}</div>
        <div className="flex gap-2">
          <input className="input" inputMode="numeric" placeholder="Minutes" value={gym.minutes} onChange={(e) => setGym({ ...gym, minutes: e.target.value })} />
          <button className="btn" onClick={() => { post({ kind: "gym", ...gym }); setGym({ ...gym, minutes: "" }); }}>Log workout</button>
        </div>
        {w?.gym.slice(0, 6).map((g) => (
          <p key={g.id} className="flex justify-between text-sm"><span><span className="text-muted">{g.date.slice(5)}</span> · {g.type}{g.minutes ? ` · ${g.minutes} min` : ""}</span>
            <button className="text-muted" onClick={async () => { await fetch(`/api/wellness?kind=gym&id=${g.id}`, { method: "DELETE" }); load(); }}>✕</button></p>
        ))}
      </div>

      <div className="card space-y-3">
        <div><b>Skincare log</b>{w?.nextSkin && <p className="text-sm text-muted">Next Dr. Pen session: {new Date(w.nextSkin).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</p>}</div>
        <div className="flex gap-1">{["dr_pen", "peel", "facial", "other"].map((t) => <button key={t} className={`chip ${skin.treatment === t ? "chip-on" : ""}`} onClick={() => setSkin({ ...skin, treatment: t })}>{t.replace("_", " ")}</button>)}</div>
        <div className="flex gap-2">
          {skin.treatment === "dr_pen" && <input className="input w-28" inputMode="decimal" placeholder="Needle mm" value={skin.needle_mm} onChange={(e) => setSkin({ ...skin, needle_mm: e.target.value })} />}
          <input className="input" placeholder="Serum / notes" value={skin.notes} onChange={(e) => setSkin({ ...skin, notes: e.target.value })} />
        </div>
        <button className="btn w-full" onClick={() => { post({ kind: "skincare", ...skin }); setSkin({ ...skin, needle_mm: "", notes: "" }); }}>Log session</button>
        {w?.skincare.slice(0, 5).map((s) => (
          <p key={s.id} className="flex justify-between text-sm"><span><span className="text-muted">{s.date.slice(5)}</span> · {s.treatment.replace("_", " ")}{s.needle_mm ? ` · ${s.needle_mm}mm` : ""}{s.notes ? ` · ${s.notes}` : ""}</span>
            <button className="text-muted" onClick={async () => { await fetch(`/api/wellness?kind=skincare&id=${s.id}`, { method: "DELETE" }); load(); }}>✕</button></p>
        ))}
        <p className="text-xs text-muted">After microneedling: no retinol/acids for 2–3 days, gentle cleanser, SPF 50. Anything unusual → dermatologist.</p>
      </div>
      <Link href="/chat" className="text-sm text-accent">Ask me for a weekly gym plan around your timetable →</Link>
    </div>
  );
}
