"use client";
import { useEffect, useState } from "react";

type M = { id: number; file: string; caption: string | null; date: string };

export default function Memories() {
  const [list, setList] = useState<M[]>([]);
  const [caption, setCaption] = useState("");
  const load = () => fetch("/api/memories").then((r) => r.json()).then(setList);
  useEffect(() => { load(); }, []);

  async function add(files: FileList) {
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append("image", f));
    fd.append("caption", caption);
    await fetch("/api/memories", { method: "POST", body: fd });
    setCaption("");
    load();
  }

  return (
    <div className="space-y-4">
      <h1 className="title">Memory jar 🫙</h1>
      <p className="text-sm text-muted">Our photos and little moments. One pops up on your home screen every day.</p>
      <input className="input" placeholder="Caption for the next photo(s)" value={caption} onChange={(e) => setCaption(e.target.value)} />
      <label className="card flex items-center justify-center gap-2 border-dashed cursor-pointer text-sm text-muted">
        ＋ Add memories
        <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => e.target.files && add(e.target.files)} />
      </label>
      <div className="columns-2 gap-2 space-y-2">
        {list.map((m) => (
          <div key={m.id} className="relative break-inside-avoid">
            <img src={`/api/files/${m.file}`} alt="" className="w-full rounded-xl" />
            {m.caption && <p className="mt-1 text-xs">{m.caption}</p>}
            <p className="text-[10px] text-muted">{m.date}</p>
            <button className="absolute right-1 top-1 rounded-full bg-black/40 px-1.5 text-xs text-white" onClick={async () => { if (confirm("Remove this memory?")) { await fetch(`/api/memories?id=${m.id}`, { method: "DELETE" }); load(); } }}>✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}
