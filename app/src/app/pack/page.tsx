"use client";
import { useEffect, useState } from "react";

type Day = { date: string; max_c: number; min_c: number; rain_chance: number; summary: string };
type Pack = {
  trip: { destination: string; from: string; to: string; purpose: string };
  weather: { place: string; days: Day[]; note: string };
  outfits: { day: string; occasion: string; item_ids: number[]; note: string }[];
  clothes: { item: string; wardrobe_id: number; qty: number }[];
  toiletries: string[];
  documents_and_tech: string[];
  tips: string[];
};
type Item = { id: number; file: string; cutout: string | null; name: string };

export default function PackPage() {
  const [f, setF] = useState({ destination: "", from: "", to: "", purpose: "" });
  const [res, setRes] = useState<Pack | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  useEffect(() => {
    fetch("/api/wardrobe").then((r) => r.json()).then(setItems);
    fetch("/api/pack").then((r) => r.json()).then((j) => { if (j) { setRes(j); setF(j.trip); } });
    try { setChecked(JSON.parse(localStorage.getItem("pack_checked") || "{}")); } catch { /* private mode */ }
  }, []);
  const toggle = (k: string) => setChecked((c) => { const n = { ...c, [k]: !c[k] }; try { localStorage.setItem("pack_checked", JSON.stringify(n)); } catch { /* ignore */ } return n; });

  async function make(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/pack", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      const j = await r.json();
      if (r.ok) { setRes(j); setChecked({}); try { localStorage.removeItem("pack_checked"); } catch { /* ignore */ } } else setErr(j.error);
    } finally {
      setBusy(false);
    }
  }
  const byId = (id: number) => items.find((i) => i.id === id);
  const Check = ({ k, children }: { k: string; children: React.ReactNode }) => (
    <label className="flex items-center gap-2 py-0.5 text-sm"><input type="checkbox" checked={!!checked[k]} onChange={() => toggle(k)} className="accent-[var(--accent)]" /><span className={checked[k] ? "text-muted line-through" : ""}>{children}</span></label>
  );

  return (
    <div className="space-y-4">
      <h1 className="title">Packing list</h1>
      <form onSubmit={make} className="card space-y-2">
        <input className="input" placeholder="Where to? (e.g. Tirupati, Munich, Prague)" value={f.destination} onChange={(e) => setF({ ...f, destination: e.target.value })} required />
        <div className="flex gap-2">
          <label className="flex-1 text-xs text-muted">From<input className="input" type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} required /></label>
          <label className="flex-1 text-xs text-muted">To<input className="input" type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} required /></label>
        </div>
        <input className="input" placeholder="What for? (family visit, wedding, weekend trip…)" value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })} />
        <button className="btn w-full" disabled={busy}>{busy ? "Checking weather & your closet…" : "Pack for me 🧳"}</button>
        {err && <p className="text-sm text-accent">{err}</p>}
      </form>
      {res && (
        <>
          <div className="card text-sm">
            <b>{res.weather.place}</b>
            {res.weather.days.length ? <p className="text-muted">{res.weather.days.map((d) => `${d.date.slice(5)}: ${d.min_c}°–${d.max_c}° ${d.summary}`).join(" · ")}</p> : <p className="text-muted">{res.weather.note}</p>}
          </div>
          <div className="card space-y-3">
            <b className="text-sm">Outfits</b>
            {res.outfits.map((o, i) => (
              <div key={i} className="space-y-1">
                <p className="text-sm"><b>{o.day}</b> · {o.occasion}</p>
                <div className="flex gap-1">{o.item_ids.map((id) => byId(id) && <img key={id} src={`/api/files/${byId(id)!.cutout || byId(id)!.file}`} alt="" className="h-16 w-14 rounded-lg bg-white object-cover" />)}</div>
                {o.note && <p className="text-xs text-muted">{o.note}</p>}
              </div>
            ))}
          </div>
          <div className="card">
            <b className="text-sm">Clothes</b>
            {res.clothes.map((c, i) => <Check key={i} k={`c${i}`}>{c.qty > 1 ? `${c.qty}× ` : ""}{c.item}{c.wardrobe_id ? "" : " (buy/borrow)"}</Check>)}
          </div>
          <div className="card"><b className="text-sm">Toiletries & skincare</b>{res.toiletries.map((t, i) => <Check key={i} k={`t${i}`}>{t}</Check>)}</div>
          <div className="card"><b className="text-sm">Documents & tech</b>{res.documents_and_tech.map((t, i) => <Check key={i} k={`d${i}`}>{t}</Check>)}</div>
          {res.tips.length > 0 && <div className="card text-sm"><b>Tips</b><ul className="list-disc pl-5">{res.tips.map((t, i) => <li key={i}>{t}</li>)}</ul></div>}
        </>
      )}
    </div>
  );
}
