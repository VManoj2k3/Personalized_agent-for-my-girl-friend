"use client";
import { useCallback, useEffect, useState } from "react";

type Stats = {
  month: string; stories_posted_days: number; gym_sessions: number; gym_minutes: number; longest_gym_day_streak: number;
  skincare_sessions: number; spent_eur: number; top_spending: { category: string; total: number }[];
  budgets: { category: string; monthly: number; spent: number }[]; outfits_logged: number; new_clothes: number; memories_added: number;
  followers_start: number | null; followers_end: number | null;
};

export default function Report() {
  const [month, setMonth] = useState(() => new Date().toLocaleDateString("en-CA").slice(0, 7));
  const [data, setData] = useState<{ stats: Stats; summary: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setBusy(true);
    try { setData(await (await fetch(`/api/report?month=${month}`)).json()); } finally { setBusy(false); }
  }, [month]);
  useEffect(() => { load(); }, [load]);
  const s = data?.stats;
  const growth = s && s.followers_start != null && s.followers_end != null ? s.followers_end - s.followers_start : null;
  const Tile = ({ label, value, sub }: { label: string; value: string | number; sub?: string }) => (
    <div className="card"><p className="text-xs text-muted">{label}</p><p className="font-serif text-2xl">{value}</p>{sub && <p className="text-[11px] text-muted">{sub}</p>}</div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="title">Glow-up report</h1>
        <input type="month" className="input w-auto" value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>
      {busy && <p className="text-sm text-muted animate-pulse">Adding up your month…</p>}
      {data?.summary && <div className="card bg-accent-soft text-sm leading-relaxed">{data.summary}</div>}
      {s && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Tile label="Story days" value={s.stories_posted_days} sub="days with a story" />
            <Tile label="Followers" value={s.followers_end ?? "—"} sub={growth != null ? `${growth >= 0 ? "+" : ""}${growth} this month` : "connect Instagram"} />
            <Tile label="Gym sessions" value={s.gym_sessions} sub={`${s.gym_minutes} min · best streak ${s.longest_gym_day_streak}d`} />
            <Tile label="Skincare sessions" value={s.skincare_sessions} />
            <Tile label="Spent" value={`€${s.spent_eur.toFixed(0)}`} sub={s.top_spending.map((t) => t.category.replace("_", " ")).join(", ")} />
            <Tile label="Outfits logged" value={s.outfits_logged} sub={`${s.new_clothes} new clothes`} />
          </div>
          {s.budgets.length > 0 && (
            <div className="card space-y-1 text-sm">
              <b>Budgets</b>
              {s.budgets.map((b) => <p key={b.category}>{b.spent <= b.monthly ? "✅" : "⚠️"} {b.category.replace("_", " ")}: €{b.spent.toFixed(0)} of €{b.monthly}</p>)}
            </div>
          )}
          <p className="text-xs text-muted">{s.memories_added} new memories in the jar 🫙</p>
        </>
      )}
    </div>
  );
}
