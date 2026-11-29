"use client";
import { useEffect, useState } from "react";

type F = { name: string; date: string; where: string; outfit_idea: string; outfit_item_ids: number[]; story_idea: string; post_idea: string; prep: string };
type Item = { id: number; file: string; cutout: string | null; name: string };

export default function Festivals() {
  const [list, setList] = useState<F[] | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(true);
  async function load(refresh = false) {
    setBusy(true); setErr("");
    try {
      const r = await fetch(`/api/festivals${refresh ? "?refresh=1" : ""}`);
      const j = await r.json();
      if (r.ok) setList(j.festivals); else setErr(j.error);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { load(); fetch("/api/wardrobe").then((r) => r.json()).then(setItems); }, []);
  const daysTo = (d: string) => Math.round((new Date(d).getTime() - new Date(new Date().toLocaleDateString("en-CA")).getTime()) / 86400000);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="title">Festivals</h1>
        <button className="text-xs text-muted underline" disabled={busy} onClick={() => load(true)}>refresh</button>
      </div>
      <p className="text-sm text-muted">Indian & Bavarian festivals coming up, with outfit, story and post ideas. Dates are checked live.</p>
      {busy && <p className="text-sm text-muted animate-pulse">Checking the calendar… (first time each month takes about a minute)</p>}
      {err && <p className="text-sm text-accent">{err}</p>}
      {list?.map((f, i) => (
        <div key={i} className="card space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div><b className="font-serif text-lg">{f.name}</b><p className="text-xs text-muted">{new Date(f.date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long" })} · {f.where}</p></div>
            <span className="chip chip-on shrink-0">{daysTo(f.date) === 0 ? "today" : `in ${daysTo(f.date)}d`}</span>
          </div>
          <p className="text-sm">👗 {f.outfit_idea}</p>
          {f.outfit_item_ids.length > 0 && (
            <div className="flex gap-1">{f.outfit_item_ids.map((id) => { const it = items.find((x) => x.id === id); return it ? <img key={id} src={`/api/files/${it.cutout || it.file}`} alt={it.name} className="h-14 w-12 rounded-lg bg-white object-cover" /> : null; })}</div>
          )}
          <p className="text-sm">📱 <b>Story:</b> {f.story_idea}</p>
          <p className="text-sm">🖼️ <b>Post:</b> {f.post_idea}</p>
          <p className="text-xs text-muted">🗓️ {f.prep}</p>
        </div>
      ))}
      {list && list.length === 0 && !busy && <p className="text-sm text-muted">No festivals found in the next weeks.</p>}
    </div>
  );
}
