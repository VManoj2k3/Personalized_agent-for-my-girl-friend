"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import TryOnComposer, { type TryOnData } from "@/components/TryOnComposer";
import { removeBackground } from "@/lib/cutout";

type Box = { x: number; y: number; w: number; h: number };
type Item = { id: number; file: string; cutout: string | null; box: string | null; name: string; type: string; colors: string; style: string; season: string; favorite: number; price: number | null; brand: string | null; wear_count: number; last_worn: string | null };
const boxOf = (i: Item): Box | null => { try { return i.box ? JSON.parse(i.box) : null; } catch { return null; } };

/** An item's picture: clean cut-out if there is one, else its crop from a multi-item photo, else the photo. */
function ItemImg({ item, className = "" }: { item: Item; className?: string }) {
  const b = boxOf(item);
  if (!item.cutout && b && (b.w < 0.98 || b.h < 0.98)) {
    const px = b.w >= 1 ? 0 : (b.x / (1 - b.w)) * 100, py = b.h >= 1 ? 0 : (b.y / (1 - b.h)) * 100;
    return <div role="img" aria-label={item.name} className={`bg-white bg-no-repeat ${className}`} style={{ backgroundImage: `url(/api/files/${item.file})`, backgroundSize: `${100 / b.w}% ${100 / b.h}%`, backgroundPosition: `${px}% ${py}%` }} />;
  }
  return <img src={`/api/files/${item.cutout || item.file}`} alt={item.name} className={`bg-white ${item.cutout ? "object-contain" : "object-cover"} ${className}`} />;
}
type Outfit = { id: number; name: string; item_ids: number[]; occasion: string | null };
type CalEntry = { id: number; date: string; item_ids: number[]; note: string | null; worn: number };
type Suggest = { outfits: { item_ids: number[]; title: string; why: string; styling_tip: string }[]; message: string };
type Weather = { date: string; max_c: number; min_c: number; rain_chance: number; summary: string };
type Gaps = { summary: string; missing_pieces: { item: string; why: string; new_outfits: number; approx_eur: number; where: string }[]; underused: string[] };

const TABS = ["Today", "Closet", "Build", "Calendar", "Insights"] as const;
const TYPES = ["all", "top", "bottom", "dress", "saree", "kurta", "outerwear", "shoes", "bag", "accessory", "gymwear", "nightwear"];
const MOODS = ["😌 chill", "🥰 cute", "🔥 slay", "😴 lazy", "🎉 party", "🪔 traditional"];
const ymd = (d: Date) => d.toLocaleDateString("en-CA");
const post = (url: string, body: unknown, method = "POST") => fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** Flat-lay board of items (the "outfit card"). */
function Board({ items, size = "md" }: { items: Item[]; size?: "sm" | "md" }) {
  const h = size === "sm" ? "h-16" : "h-28";
  return (
    <div className="grid grid-cols-3 gap-1 rounded-xl bg-white p-2">
      {items.map((i) => (
        <ItemImg key={i.id} item={i} className={`${h} w-full rounded-lg`} />
      ))}
    </div>
  );
}

