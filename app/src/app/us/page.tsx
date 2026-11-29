"use client";
import { useEffect, useState } from "react";

type Idea = { title: string; where: string; cost: string; when: string; why_cute: string };
type Wish = { id: number; name: string; link: string | null; price: number | null; note: string | null; done: number };
type Ann = { id: number; name: string; date: string; note: string | null; next: string; days: number; years: number };
const post = (url: string, body: unknown) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export default function Us() {
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [mood, setMood] = useState("");
  const [busy, setBusy] = useState(false);
  const [wish, setWish] = useState<Wish[]>([]);
  const [w, setW] = useState({ name: "", link: "", price: "" });
  const [anns, setAnns] = useState<Ann[]>([]);
  const [a, setA] = useState({ name: "", date: "" });

  const loadWish = () => fetch("/api/wishlist").then((r) => r.json()).then(setWish);
  const loadAnns = () => fetch("/api/anniversaries").then((r) => r.json()).then(setAnns);
  useEffect(() => {
    loadWish(); loadAnns();
    fetch("/api/dates").then((r) => r.json()).then((j) => j?.ideas && setIdeas(j.ideas));
  }, []);

  async function getIdeas() {
    setBusy(true);
    try { const j = await (await post("/api/dates", { mood })).json(); if (j.ideas) setIdeas(j.ideas); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <h1 className="title">Us 💕</h1>

      <section className="card space-y-2">
        <b>Special dates</b>
        {anns.map((x) => (
          <div key={x.id} className="flex items-center justify-between text-sm">
            <span>{x.name} <span className="text-muted">· {new Date(x.next).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}{x.years > 0 ? ` · ${x.years} yrs` : ""}</span></span>
            <span className="flex items-center gap-2"><span className="chip chip-on">{x.days === 0 ? "today!" : `${x.days}d`}</span>
              <button className="text-xs text-muted" onClick={async () => { await fetch(`/api/anniversaries?id=${x.id}`, { method: "DELETE" }); loadAnns(); }}>✕</button></span>
          </div>
        ))}
        <div className="flex gap-2">
          <input className="input" placeholder="e.g. Our anniversary" value={a.name} onChange={(e) => setA({ ...a, name: e.target.value })} />
          <input className="input w-40" type="date" value={a.date} onChange={(e) => setA({ ...a, date: e.target.value })} />
        </div>
        <button className="btn-ghost" disabled={!a.name || !a.date} onClick={async () => { await post("/api/anniversaries", a); setA({ name: "", date: "" }); loadAnns(); }}>Add date</button>
        <p className="text-[11px] text-muted">Reminders a week before, the day before, and on the day.</p>
      </section>

      <section className="card space-y-2">
        <b>Date ideas</b>
        <div className="flex gap-2">
          <input className="input" placeholder="Mood (cozy, adventurous, fancy…)" value={mood} onChange={(e) => setMood(e.target.value)} />
          <button className="btn shrink-0" disabled={busy} onClick={getIdeas}>{busy ? "…" : "Ideas"}</button>
        </div>
        {ideas.map((i, k) => (
          <div key={k} className="rounded-2xl border border-line p-3 text-sm">
            <b>{i.title}</b>
            <p className="text-muted">📍 {i.where} · 💶 {i.cost} · 🕒 {i.when}</p>
            <p>{i.why_cute}</p>
          </div>
        ))}
      </section>

      <section className="card space-y-2">
        <b>Wishlist 🎁</b>
        <p className="text-[11px] text-muted">Things you&apos;d love - he can peek here 👀</p>
        {wish.map((x) => (
          <div key={x.id} className="flex items-center justify-between gap-2 text-sm">
            <label className="flex min-w-0 items-center gap-2">
              <input type="checkbox" checked={!!x.done} onChange={async () => { await post("/api/wishlist", { id: x.id, done: !x.done }); loadWish(); }} />
              <span className={`truncate ${x.done ? "text-muted line-through" : ""}`}>{x.link ? <a href={x.link} target="_blank" rel="noreferrer" className="underline">{x.name}</a> : x.name}</span>
            </label>
            <span className="flex shrink-0 items-center gap-2 text-muted">{x.price ? `€${x.price}` : ""}<button className="text-xs" onClick={async () => { await fetch(`/api/wishlist?id=${x.id}`, { method: "DELETE" }); loadWish(); }}>✕</button></span>
          </div>
        ))}
        <input className="input" placeholder="What do you wish for?" value={w.name} onChange={(e) => setW({ ...w, name: e.target.value })} />
        <div className="flex gap-2">
          <input className="input" placeholder="Link (optional)" value={w.link} onChange={(e) => setW({ ...w, link: e.target.value })} />
          <input className="input w-24" inputMode="decimal" placeholder="€" value={w.price} onChange={(e) => setW({ ...w, price: e.target.value })} />
        </div>
        <button className="btn-ghost" disabled={!w.name} onClick={async () => { await post("/api/wishlist", w); setW({ name: "", link: "", price: "" }); loadWish(); }}>Add wish</button>
      </section>
    </div>
  );
}
