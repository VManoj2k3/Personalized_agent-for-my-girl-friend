"use client";
import { useState } from "react";
import StoryCanvas from "@/components/StoryCanvas";
import { usePresets } from "@/lib/usePresets";
import type { Layout, Format } from "@/lib/storyRender";

type Style = { preset: string; layout: Layout; overlay_text: string; caption: string; hashtags: string[]; music_idea: string; pose_or_reshoot_tip: string; why: string };

export default function Studio() {
  const [format, setFormat] = useState<Format>("story");
  const [src, setSrc] = useState<string>();
  const [style, setStyle] = useState<Style>();
  const [preset, setPreset] = useState("warm_film");
  const [layout, setLayout] = useState<Layout>("full");
  const [text, setText] = useState("");
  const [wish, setWish] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const presets = usePresets();

  async function onPick(f: File) {
    setSrc(URL.createObjectURL(f));
    setStyle(undefined);
    setErr("");
    setBusy(true);
    const fd = new FormData();
    fd.append("image", f);
    fd.append("mode", format);
    if (wish) fd.append("wish", wish);
    try {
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

  return (
    <div className="space-y-4">
      <h1 className="title">Story & Post Studio</h1>
      <p className="text-xs text-muted">★ looks are learned from your inspiration in More → Style reference.</p>
      <div className="flex gap-2">
        {(["story", "post"] as Format[]).map((f) => (
          <button key={f} className={`chip ${format === f ? "chip-on" : ""}`} onClick={() => setFormat(f)}>
            {f === "story" ? "Story 9:16" : "Feed post 4:5"}
          </button>
        ))}
      </div>
      <input className="input" placeholder="Optional: what vibe? (e.g. cozy cafe, festive, gym glow)" value={wish} onChange={(e) => setWish(e.target.value)} />
      <label className="card flex flex-col items-center gap-2 py-8 cursor-pointer border-dashed">
        <span className="text-4xl">📷</span>
        <span className="text-sm text-muted">{src ? "Pick another raw photo" : "Drop a raw photo - I'll make it Pinterest-pretty"}</span>
        <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onPick(e.target.files[0])} />
      </label>

      {busy && <p className="text-sm text-muted animate-pulse">Styling it like your favourite creator… ✨</p>}
      {err && <p className="text-sm text-accent">{err}</p>}

      {src && (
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

      {style && (
        <div className="card space-y-2 text-sm">
          <p className="text-muted">{style.why}</p>
          <p><b>Caption:</b> {style.caption}</p>
          <p className="text-accent">{style.hashtags.map((h) => (h.startsWith("#") ? h : "#" + h)).join(" ")}</p>
          <p><b>Music:</b> {style.music_idea}</p>
          <p><b>Next shot tip:</b> {style.pose_or_reshoot_tip}</p>
          <button className="btn-ghost" onClick={() => navigator.clipboard.writeText(`${style.caption}\n\n${style.hashtags.map((h) => (h.startsWith("#") ? h : "#" + h)).join(" ")}`)}>Copy caption</button>
        </div>
      )}
    </div>
  );
}
