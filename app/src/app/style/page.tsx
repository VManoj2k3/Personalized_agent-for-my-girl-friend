"use client";
import { useEffect, useState } from "react";

type Guide = Record<string, string | string[]>;
type Data = { guide: Guide | null; refs: { id: number; file: string; kind: string }[]; presets: { id: string; label: string }[] };

const LABELS: Record<string, string> = {
  summary: "Summary", colour_palette: "Palette", lighting: "Lighting", composition_and_poses: "Composition & poses",
  outfits_and_styling: "Outfits", story_formats: "Story formats", post_formats: "Post formats", caption_voice: "Caption voice",
  hashtag_and_tagging_habits: "Hashtags", grid_consistency_rules: "Grid rules", how_varsha_can_adapt_it: "Make it yours",
};

export default function StylePage() {
  const [data, setData] = useState<Data>();
  const [kind, setKind] = useState<"post" | "story">("post");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const load = () => fetch("/api/style").then((r) => r.json()).then(setData);
  useEffect(() => { load(); }, []);

  async function upload(files: FileList) {
    setBusy("Uploading…");
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append("image", f));
    fd.append("kind", kind);
    await fetch("/api/style", { method: "POST", body: fd });
    setBusy("");
    load();
  }
  async function analyze() {
    setBusy("Studying her style… (about a minute)");
    setErr("");
    const r = await fetch("/api/style/analyze", { method: "POST" });
    const j = await r.json();
    if (!r.ok) setErr(j.error);
    setBusy("");
    load();
  }

  return (
    <div className="space-y-4">
      <h1 className="title">Style reference</h1>
      <p className="text-sm text-muted">
        Screenshot 10–20 of <b>@bhavanachowdaryy</b>&apos;s posts and stories (mix of outdoor, indoor, outfits, text stories) and upload them here.
        I&apos;ll learn her colour grading, poses and caption voice, and turn them into ★ filters used everywhere in the app.
      </p>
      <div className="flex gap-2">
        {(["post", "story"] as const).map((k) => <button key={k} className={`chip ${kind === k ? "chip-on" : ""}`} onClick={() => setKind(k)}>{k} screenshots</button>)}
      </div>
      <label className="card flex items-center justify-center gap-2 border-dashed cursor-pointer text-sm text-muted">
        ＋ Upload {kind} screenshots
        <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => e.target.files && upload(e.target.files)} />
      </label>
      {data && data.refs.length > 0 && (
        <>
          <div className="grid grid-cols-4 gap-1">
            {data.refs.map((r) => (
              <div key={r.id} className="relative">
                <img src={`/api/files/${r.file}`} alt="" className="aspect-[3/4] w-full rounded-lg object-cover" />
                <span className="absolute left-1 top-1 rounded bg-black/50 px-1 text-[10px] text-white">{r.kind}</span>
                <button className="absolute right-1 top-1 rounded-full bg-black/50 px-1.5 text-[10px] text-white" onClick={async () => { await fetch(`/api/style?id=${r.id}`, { method: "DELETE" }); load(); }}>✕</button>
              </div>
            ))}
          </div>
          <button className="btn w-full" onClick={analyze} disabled={!!busy}>Learn this style ✨</button>
        </>
      )}
      {busy && <p className="text-sm text-muted animate-pulse">{busy}</p>}
      {err && <p className="text-sm text-accent">{err}</p>}
      {data?.guide && (
        <div className="card space-y-3 text-sm">
          <b>Learned style guide</b>
          {Object.entries(data.guide).map(([k, v]) => (
            <div key={k}>
              <p className="text-xs uppercase tracking-wide text-muted">{LABELS[k] ?? k}</p>
              {Array.isArray(v) ? <ul className="list-disc pl-5">{v.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p>{v}</p>}
            </div>
          ))}
          <p className="text-xs text-muted">Filters: {data.presets.filter((p) => p.id.startsWith("ref_")).map((p) => p.label).join(", ")}</p>
        </div>
      )}
    </div>
  );
}
