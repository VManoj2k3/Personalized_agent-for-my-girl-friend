"use client";
import { useEffect, useState } from "react";

type G = { planned: { id: number; file: string }[]; live: { id: string; media_url?: string; thumbnail_url?: string; permalink: string }[]; connected: boolean; error?: string };
type Ins = { connected: boolean; sample?: number; days?: { key: string; posts: number; avg: number }[]; hours?: { key: string; posts: number; avg: number }[]; error?: string };

export default function Grid() {
  const [g, setG] = useState<G>();
  const [ins, setIns] = useState<Ins>();
  const load = () => fetch("/api/grid").then((r) => r.json()).then(setG);
  useEffect(() => { load(); fetch("/api/insights").then((r) => r.json()).then(setIns); }, []);

  async function add(files: FileList) {
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append("image", f));
    await fetch("/api/grid", { method: "POST", body: fd });
    load();
  }

  return (
    <div className="space-y-4">
      <h1 className="title">Grid preview</h1>
      <p className="text-sm text-muted">See how new posts sit on your profile before posting. Planned posts have a pink border; tap ✕ once posted.</p>
      <label className="card flex items-center justify-center gap-2 border-dashed cursor-pointer text-sm text-muted">
        ＋ Add planned post(s)
        <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => e.target.files && add(e.target.files)} />
      </label>
      <div className="grid grid-cols-3 gap-0.5">
        {g?.planned.map((p) => (
          <div key={p.id} className="relative">
            <img src={`/api/files/${p.file}`} alt="" className="aspect-[4/5] w-full object-cover ring-2 ring-accent ring-inset" />
            <button className="absolute right-1 top-1 rounded-full bg-black/50 px-1.5 text-xs text-white" onClick={async () => { await fetch(`/api/grid?id=${p.id}`, { method: "DELETE" }); load(); }}>✕</button>
          </div>
        ))}
        {g?.live.map((m) => (
          <a key={m.id} href={m.permalink} target="_blank" rel="noreferrer">
            <img src={m.thumbnail_url || m.media_url} alt="" className="aspect-[4/5] w-full object-cover" />
          </a>
        ))}
      </div>
      {g && !g.connected && <p className="text-xs text-muted">Connect Instagram (see README) to show your real grid underneath.</p>}
      {g?.error && <p className="text-xs text-accent">{g.error}</p>}

      <div className="card space-y-2 text-sm">
        <b>Best time to post</b>
        {!ins && <p className="text-muted">Loading…</p>}
        {ins && !ins.connected && <p className="text-muted">Needs Instagram connected - it learns from your own posts&apos; likes and comments.</p>}
        {ins?.error && <p className="text-accent">{ins.error}</p>}
        {ins?.days && (
          <>
            <p>Best days: {ins.days.slice(0, 3).map((d) => `${d.key} (${d.avg})`).join(" · ")}</p>
            <p>Best hours: {ins.hours!.slice(0, 3).map((h) => `${h.key}:00 (${h.avg})`).join(" · ")}</p>
            <p className="text-xs text-muted">Based on your last {ins.sample} posts (average likes + 2× comments). Small samples are noisy.</p>
          </>
        )}
      </div>
    </div>
  );
}
