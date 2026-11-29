"use client";
import { useCallback, useEffect, useState } from "react";

type Ev = { id?: number; title: string; start: string; end?: string | null; category: string; notes?: string | null };
const CATS = ["class", "exam", "deadline", "gym", "social", "date", "work", "other"];
const COLOR: Record<string, string> = { class: "bg-sky-200", exam: "bg-red-200", deadline: "bg-orange-200", gym: "bg-emerald-200", social: "bg-violet-200", date: "bg-pink-200", work: "bg-amber-200", other: "bg-stone-200" };

const ymd = (d: Date) => d.toLocaleDateString("en-CA");
function weekStart(d: Date) {
  const x = new Date(d);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

export default function Calendar() {
  const [start, setStart] = useState(() => weekStart(new Date()));
  const [events, setEvents] = useState<Ev[]>([]);
  const [edit, setEdit] = useState<Ev | null>(null);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return d; });

  const load = useCallback(() => {
    fetch(`/api/events?from=${ymd(days[0])}&to=${ymd(days[6])}`).then((r) => r.json()).then(setEvents);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start]);
  useEffect(load, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(edit) });
    setEdit(null);
    load();
  }
  async function del(id: number) {
    await fetch(`/api/events?id=${id}`, { method: "DELETE" });
    setEdit(null);
    load();
  }
  const shift = (n: number) => { const d = new Date(start); d.setDate(d.getDate() + n * 7); setStart(d); };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="title">This week</h1>
        <div className="flex gap-1">
          <button className="btn-ghost" onClick={() => shift(-1)}>‹</button>
          <button className="btn-ghost" onClick={() => setStart(weekStart(new Date()))}>Today</button>
          <button className="btn-ghost" onClick={() => shift(1)}>›</button>
        </div>
      </div>
      <p className="text-xs text-muted">Add classes, exams and work shifts here (or tell the chat “shift Tue 14-20”), then <a href="/week" className="underline">plan my week ✨</a></p>
      {days.map((d) => {
        const list = events.filter((e) => e.start.slice(0, 10) === ymd(d));
        const isToday = ymd(d) === ymd(new Date());
        return (
          <div key={ymd(d)} className={`card ${isToday ? "border-accent" : ""}`}>
            <div className="flex items-center justify-between">
              <b className="text-sm">{d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" })}</b>
              <button className="text-accent text-sm" onClick={() => setEdit({ title: "", start: `${ymd(d)}T10:00`, category: "other" })}>＋</button>
            </div>
            {list.length === 0 && <p className="text-xs text-muted mt-1">Free day ☁️</p>}
            {list.map((e) => (
              <button key={e.id} onClick={() => setEdit(e)} className={`mt-2 flex w-full gap-2 rounded-xl px-3 py-2 text-left text-sm text-stone-800 ${COLOR[e.category] ?? COLOR.other}`}>
                <span className="font-mono text-xs">{e.start.slice(11, 16)}</span>
                <span>{e.title}</span>
              </button>
            ))}
          </div>
        );
      })}

      {edit && (
        <div className="fixed inset-0 z-30 flex items-end bg-black/30" onClick={() => setEdit(null)}>
          <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="card w-full max-w-xl mx-auto rounded-b-none space-y-2 pb-10">
            <input className="input" placeholder="Title" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} required />
            <div className="flex gap-2">
              <input className="input" type="datetime-local" value={edit.start} onChange={(e) => setEdit({ ...edit, start: e.target.value })} required />
              <input className="input" type="datetime-local" value={edit.end ?? ""} onChange={(e) => setEdit({ ...edit, end: e.target.value })} />
            </div>
            <div className="flex gap-2 flex-wrap">
              {CATS.map((c) => <button type="button" key={c} className={`chip ${edit.category === c ? "chip-on" : ""}`} onClick={() => setEdit({ ...edit, category: c })}>{c}</button>)}
            </div>
            <input className="input" placeholder="Notes" value={edit.notes ?? ""} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} />
            <div className="flex gap-2">
              <button className="btn flex-1">Save</button>
              {edit.id && <button type="button" className="btn-ghost" onClick={() => del(edit.id!)}>Delete</button>}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
