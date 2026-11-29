"use client";
import { useState } from "react";

type Ideas = {
  story_today: { idea: string; how: string; text_overlay: string }[];
  posts_this_week: { day: string; concept: string; shot_list: string; caption: string }[];
  reels: { hook: string; concept: string; script: string; audio_style: string; why_it_reaches: string }[];
  trend_notes: string[];
};

export default function IdeasPage() {
  const [mood, setMood] = useState("");
  const [data, setData] = useState<Ideas>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function go() {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/ideas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mood }) });
      const j = await r.json();
      if (r.ok) setData(j); else setErr(j.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="title">Content ideas</h1>
      <div className="card space-y-2">
        <input className="input" placeholder="How are you feeling today?" value={mood} onChange={(e) => setMood(e.target.value)} />
        <button className="btn w-full" onClick={go} disabled={busy}>{busy ? "Checking what's trending… (about a minute)" : "Give me ideas 💡"}</button>
        {err && <p className="text-sm text-accent">{err}</p>}
      </div>
      {data && (
        <>
          {data.trend_notes?.length > 0 && (
            <div className="card text-sm"><b>Trending now 📈</b><ul className="list-disc pl-5 text-muted">{data.trend_notes.map((t, i) => <li key={i}>{t}</li>)}</ul></div>
          )}
          <section className="space-y-2">
            <h2 className="font-serif text-lg">Story today</h2>
            {data.story_today.map((s, i) => <div key={i} className="card text-sm"><b>{s.idea}</b><p className="text-muted">{s.how}</p><p className="italic">“{s.text_overlay}”</p></div>)}
          </section>
          <section className="space-y-2">
            <h2 className="font-serif text-lg">Posts this week</h2>
            {data.posts_this_week.map((p, i) => <div key={i} className="card text-sm"><b>{p.day}: {p.concept}</b><p className="text-muted">📸 {p.shot_list}</p><p>✍️ {p.caption}</p></div>)}
          </section>
          <section className="space-y-2">
            <h2 className="font-serif text-lg">Reels for reach</h2>
            {data.reels.map((r, i) => <div key={i} className="card space-y-1 text-sm"><b>Hook: {r.hook}</b><p>{r.concept}</p>{r.script && <p className="whitespace-pre-wrap rounded-lg bg-accent-soft p-2 text-xs">🎙️ {r.script}</p>}<p className="text-muted">🎵 {r.audio_style} · {r.why_it_reaches}</p></div>)}
          </section>
        </>
      )}
    </div>
  );
}
