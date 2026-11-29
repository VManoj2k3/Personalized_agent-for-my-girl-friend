"use client";
import { useEffect, useState } from "react";

type Rate = { score: number; vibe: string; what_works: string[]; one_fix: string; swap_item_ids: number[]; photo_tip: string; sweet_line: string };
type Item = { id: number; file: string; cutout: string | null; name: string };

export default function RateOutfit() {
  const [src, setSrc] = useState<string>();
  const [file, setFile] = useState<File>();
  const [occasion, setOccasion] = useState("");
  const [res, setRes] = useState<Rate>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => { fetch("/api/wardrobe").then((r) => r.json()).then(setItems); }, []);

  async function rate() {
    if (!file) return;
    setBusy(true); setErr(""); setRes(undefined);
    const fd = new FormData();
    fd.append("image", file);
    fd.append("occasion", occasion);
    try {
      const r = await fetch("/api/rate", { method: "POST", body: fd });
      const j = await r.json();
      if (r.ok) setRes(j); else setErr(j.error);
    } finally {
      setBusy(false);
    }
  }
  const swaps = res ? res.swap_item_ids.map((id) => items.find((i) => i.id === id)).filter((x): x is Item => !!x) : [];

  return (
    <div className="space-y-4">
      <h1 className="title">Rate my outfit</h1>
      <p className="text-sm text-muted">Mirror selfie → honest score, what works, and the one fix that makes it better.</p>
      <label className="card flex cursor-pointer flex-col items-center gap-2 border-dashed py-6">
        {src ? <img src={src} alt="" className="max-h-80 rounded-2xl" /> : <span className="text-4xl">🪞</span>}
        <span className="text-sm text-muted">{src ? "Tap to change photo" : "Upload a mirror selfie"}</span>
        <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); setSrc(URL.createObjectURL(f)); setRes(undefined); } }} />
      </label>
      <input className="input" placeholder="Where are you going? (uni, date, party…)" value={occasion} onChange={(e) => setOccasion(e.target.value)} />
      <button className="btn w-full" disabled={!file || busy} onClick={rate}>{busy ? "Looking closely…" : "Rate it ✨"}</button>
      {err && <p className="text-sm text-accent">{err}</p>}
      {res && (
        <div className="card space-y-3">
          <div className="flex items-center justify-between">
            <div><p className="text-xs uppercase tracking-wider text-muted">The look</p><p className="font-serif text-xl">{res.vibe}</p></div>
            <div className="text-right"><p className="font-serif text-4xl text-accent">{res.score}<span className="text-base text-muted">/10</span></p></div>
          </div>
          <div><b className="text-sm">What works</b><ul className="list-disc pl-5 text-sm">{res.what_works.map((w, i) => <li key={i}>{w}</li>)}</ul></div>
          <div className="rounded-2xl bg-accent-soft p-3 text-sm"><b>One fix:</b> {res.one_fix}</div>
          {swaps.length > 0 && (
            <div><b className="text-sm">From your closet</b>
              <div className="mt-1 flex gap-2">{swaps.map((i) => <div key={i.id} className="w-20 text-center"><img src={`/api/files/${i.cutout || i.file}`} alt="" className="h-24 w-20 rounded-xl bg-white object-cover" /><p className="truncate text-[10px]">{i.name}</p></div>)}</div>
            </div>
          )}
          <p className="text-xs text-muted">📸 {res.photo_tip}</p>
          <p className="text-sm italic">{res.sweet_line}</p>
        </div>
      )}
    </div>
  );
}
