"use client";
import { useEffect, useState } from "react";

type Room = {
  rooms: { photo_number: number; clean_up: string[]; rearrange: string[]; add_items: { item: string; approx_eur: number; why: string }[] }[];
  photo_corner: string; lighting_placement: string; posing_tips: string[];
};
type Gear = {
  setups: { tier: string; items: { name: string; type: string; approx_eur: number; where: string; why: string }[]; total_eur: number }[];
  how_to_set_up: string[]; phone_camera_tips: string[];
};

export default function Setup() {
  const [photos, setPhotos] = useState<{ id: number; file: string }[]>([]);
  const [room, setRoom] = useState<Room | null>(null);
  const [gear, setGear] = useState<Gear | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const loadPhotos = () => fetch("/api/room").then((r) => r.json()).then(setPhotos);
  useEffect(() => {
    loadPhotos();
    fetch("/api/room/advice").then((r) => r.json()).then((j) => { setRoom(j.room); setGear(j.gear); });
  }, []);

  async function upload(files: FileList) {
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append("image", f));
    await fetch("/api/room", { method: "POST", body: fd });
    loadPhotos();
  }
  async function run(part: "room" | "gear") {
    setBusy(part === "room" ? "Looking at your room… (about a minute)" : "Checking current prices… (about a minute)");
    setErr("");
    try {
      const r = await fetch("/api/room/advice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ part }) });
      const j = await r.json();
      if (!r.ok) return setErr(j.error);
      if (j.room) setRoom(j.room);
      if (j.gear) setGear(j.gear);
    } finally {
      setBusy("");
    }
  }
  // Newest-first order matches the order the AI saw them in.
  const photoFor = (n: number) => photos.slice(0, 12)[n - 1];

  return (
    <div className="space-y-4">
      <h1 className="title">Room & photo setup</h1>

      <section className="card space-y-3">
        <b>Room glow-up 🏠</b>
        <p className="text-xs text-muted">Upload photos of your room, desk, shelves, mirror corner. I&apos;ll say what to clean, move and add (cheap), and where your best photo corner is.</p>
        <div className="flex gap-2 overflow-x-auto">
          {photos.map((p) => (
            <div key={p.id} className="relative shrink-0">
              <img src={`/api/files/${p.file}`} alt="" className="h-24 w-20 rounded-lg object-cover" />
              <button className="absolute right-0.5 top-0.5 rounded-full bg-black/50 px-1 text-[10px] text-white" onClick={async () => { await fetch(`/api/room?id=${p.id}`, { method: "DELETE" }); loadPhotos(); }}>✕</button>
            </div>
          ))}
          <label className="flex h-24 w-20 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-dashed border-line text-2xl text-muted">＋
            <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => e.target.files && upload(e.target.files)} />
          </label>
        </div>
        <button className="btn w-full" disabled={!!busy || !photos.length} onClick={() => run("room")}>Glow up my room ✨</button>
      </section>

      <section className="card space-y-2">
        <b>Budget light + tripod 💡</b>
        <p className="text-xs text-muted">Live prices from German shops, two budget levels.</p>
        <button className="btn-ghost w-full" disabled={!!busy} onClick={() => run("gear")}>{gear ? "Refresh prices" : "Find my setup"}</button>
      </section>

      {busy && <p className="text-sm text-muted animate-pulse">{busy}</p>}
      {err && <p className="text-sm text-accent">{err}</p>}

      {room && (
        <section className="space-y-3">
          {room.rooms.map((r, i) => (
            <div key={i} className="card space-y-2 text-sm">
              {photoFor(r.photo_number) && <img src={`/api/files/${photoFor(r.photo_number)!.file}`} alt="" className="max-h-48 w-full rounded-xl object-cover" />}
              {r.clean_up.length > 0 && <div><b>🧹 Clean up</b><ul className="list-disc pl-5">{r.clean_up.map((x, k) => <li key={k}>{x}</li>)}</ul></div>}
              {r.rearrange.length > 0 && <div><b>↔️ Move</b><ul className="list-disc pl-5">{r.rearrange.map((x, k) => <li key={k}>{x}</li>)}</ul></div>}
              {r.add_items.length > 0 && <div><b>🛍️ Add</b><ul className="list-disc pl-5">{r.add_items.map((x, k) => <li key={k}>{x.item} (~€{x.approx_eur}) - <span className="text-muted">{x.why}</span></li>)}</ul></div>}
            </div>
          ))}
          <div className="card space-y-1 text-sm"><b>📸 Your photo corner</b><p>{room.photo_corner}</p><b>💡 Light placement</b><p>{room.lighting_placement}</p></div>
          <div className="card text-sm"><b>✨ Posing tips</b><ul className="list-disc pl-5">{room.posing_tips.map((x, k) => <li key={k}>{x}</li>)}</ul></div>
        </section>
      )}

      {gear && (
        <section className="space-y-3">
          {gear.setups.map((s, i) => (
            <div key={i} className="card space-y-1 text-sm">
              <b>{s.tier} · ~€{s.total_eur}</b>
              {s.items.map((it, k) => <p key={k}>• <b>{it.name}</b> ({it.type}) ~€{it.approx_eur} at {it.where} - <span className="text-muted">{it.why}</span></p>)}
            </div>
          ))}
          <div className="card text-sm"><b>How to set it up</b><ol className="list-decimal pl-5">{gear.how_to_set_up.map((x, k) => <li key={k}>{x}</li>)}</ol></div>
          <div className="card text-sm"><b>Phone camera tips</b><ul className="list-disc pl-5">{gear.phone_camera_tips.map((x, k) => <li key={k}>{x}</li>)}</ul></div>
          <p className="text-xs text-muted">Prices change - check before buying.</p>
        </section>
      )}
    </div>
  );
}