/** "Preview on me": her own full-body photo with these clothes laid on it. */
function TryOn({ ids }: { ids: number[] }) {
  const [s, setS] = useState<{ busy?: boolean; data?: TryOnData; file?: string; skipped?: string[]; note?: string; error?: string }>({});
  async function run(mode: "auto" | "collage") {
    setS({ busy: true });
    const r = await post("/api/tryon", { item_ids: ids, mode });
    const j = await r.json();
    if (!r.ok) return setS({ error: j.error });
    if (j.file) return setS({ file: j.file, skipped: j.skipped, note: j.used?.length ? `Made with ${j.used.join(", ")}${j.used.some((u: string) => u.includes("Leffa")) ? "" : " - the backup model, can have glitches; add a free Hugging Face token for the better one"}.` : "" });
    setS({ data: j, note: j.fallback_reason ? `Realistic preview unavailable (${j.fallback_reason}) - showing the photo collage instead.` : "" });
  }
  return (
    <div className="space-y-2">
      <button className="btn-ghost" disabled={s.busy || !ids.length} onClick={() => run("auto")}>
        {s.busy ? "Dressing you up… (up to 1-2 min)" : "👀 Preview on me"}
      </button>
      {s.note && <p className="text-xs text-muted">{s.note}</p>}
      {s.data && <TryOnComposer data={s.data} onClose={() => setS({})} />}
      {s.file && (
        <div className="space-y-1">
          <img src={`/api/files/${s.file}`} alt="try-on preview" className="w-full rounded-xl" />
          {s.skipped && s.skipped.length > 0 && <p className="text-xs text-muted">Not shown (the try-on model only does clothes, not {s.skipped.join(", ")}).</p>}
          <div className="flex gap-3 text-xs">
            <a className="text-accent" href={`/api/files/${s.file}`} download>Save</a>
            <button className="text-muted underline" onClick={() => run("collage")}>Adjustable collage instead</button>
          </div>
        </div>
      )}
      {s.error && <p className="text-xs text-accent">{s.error}</p>}
    </div>
  );
}

export default function Wardrobe() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Today");
  const [items, setItems] = useState<Item[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [weather, setWeather] = useState<Weather[]>([]);
  const [msg, setMsg] = useState("");

  const load = useCallback(() => {
    fetch("/api/wardrobe").then((r) => r.json()).then(setItems);
    fetch("/api/outfits").then((r) => r.json()).then(setOutfits);
  }, []);
  useEffect(() => {
    load();
    fetch("/api/weather").then((r) => r.json()).then(setWeather);
  }, [load]);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const pickItems = (ids: number[]) => ids.map((id) => byId.get(id)).filter((x): x is Item => !!x);

  async function wear(ids: number[], date = ymd(new Date())) {
    await post("/api/outfit-calendar", { date, item_ids: ids, worn: true });
    setMsg("Logged as worn today ✨");
    load();
  }
  async function saveOutfit(ids: number[], name: string) {
    await post("/api/outfits", { name, item_ids: ids });
    setMsg("Outfit saved 💾");
    load();
  }

  return (
    <div className="space-y-4">
      <h1 className="title">Wardrobe</h1>
      <div className="flex gap-1 overflow-x-auto">
        {TABS.map((t) => <button key={t} className={`chip ${tab === t ? "chip-on" : ""}`} onClick={() => { setTab(t); setMsg(""); }}>{t}</button>)}
      </div>
      {msg && <p className="text-sm text-muted">{msg}</p>}
      {tab === "Today" && <Today items={items} pickItems={pickItems} weather={weather} wear={wear} saveOutfit={saveOutfit} />}
      {tab === "Closet" && <Closet items={items} reload={load} />}
      {tab === "Build" && <Build items={items} outfits={outfits} pickItems={pickItems} saveOutfit={saveOutfit} wear={wear} reload={load} />}
      {tab === "Calendar" && <Calendar outfits={outfits} pickItems={pickItems} weather={weather} reload={load} />}
      {tab === "Insights" && <Insights items={items} />}
    </div>
  );
}

