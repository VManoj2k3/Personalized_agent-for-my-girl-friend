"use client";
import { useEffect, useState } from "react";

type Item = { id: number; file: string; name: string; type: string; colors: string; style: string };
type Outfits = { outfits: { item_ids: number[]; title: string; why: string; styling_tip: string }[]; message: string };
const MOODS = ["😌 chill", "🥰 cute", "🔥 slay", "😴 lazy", "🎉 party", "🪔 traditional"];

export default function Wardrobe() {
  const [items, setItems] = useState<Item[]>([]);
  const [uploading, setUploading] = useState(0);
  const [occasion, setOccasion] = useState("");
  const [mood, setMood] = useState("");
  const [res, setRes] = useState<Outfits>();
  const [busy, setBusy] = useState(false);

  const load = () => fetch("/api/wardrobe").then((r) => r.json()).then(setItems);
  useEffect(() => { load(); }, []);

  async function upload(files: FileList) {
    setUploading(files.length);
    for (const f of Array.from(files)) {
      const fd = new FormData();
      fd.append("image", f);
      await fetch("/api/wardrobe", { method: "POST", body: fd });
      setUploading((n) => n - 1);
      load();
    }
  }
  async function suggest() {
    setBusy(true);
    setRes(undefined);
    try {
      const r = await fetch("/api/wardrobe/suggest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ occasion, mood }) });
      setRes(await r.json());
    } finally {
      setBusy(false);
    }
  }
  const byId = (id: number) => items.find((i) => i.id === id);

  return (
    <div className="space-y-4">
      <h1 className="title">Wardrobe</h1>
      <div className="card space-y-2">
        <b className="text-sm">What should I wear?</b>
        <input className="input" placeholder="Occasion (or leave empty - I'll check your calendar)" value={occasion} onChange={(e) => setOccasion(e.target.value)} />
        <div className="flex gap-1 flex-wrap">{MOODS.map((m) => <button key={m} className={`chip ${mood === m ? "chip-on" : ""}`} onClick={() => setMood(m)}>{m}</button>)}</div>
        <button className="btn w-full" onClick={suggest} disabled={busy || items.length === 0}>{busy ? "Thinking…" : "Style me ✨"}</button>
        {items.length === 0 && <p className="text-xs text-muted">Upload some clothes first 👇</p>}
      </div>
      {res?.outfits && (
        <div className="space-y-3">
          <p className="text-sm">{res.message}</p>
          {res.outfits.map((o, i) => (
            <div key={i} className="card space-y-2">
              <b>{o.title}</b>
              <div className="flex gap-2 overflow-x-auto">
                {o.item_ids.map((id) => byId(id) && <img key={id} src={`/api/files/${byId(id)!.file}`} alt="" className="h-28 w-24 rounded-xl object-cover" />)}
              </div>
              <p className="text-sm text-muted">{o.why}</p>
              <p className="text-sm">💡 {o.styling_tip}</p>
            </div>
          ))}
        </div>
      )}
      <label className="card flex items-center justify-center gap-2 border-dashed cursor-pointer text-sm text-muted">
        ＋ Add clothes (select many)
        <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => e.target.files && upload(e.target.files)} />
      </label>
      {uploading > 0 && <p className="text-sm text-muted animate-pulse">Tagging {uploading} item(s)…</p>}
      <div className="grid grid-cols-3 gap-2">
        {items.map((i) => (
          <div key={i.id} className="relative">
            <img src={`/api/files/${i.file}`} alt={i.name} className="aspect-[3/4] w-full rounded-xl object-cover" />
            <p className="mt-1 truncate text-[11px]">{i.name}</p>
            <button className="absolute right-1 top-1 rounded-full bg-black/40 px-1.5 text-xs text-white" onClick={async () => { if (confirm("Remove?")) { await fetch(`/api/wardrobe?id=${i.id}`, { method: "DELETE" }); load(); } }}>✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}
