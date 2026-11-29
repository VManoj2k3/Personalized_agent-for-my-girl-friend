"use client";
import { useState } from "react";
import StoryCanvas from "@/components/StoryCanvas";
import { usePresets } from "@/lib/usePresets";
import type { Layout, Format } from "@/lib/storyRender";

type Style = {
  preset: string; layout: Layout; overlay_text: string; caption: string; caption_style: string; caption_b: string; caption_b_style: string;
  hashtags: string[]; music_idea: string; pose_or_reshoot_tip: string; why: string;
};
type Caps = { captions: { vibe: string; text: string }[]; music: string[]; sticker_ideas: string[] };
type Mode = Format | "captions";

const tagsOf = (h: string[]) => h.map((x) => (x.startsWith("#") ? x : "#" + x)).join(" ");

export default function Studio() {
  const [mode, setMode] = useState<Mode>("story");
  const [src, setSrc] = useState<string>();
  const [style, setStyle] = useState<Style>();
  const [caps, setCaps] = useState<Caps>();
  const [preset, setPreset] = useState("warm_film");
  const [layout, setLayout] = useState<Layout>("full");
  const [text, setText] = useState("");
  const [wish, setWish] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [used, setUsed] = useState<string>("");
  const presets = usePresets();
  const format: Format = mode === "post" ? "post" : "story";

  async function onPick(f: File) {
    setSrc(URL.createObjectURL(f));
    setStyle(undefined); setCaps(undefined); setUsed(""); setErr("");
    setBusy(true);
    const fd = new FormData();
    fd.append("image", f);
    try {
      if (mode === "captions") {
        // Quick mode: just short story captions for her photo.
        if (wish) fd.append("vibe", wish);
        const r = await fetch("/api/captions/story", { method: "POST", body: fd });
        const j = await r.json();
        if (r.ok) setCaps(j); else setErr(j.error);
        return;
      }
      fd.append("mode", format);
      if (wish) fd.append("wish", wish);
      const j = await (await fetch("/api/story/style", { method: "POST", body: fd })).json();
      if (j.style) {
        setStyle(j.style);
        setPreset(j.style.preset);
        setLayout(format === "post" && j.style.layout === "polaroid" ? "full" : j.style.layout);
        setText(j.style.overlay_text);
      } else setErr(j.error || "Styling failed");
    } finally {
      setBusy(false);
    }
  }

  // A/B: remember which caption style she used, to compare likes later.
  async function chooseCaption(styleName: string, caption: string) {
    await navigator.clipboard.writeText(`${caption}\n\n${style ? tagsOf(style.hashtags) : ""}`).catch(() => {});
    await fetch("/api/captions/log", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ style: styleName, text: caption }) });
    setUsed(styleName);
  }

  return (
    <div className="space-y-4">
      <h1 className="title">Story & Post Studio</h1>
      <p className="text-xs text-muted">★ looks are learned from your inspiration in More → Style reference.</p>
      <div className="flex gap-2 overflow-x-auto">
        {([["story", "Story 9:16"], ["post", "Feed post 4:5"], ["captions", "Just captions ✍️"]] as [Mode, string][]).map(([m, label]) => (
          <button key={m} className={`chip ${mode === m ? "chip-on" : ""}`} onClick={() => { setMode(m); setStyle(undefined); setCaps(undefined); }}>{label}</button>
        ))}
      </div>
      <input className="input" placeholder={mode === "captions" ? "Optional: vibe (funny, soft, for him…)" : "Optional: what vibe? (e.g. cozy cafe, festive, gym glow)"} value={wish} onChange={(e) => setWish(e.target.value)} />
      <label className="card flex cursor-pointer flex-col items-center gap-2 border-dashed py-8">
        {mode === "captions" && src ? <img src={src} alt="" className="max-h-56 rounded-2xl" /> : <span className="text-4xl">📷</span>}
        <span className="text-sm text-muted">{mode === "captions" ? "Upload a photo - I'll write story captions" : src ? "Pick another raw photo" : "Drop a raw photo - I'll make it Pinterest-pretty"}</span>
        <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onPick(e.target.files[0])} />
      </label>

      {busy && <p className="text-sm text-muted animate-pulse">{mode === "captions" ? "Writing captions…" : "Styling it like your favourite creator… ✨"}</p>}
      {err && <p className="text-sm text-accent">{err}</p>}

      {caps && (
        <div className="space-y-2">
          {caps.captions.map((c, i) => (
            <button key={i} className="card flex w-full items-center justify-between gap-3 text-left" onClick={() => navigator.clipboard.writeText(c.text)}>
              <span><span className="chip mr-2">{c.vibe}</span><span className="text-sm">{c.text}</span></span>
              <span className="text-xs text-muted">copy</span>
            </button>
          ))}
          <div className="card space-y-1 text-sm">
            <p>🎵 {caps.music.join(" · ")}</p>
            {caps.sticker_ideas.map((s, i) => <p key={i}>💬 {s}</p>)}
          </div>
        </div>
      )}

      {src && mode !== "captions" && (
        <>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {presets.map((p) => (
              <button key={p.id} className={`chip ${preset === p.id ? "chip-on" : ""}`} onClick={() => setPreset(p.id)}>{p.label}</button>
            ))}
          </div>
          <div className="flex gap-2">
            {(["full", "framed", "polaroid"] as Layout[]).filter((l) => format === "story" || l !== "polaroid").map((l) => (
              <button key={l} className={`chip ${layout === l ? "chip-on" : ""}`} onClick={() => setLayout(l)}>{l}</button>
            ))}
          </div>
          <input className="input" placeholder="Overlay text (optional)" value={text} onChange={(e) => setText(e.target.value)} />
          <StoryCanvas src={src} preset={preset} layout={layout} text={text} format={format} />
        </>
      )}

      {style && mode !== "captions" && (
        <div className="card space-y-3 text-sm">
          <p className="text-muted">{style.why}</p>
          <b>Pick a caption</b>
          {([[style.caption_style, style.caption], [style.caption_b_style, style.caption_b]] as [string, string][]).map(([s, c], i) => (
            <div key={i} className={`rounded-2xl border p-3 ${used === s ? "border-accent bg-accent-soft" : "border-line"}`}>
              <p className="mb-1 text-[11px] uppercase tracking-wider text-muted">{i === 0 ? "A" : "B"} · {s.replace("_", " ")}</p>
              <p>{c}</p>
              <button className="btn-ghost mt-2" onClick={() => chooseCaption(s, c)}>{used === s ? "Copied ✓ - I'll track its likes" : "I'll use this (copy)"}</button>
            </div>
          ))}
          <p className="text-accent">{tagsOf(style.hashtags)}</p>
          <p><b>Music:</b> {style.music_idea}</p>
          <p><b>Next shot tip:</b> {style.pose_or_reshoot_tip}</p>
        </div>
      )}
    </div>
  );
}