function Today({ items, pickItems, weather, wear, saveOutfit }: { items: Item[]; pickItems: (ids: number[]) => Item[]; weather: Weather[]; wear: (ids: number[]) => void; saveOutfit: (ids: number[], name: string) => void }) {
  const [occasion, setOccasion] = useState("");
  const [mood, setMood] = useState("");
  const [res, setRes] = useState<Suggest>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const w = weather.find((d) => d.date === ymd(new Date()));

  async function suggest() {
    setBusy(true);
    setErr("");
    setRes(undefined);
    try {
      const r = await post("/api/wardrobe/suggest", { occasion, mood });
      const j = await r.json();
      if (r.ok) setRes(j); else setErr(j.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {w && (
        <div className="card flex items-center justify-between text-sm">
          <span>Regensburg today: <b>{w.min_c}°–{w.max_c}°C</b>, {w.summary}</span>
          <span>{w.rain_chance >= 50 ? "☔" : w.max_c <= 5 ? "🧣" : w.max_c >= 22 ? "☀️" : "🌤️"}</span>
        </div>
      )}
      <div className="card space-y-2">
        <b className="text-sm">What should I wear today?</b>
        <input className="input" placeholder="Occasion (or leave empty - I'll check your calendar)" value={occasion} onChange={(e) => setOccasion(e.target.value)} />
        <div className="flex flex-wrap gap-1">{MOODS.map((m) => <button key={m} className={`chip ${mood === m ? "chip-on" : ""}`} onClick={() => setMood(m)}>{m}</button>)}</div>
        <button className="btn w-full" onClick={suggest} disabled={busy || items.length === 0}>{busy ? "Styling you…" : "Style me ✨"}</button>
        {items.length === 0 && <p className="text-xs text-muted">Add clothes in the Closet tab first.</p>}
        {err && <p className="text-xs text-accent">{err}</p>}
      </div>
      {res?.outfits && (
        <>
          <p className="text-sm">{res.message}</p>
          {res.outfits.map((o, i) => (
            <div key={i} className="card space-y-2">
              <b>{o.title}</b>
              <Board items={pickItems(o.item_ids)} />
              <p className="text-sm text-muted">{o.why}</p>
              <p className="text-sm">💡 {o.styling_tip}</p>
              <div className="flex flex-wrap items-start gap-2">
                <button className="btn" onClick={() => wear(o.item_ids)}>Wearing this today</button>
                <button className="btn-ghost" onClick={() => saveOutfit(o.item_ids, o.title)}>Save</button>
                <TryOn ids={o.item_ids} />
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

type Section = { key: string; label: string; icon: string; match: (i: Item) => boolean };
const TYPE_SECTIONS: Section[] = [
  { key: "tops", label: "Tops", icon: "👚", match: (i) => i.type === "top" },
  { key: "bottoms", label: "Pants & skirts", icon: "👖", match: (i) => i.type === "bottom" },
  { key: "dresses", label: "Dresses", icon: "👗", match: (i) => i.type === "dress" },
  { key: "ethnic", label: "Sarees & kurtas", icon: "🥻", match: (i) => i.type === "saree" || i.type === "kurta" },
  { key: "outer", label: "Jackets & coats", icon: "🧥", match: (i) => i.type === "outerwear" },
  { key: "shoes", label: "Shoes", icon: "👟", match: (i) => i.type === "shoes" },
  { key: "bags", label: "Bags & accessories", icon: "👜", match: (i) => i.type === "bag" || i.type === "accessory" },
  { key: "gymtype", label: "Gym wear", icon: "🏋️‍♀️", match: (i) => i.type === "gymwear" },
  { key: "night", label: "Nightwear", icon: "🌙", match: (i) => i.type === "nightwear" },
];
const OCCASION_SECTIONS: Section[] = [
  { key: "casual", label: "Casual / uni", icon: "☕", match: (i) => i.style === "casual" },
  { key: "gym", label: "Gym", icon: "🏋️‍♀️", match: (i) => i.style === "gym" || i.type === "gymwear" },
  { key: "party", label: "Party", icon: "🎉", match: (i) => i.style === "party" },
  { key: "trad", label: "Traditional / festive", icon: "🪔", match: (i) => i.style === "ethnic" },
  { key: "formal", label: "Formal / work", icon: "💼", match: (i) => i.style === "formal" },
  { key: "lounge", label: "Lounge / home", icon: "🛋️", match: (i) => i.style === "lounge" },
];
const STYLES = ["casual", "gym", "party", "ethnic", "formal", "lounge"];

function Closet({ items, reload }: { items: Item[]; reload: () => void }) {
  const [view, setView] = useState<"type" | "occasion">("type");
  const [section, setSection] = useState<Section | null>(null);
  const [favOnly, setFavOnly] = useState(false);
  const [q, setQ] = useState("");
  const [uploading, setUploading] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [open, setOpen] = useState<Item | null>(null);
  const [me, setMe] = useState<{ id: number; file: string }[]>([]);
  const loadMe = () => fetch("/api/me-photos").then((r) => r.json()).then(setMe);
  useEffect(() => { loadMe(); }, []);
  const [ig, setIg] = useState<{ open: boolean; photos: { id: string; url: string }[]; msg: string }>({ open: false, photos: [], msg: "" });
  async function openIg() {
    setIg({ open: true, photos: [], msg: "Loading your Instagram photos…" });
    const j = await (await fetch("/api/me-photos/instagram")).json();
    setIg({ open: true, photos: j.photos ?? [], msg: !j.connected ? "Connect Instagram first (see Settings)." : j.error ? j.error : j.photos?.length ? "Tap a clear, front-facing, full-body photo:" : "No photos found." });
  }

  async function upload(files: FileList) {
    const list = Array.from(files);
    setUploading(list.length);
    setErrors([]);
    // 3 at a time: each photo is tagged by the AI (type, colour, occasion, season).
    for (let k = 0; k < list.length; k += 3) {
      await Promise.all(
        list.slice(k, k + 3).map(async (f) => {
          const fd = new FormData();
          fd.append("image", f);
          const r = await fetch("/api/wardrobe", { method: "POST", body: fd });
          if (!r.ok) { const j = await r.json().catch(() => ({})); setErrors((e) => [...e, `${f.name}: ${j.error ?? "failed"}`]); }
          setUploading((n) => n - 1);
        }),
      );
      reload();
    }
  }
  const matchesSearch = (i: Item) => (!favOnly || i.favorite) && (!q || `${i.name} ${i.colors} ${i.brand ?? ""} ${i.type} ${i.style}`.toLowerCase().includes(q.toLowerCase()));
  const pool = items.filter(matchesSearch);
  const sections = view === "type" ? TYPE_SECTIONS : OCCASION_SECTIONS;
  const tile = (i: Item, small = false) => (
    <button key={i.id} className={`relative shrink-0 text-left ${small ? "w-24" : ""}`} onClick={() => setOpen(i)}>
      <ItemImg item={i} className="aspect-[3/4] w-full rounded-xl" />
      {i.favorite ? <span className="absolute right-1 top-1 text-sm">♥</span> : null}
      <p className="mt-1 truncate text-[11px]">{i.name}</p>
      <p className="text-[10px] text-muted">worn {i.wear_count}×</p>
    </button>
  );

  return (
    <div className="space-y-3">
      <label className="card flex flex-col items-center justify-center gap-1 border-dashed cursor-pointer text-sm text-muted">
        <span>＋ Add clothes (select many photos at once)</span>
        <span className="text-center text-[11px]">One item per photo works best · lay it flat or hang it · plain background: light clothes on a dark sheet, dark clothes on a light one · a whole outfit in one photo also works</span>
        <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => e.target.files && upload(e.target.files)} />
      </label>
      {uploading > 0 && <p className="text-sm text-muted animate-pulse">Tagging {uploading} item(s)…</p>}
      {errors.map((e, i) => <p key={i} className="text-xs text-accent">{e}</p>)}
      <input className="input" placeholder="Search (e.g. black, kurta, H&M)" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="flex gap-1">
        <button className={`chip ${view === "type" ? "chip-on" : ""}`} onClick={() => { setView("type"); setSection(null); }}>By type</button>
        <button className={`chip ${view === "occasion" ? "chip-on" : ""}`} onClick={() => { setView("occasion"); setSection(null); }}>By occasion</button>
        <button className={`chip ${favOnly ? "chip-on" : ""}`} onClick={() => setFavOnly(!favOnly)}>♥ favourites</button>
      </div>

      {section ? (
        // One section opened: full grid.
        <div className="space-y-2">
          <button className="text-sm text-accent" onClick={() => setSection(null)}>‹ All sections</button>
          <b className="block">{section.icon} {section.label} ({pool.filter(section.match).length})</b>
          <div className="grid grid-cols-3 gap-2">{pool.filter(section.match).map((i) => tile(i))}</div>
          {pool.filter(section.match).length === 0 && <p className="text-sm text-muted">Nothing here yet - add some, I&apos;ll sort them automatically.</p>}
        </div>
      ) : (
        // Overview: one row per section.
        <div className="space-y-3">
          <p className="text-xs text-muted">{items.length} items · uploads are sorted into sections automatically. Tap an item to fix its type or occasion.</p>
          {sections.map((s) => {
            const list = pool.filter(s.match);
            return (
              <div key={s.key} className="card space-y-2">
                <button className="flex w-full items-center justify-between" onClick={() => setSection(s)}>
                  <b className="text-sm">{s.icon} {s.label} <span className="font-normal text-muted">({list.length})</span></b>
                  <span className="text-xs text-accent">{list.length ? "See all ›" : ""}</span>
                </button>
                {list.length ? <div className="flex gap-2 overflow-x-auto pb-1">{list.slice(0, 10).map((i) => tile(i, true))}</div> : <p className="text-xs text-muted">Empty</p>}
              </div>
            );
          })}
          {(() => {
            const unsorted = pool.filter((i) => !sections.some((s) => s.match(i)));
            return unsorted.length ? (
              <div className="card space-y-2"><b className="text-sm">Other ({unsorted.length})</b><div className="flex gap-2 overflow-x-auto">{unsorted.map((i) => tile(i, true))}</div></div>
            ) : null;
          })()}
        </div>
      )}

      <div className="card space-y-2">
        <b className="text-sm">My photos (for try-on)</b>
        <p className="text-xs text-muted">1–2 clear full-body photos, plain background, good light. The newest one is used.</p>
        <div className="flex gap-2 overflow-x-auto">
          {me.map((p) => (
            <div key={p.id} className="relative shrink-0">
              <img src={`/api/files/${p.file}`} alt="" className="h-28 w-20 rounded-lg object-cover" />
              <button className="absolute right-0.5 top-0.5 rounded-full bg-black/50 px-1 text-[10px] text-white" onClick={async () => { await fetch(`/api/me-photos?id=${p.id}`, { method: "DELETE" }); loadMe(); }}>✕</button>
            </div>
          ))}
          <label className="flex h-28 w-20 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-dashed border-line text-2xl text-muted">＋
            <input type="file" accept="image/*" className="hidden" onChange={async (e) => { if (!e.target.files?.[0]) return; const fd = new FormData(); fd.append("image", e.target.files[0]); await fetch("/api/me-photos", { method: "POST", body: fd }); loadMe(); }} />
          </label>
        </div>
        <button className="text-xs text-accent" onClick={openIg}>📷 Pick from my Instagram</button>
        {ig.open && (
          <div className="space-y-1">
            <p className="text-xs text-muted">{ig.msg}</p>
            <div className="grid grid-cols-4 gap-1">
              {ig.photos.map((p) => (
                <button key={p.id} onClick={async () => { setIg((s) => ({ ...s, msg: "Saving…" })); await post("/api/me-photos/instagram", { id: p.id }); setIg({ open: false, photos: [], msg: "" }); loadMe(); }}>
                  <img src={p.url} alt="" className="aspect-[3/4] w-full rounded object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {open && <ItemSheet item={open} close={() => setOpen(null)} reload={reload} />}
    </div>
  );
}

function ItemSheet({ item, close, reload }: { item: Item; close: () => void; reload: () => void }) {
  const [f, setF] = useState({ name: item.name, brand: item.brand ?? "", price: item.price?.toString() ?? "", type: item.type, style: item.style });
  const [busy, setBusy] = useState("");
  const [cut, setCut] = useState(item.cutout);
  const cpw = item.price && item.wear_count ? (item.price / item.wear_count).toFixed(2) : null;

  async function save(extra: Record<string, unknown> = {}) {
    await post("/api/wardrobe", { id: item.id, name: f.name, brand: f.brand, price: f.price ? Number(f.price) : "", type: f.type, style: f.style, ...extra }, "PATCH");
    reload();
  }
  // Background removal happens on the phone (works best on a plain bed/wall/floor background).
  async function cutout() {
    setBusy("Cleaning photo…");
    try {
      const blob = await removeBackground(`/api/files/${item.file}`, boxOf(item));
      const fd = new FormData();
      fd.append("id", String(item.id));
      fd.append("image", new File([blob], "cutout.png", { type: "image/png" }));
      const r = await fetch("/api/wardrobe/cutout", { method: "POST", body: fd });
      const j = await r.json();
      setBusy(r.ok ? "" : j.error);
      if (r.ok) { setCut(j.cutout); reload(); }
    } catch (e) {
      setBusy((e as Error).message);
    }
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end bg-black/30" onClick={close}>
      <div onClick={(e) => e.stopPropagation()} className="card mx-auto w-full max-w-xl space-y-2 rounded-b-none pb-10">
        <ItemImg item={{ ...item, cutout: cut }} className="mx-auto h-56 w-48 rounded-xl" />
        {cut && <button className="mx-auto block text-xs text-muted underline" onClick={async () => { await post("/api/wardrobe", { id: item.id, cutout: "" }, "PATCH"); setCut(null); reload(); }}>use original photo</button>}
        <p className="text-center text-xs text-muted">
          worn {item.wear_count}× {item.last_worn ? `· last ${item.last_worn}` : "· never logged"} {cpw ? `· €${cpw}/wear` : ""}
        </p>
        <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <div className="flex gap-2">
          <input className="input" placeholder="Brand" value={f.brand} onChange={(e) => setF({ ...f, brand: e.target.value })} />
          <input className="input w-24" inputMode="decimal" placeholder="€ price" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
        </div>
        <div className="flex gap-2">
          <label className="flex-1 text-xs text-muted">Type
            <select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{TYPES.filter((t) => t !== "all").map((t) => <option key={t}>{t}</option>)}</select>
          </label>
          <label className="flex-1 text-xs text-muted">Occasion
            <select className="input" value={f.style} onChange={(e) => setF({ ...f, style: e.target.value })}>{STYLES.map((t) => <option key={t}>{t}</option>)}</select>
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={async () => { await save(); close(); }}>Save</button>
          <button className="btn-ghost" onClick={async () => { await save({ favorite: item.favorite ? 0 : 1 }); close(); }}>{item.favorite ? "♡ Unfavourite" : "♥ Favourite"}</button>
          <button className="btn-ghost" disabled={!!busy} onClick={cutout}>✂️ Clean photo</button>
          <button className="btn-ghost" onClick={async () => { if (confirm("Remove this item?")) { await fetch(`/api/wardrobe?id=${item.id}`, { method: "DELETE" }); reload(); close(); } }}>Delete</button>
        </div>
        {busy && <p className="text-xs text-muted">{busy}</p>}
      </div>
    </div>
  );
}

function Build({ items, outfits, pickItems, saveOutfit, wear, reload }: { items: Item[]; outfits: Outfit[]; pickItems: (ids: number[]) => Item[]; saveOutfit: (ids: number[], name: string) => void; wear: (ids: number[]) => void; reload: () => void }) {
  const [sel, setSel] = useState<number[]>([]);
  const [name, setName] = useState("");
  const [filter, setFilter] = useState("all");
  const toggle = (id: number) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const shown = items.filter((i) => filter === "all" || i.type === filter);

  return (
    <div className="space-y-3">
      <div className="card space-y-2">
        <b className="text-sm">Outfit board</b>
        {sel.length === 0 ? <p className="text-xs text-muted">Tap items below to put them on the board.</p> : <Board items={pickItems(sel)} />}
        <input className="input" placeholder="Outfit name (e.g. Uni Monday, Date night)" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="flex gap-2">
          <button className="btn" disabled={!sel.length} onClick={() => { saveOutfit(sel, name || "My outfit"); setSel([]); setName(""); }}>Save outfit</button>
          <button className="btn-ghost" disabled={!sel.length} onClick={() => wear(sel)}>Wearing it today</button>
          <button className="btn-ghost" disabled={!sel.length} onClick={() => setSel([])}>Clear</button>
        </div>
        {sel.length > 0 && <TryOn ids={sel} />}
      </div>
      <div className="flex gap-1 overflow-x-auto pb-1">{TYPES.map((t) => <button key={t} className={`chip ${filter === t ? "chip-on" : ""}`} onClick={() => setFilter(t)}>{t}</button>)}</div>
      <div className="grid grid-cols-4 gap-2">
        {shown.map((i) => (
          <button key={i.id} onClick={() => toggle(i.id)} className={`rounded-xl ${sel.includes(i.id) ? "ring-2 ring-accent" : ""}`}>
            <ItemImg item={i} className="aspect-square w-full rounded-xl" />
          </button>
        ))}
      </div>
      {outfits.length > 0 && (
        <div className="space-y-2">
          <b className="text-sm">Saved outfits</b>
          {outfits.map((o) => (
            <div key={o.id} className="card space-y-2">
              <div className="flex items-center justify-between"><b className="text-sm">{o.name}</b>
                <button className="text-xs text-muted" onClick={async () => { await fetch(`/api/outfits?id=${o.id}`, { method: "DELETE" }); reload(); }}>✕</button></div>
              <Board items={pickItems(o.item_ids)} size="sm" />
              <div className="flex flex-wrap items-start gap-2">
                <button className="btn-ghost" onClick={() => wear(o.item_ids)}>Wearing it today</button>
                <TryOn ids={o.item_ids} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Calendar({ outfits, pickItems, weather, reload }: { outfits: Outfit[]; pickItems: (ids: number[]) => Item[]; weather: Weather[]; reload: () => void }) {
  const [entries, setEntries] = useState<CalEntry[]>([]);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i - 2); return ymd(d); });
  const load = useCallback(() => { fetch(`/api/outfit-calendar?from=${days[0]}&to=${days[6]}`).then((r) => r.json()).then(setEntries); }, [days[0]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load]);
  const [planFor, setPlanFor] = useState<string | null>(null);

  async function plan(date: string, o: Outfit) {
    await post("/api/outfit-calendar", { date, item_ids: o.item_ids, outfit_id: o.id, note: o.name, worn: false });
    setPlanFor(null);
    load();
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted">Plan outfits ahead, then mark them worn - this powers wear counts and cost per wear.</p>
      {days.map((d) => {
        const list = entries.filter((e) => e.date === d);
        const w = weather.find((x) => x.date === d);
        const isToday = d === ymd(new Date());
        return (
          <div key={d} className={`card space-y-2 ${isToday ? "border-accent" : ""}`}>
            <div className="flex items-center justify-between text-sm">
              <b>{new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</b>
              <span className="text-xs text-muted">{w ? `${w.min_c}°–${w.max_c}° ${w.summary}` : ""}</span>
            </div>
            {list.map((e) => (
              <div key={e.id} className="space-y-1">
                <Board items={pickItems(e.item_ids)} size="sm" />
                <div className="flex items-center justify-between text-xs">
                  <span>{e.note ?? ""} {e.worn ? "· worn ✓" : "· planned"}</span>
                  <span className="flex gap-3">
                    {!e.worn && <button className="text-accent" onClick={async () => { await post("/api/outfit-calendar", { id: e.id, worn: true }, "PATCH"); load(); reload(); }}>Mark worn</button>}
                    <button className="text-muted" onClick={async () => { await fetch(`/api/outfit-calendar?id=${e.id}`, { method: "DELETE" }); load(); reload(); }}>✕</button>
                  </span>
                </div>
              </div>
            ))}
            {planFor === d ? (
              <div className="flex gap-1 overflow-x-auto">
                {outfits.length === 0 && <p className="text-xs text-muted">Save outfits in the Build tab first.</p>}
                {outfits.map((o) => <button key={o.id} className="chip" onClick={() => plan(d, o)}>{o.name}</button>)}
              </div>
            ) : (
              <button className="text-xs text-accent" onClick={() => setPlanFor(d)}>＋ Plan an outfit</button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Insights({ items }: { items: Item[] }) {
  const [gaps, setGaps] = useState<Gaps | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { fetch("/api/wardrobe/gaps").then((r) => r.json()).then(setGaps); }, []);
  const total = items.reduce((a, i) => a + (i.price ?? 0), 0);
  const monthAgo = new Date(); monthAgo.setDate(monthAgo.getDate() - 30);
  const unworn = items.filter((i) => !i.last_worn || new Date(i.last_worn) < monthAgo);
  const most = [...items].sort((a, b) => b.wear_count - a.wear_count).slice(0, 3);
  const byType = Object.entries(items.reduce<Record<string, number>>((m, i) => ((m[i.type] = (m[i.type] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="card"><p className="text-xs text-muted">Items</p><p className="font-serif text-2xl">{items.length}</p></div>
        <div className="card"><p className="text-xs text-muted">Wardrobe value</p><p className="font-serif text-2xl">€{total.toFixed(0)}</p></div>
      </div>
      <div className="card text-sm"><b>By type</b><p className="text-muted">{byType.map(([t, n]) => `${t} ${n}`).join(" · ") || "—"}</p></div>
      <div className="card text-sm space-y-1">
        <b>Most worn</b>
        {most.filter((i) => i.wear_count > 0).map((i) => <p key={i.id}>{i.name} · {i.wear_count}× {i.price ? `· €${(i.price / i.wear_count).toFixed(2)}/wear` : ""}</p>)}
        {most.every((i) => !i.wear_count) && <p className="text-muted">Log outfits as worn to see this.</p>}
      </div>
      <div className="card text-sm space-y-1">
        <b>Not worn in 30+ days ({unworn.length})</b>
        <p className="text-muted">{unworn.slice(0, 12).map((i) => i.name).join(", ") || "Nice - you wear everything!"}</p>
      </div>
      <button className="btn w-full" disabled={busy || items.length < 3} onClick={async () => { setBusy(true); const r = await post("/api/wardrobe/gaps", {}); if (r.ok) setGaps(await r.json()); setBusy(false); }}>
        {busy ? "Analysing your closet…" : "What should I buy next? 🛍️"}
      </button>
      {gaps && (
        <div className="card space-y-2 text-sm">
          <p>{gaps.summary}</p>
          {gaps.missing_pieces.map((m, i) => <p key={i}>• <b>{m.item}</b> (~€{m.approx_eur}, {m.where}) - unlocks ~{m.new_outfits} outfits. <span className="text-muted">{m.why}</span></p>)}
          {gaps.underused.length > 0 && <><b>Wear more</b><ul className="list-disc pl-5">{gaps.underused.map((u, i) => <li key={i}>{u}</li>)}</ul></>}
        </div>
      )}
    </div>
  );
}
