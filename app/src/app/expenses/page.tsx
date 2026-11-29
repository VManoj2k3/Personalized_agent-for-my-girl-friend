"use client";
import { useCallback, useEffect, useState } from "react";

const CATS = ["groceries", "food_out", "shopping", "beauty", "transport", "rent_bills", "gym_health", "travel", "fun", "luna", "other"];
type Data = { month: string; items: { id: number; amount: number; currency: string; category: string; note: string | null; date: string }[]; totals: { category: string; currency: string; total: number }[] };

export default function Expenses() {
  const [month, setMonth] = useState(() => new Date().toLocaleDateString("en-CA").slice(0, 7));
  const [data, setData] = useState<Data>();
  const [form, setForm] = useState({ amount: "", category: "food_out", note: "" });
  const [budgets, setBudgets] = useState<{ category: string; monthly: number; spent: number; pct: number }[]>([]);
  const [bForm, setBForm] = useState({ category: "food_out", monthly: "" });

  const load = useCallback(() => {
    fetch(`/api/expenses?month=${month}`).then((r) => r.json()).then(setData);
    fetch("/api/budgets").then((r) => r.json()).then(setBudgets);
  }, [month]);
  useEffect(load, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/expenses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    setForm({ ...form, amount: "", note: "" });
    load();
  }
  const eur = data?.totals.filter((t) => t.currency === "EUR") ?? [];
  const sum = eur.reduce((a, t) => a + t.total, 0);
  const max = Math.max(1, ...eur.map((t) => t.total));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="title">Expenses</h1>
        <input type="month" className="input w-auto" value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>
      <p className="text-xs text-muted">Or just tell the chat: “spent 18 euro at Rossmann” 🛍️</p>
      <div className="card">
        <p className="text-sm text-muted">Spent this month</p>
        <p className="font-serif text-3xl">€{sum.toFixed(2)}</p>
        <div className="mt-3 space-y-1">
          {eur.map((t) => (
            <div key={t.category} className="text-xs">
              <div className="flex justify-between"><span>{t.category.replace("_", " ")}</span><span>€{t.total.toFixed(2)}</span></div>
              <div className="h-2 rounded bg-line"><div className="h-2 rounded bg-accent" style={{ width: `${(t.total / max) * 100}%` }} /></div>
            </div>
          ))}
          {data?.totals.filter((t) => t.currency !== "EUR").map((t) => <p key={t.category + t.currency} className="text-xs text-muted">{t.category}: {t.total} {t.currency}</p>)}
        </div>
      </div>
      <div className="card space-y-2">
        <b className="text-sm">Monthly budgets</b>
        {budgets.map((b) => (
          <div key={b.category} className="text-xs">
            <div className="flex justify-between"><span>{b.category.replace("_", " ")}</span><span>€{b.spent} / €{b.monthly}</span></div>
            <div className="h-2 rounded bg-line"><div className={`h-2 rounded ${b.pct >= 100 ? "bg-red-400" : b.pct >= 80 ? "bg-amber-400" : "bg-emerald-400"}`} style={{ width: `${Math.min(100, b.pct)}%` }} /></div>
          </div>
        ))}
        <div className="flex gap-2">
          <select className="input" value={bForm.category} onChange={(e) => setBForm({ ...bForm, category: e.target.value })}>{CATS.map((c) => <option key={c} value={c}>{c.replace("_", " ")}</option>)}</select>
          <input className="input w-24" inputMode="decimal" placeholder="€/month" value={bForm.monthly} onChange={(e) => setBForm({ ...bForm, monthly: e.target.value })} />
          <button className="btn-ghost" onClick={async () => { await fetch("/api/budgets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(bForm) }); setBForm({ ...bForm, monthly: "" }); load(); }}>Set</button>
        </div>
        <p className="text-[11px] text-muted">Set 0 to remove. You get a nudge at 80%.</p>
      </div>
      <form onSubmit={add} className="card space-y-2">
        <div className="flex gap-2">
          <input className="input w-28" inputMode="decimal" placeholder="€ amount" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
          <input className="input" placeholder="What for?" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        </div>
        <div className="flex gap-1 overflow-x-auto pb-1">
          {CATS.map((c) => <button type="button" key={c} className={`chip ${form.category === c ? "chip-on" : ""}`} onClick={() => setForm({ ...form, category: c })}>{c.replace("_", " ")}</button>)}
        </div>
        <button className="btn w-full">Add</button>
      </form>
      {data?.items.map((x) => (
        <div key={x.id} className="flex items-center justify-between border-b border-line py-2 text-sm">
          <span><span className="text-muted">{x.date.slice(5)}</span> · {x.note || x.category}</span>
          <span className="flex items-center gap-3">{x.amount.toFixed(2)} {x.currency}
            <button className="text-muted" onClick={async () => { await fetch(`/api/expenses?id=${x.id}`, { method: "DELETE" }); load(); }}>✕</button>
          </span>
        </div>
      ))}
    </div>
  );
}
