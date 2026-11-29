"use client";
import { useEffect, useState } from "react";
import StoryCanvas from "@/components/StoryCanvas";
import type { Layout } from "@/lib/storyRender";
import { isNativeApp, scanGallery } from "@/lib/native";

type Plan = {
  posts: { type: string; photo_numbers: number[]; preset: string; layout: Layout; overlay_text: string; caption: string; hashtags: string[]; post_when: string; why: string }[];
  stories: { photo_number: number; preset: string; layout: Layout; overlay_text: string }[];
  skipped: { photo_number: number; reason: string }[];
  note: string;
};

/** Shrink a photo on the phone before upload (cheaper AI, originals stay private). */
async function shrink(file: File, max = 768): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob((b) => res(b!), "image/jpeg", 0.8));
}

export default function Dump() {
  const [photos, setPhotos] = useState<string[]>([]); // full-res local URLs
  const [files, setFiles] = useState<File[]>([]);
  const [wish, setWish] = useState("");
  const [plan, setPlan] = useState<Plan>();
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [native, setNative] = useState(false);
  useEffect(() => setNative(isNativeApp()), []);

  function scan(days: number) {
    setErr("");
    setBusy("Reading your gallery…");
    scanGallery(days, {
      progress: (got, total) => setBusy(`Got ${got} of ${total} photos…`),
      done: (files) => { setBusy(""); pick(files); },
      error: (m) => { setBusy(""); setErr(m); },
    });
  }

  // Photos shared from Android Gallery / Google Photos via the Share menu (stored by the service worker).
  useEffect(() => {
    const n = Number(new URLSearchParams(location.search).get("shared") || 0);
    if (!n || !("caches" in window)) return;
    (async () => {
      const cache = await caches.open("shared-photos");
      const got: File[] = [];
      for (let i = 0; i < n; i++) {
        const r = await cache.match(`/shared-photo/${i}`);
        if (r) got.push(new File([await r.blob()], `shared-${i}.jpg`, { type: r.headers.get("Content-Type") || "image/jpeg" }));
      }
      if (got.length) pick(got);
      history.replaceState(null, "", "/dump");
    })();
  }, []);

  function pick(list: FileList | File[]) {
    const arr = Array.from(list).filter((f) => f.type.startsWith("image/")).slice(0, 30);
    setFiles(arr);
    setPhotos(arr.map((f) => URL.createObjectURL(f)));
    setPlan(undefined);
  }

  async function go() {
    setErr("");
    setBusy("Preparing photos…");
    const fd = new FormData();
    for (const f of files) {
      try {
        fd.append("image", new File([await shrink(f)], "p.jpg", { type: "image/jpeg" }));
      } catch {
        fd.append("image", f); // e.g. HEIC the browser can't decode: send as is
      }
    }
    if (wish) fd.append("wish", wish);
    setBusy("Curating like your favourite creator… (1-2 min)");
    try {
      const r = await fetch("/api/dump", { method: "POST", body: fd });
      const j = await r.json();
      if (r.ok) setPlan(j); else setErr(j.error);
    } finally {
      setBusy("");
    }
  }

  const src = (n: number) => photos[n - 1];
  const tags = (h: string[]) => h.map((x) => (x.startsWith("#") ? x : "#" + x)).join(" ");

  return (
    <div className="space-y-4">
      <h1 className="title">Photo dump → posts</h1>
      <p className="text-sm text-muted">Select lots of photos and I&apos;ll pick the best, make posts and carousels, and write captions. On Android: in Gallery or Google Photos, long-press to select many → <b>Share</b> → <b>Varsha</b>.</p>
      {native && (
        <div className="card space-y-2">
          <b className="text-sm">Scan my gallery 📲</b>
          <p className="text-xs text-muted">I&apos;ll look through your recent photos myself (screenshots skipped), take the newest 30 and make posts.</p>
          <div className="flex gap-2">
            {[3, 7, 14, 30].map((d) => <button key={d} className="btn-ghost" disabled={!!busy} onClick={() => scan(d)}>Last {d} days</button>)}
          </div>
        </div>
      )}
      <label className="card flex flex-col items-center gap-2 py-8 cursor-pointer border-dashed">
        <span className="text-4xl">🗂️</span>
        <span className="text-sm text-muted">{photos.length ? `${photos.length} photos selected - tap to change` : "Select up to 30 photos"}</span>
        <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => e.target.files && pick(e.target.files)} />
      </label>
      {photos.length > 0 && (
        <>
          <div className="grid grid-cols-6 gap-1">{photos.map((p, i) => <div key={i} className="relative"><img src={p} alt="" className="aspect-square w-full rounded object-cover" /><span className="absolute left-0.5 top-0.5 rounded bg-black/50 px-1 text-[9px] text-white">{i + 1}</span></div>)}</div>
          <input className="input" placeholder="Optional: theme (e.g. Christmas market weekend, gym era)" value={wish} onChange={(e) => setWish(e.target.value)} />
          <button className="btn w-full" onClick={go} disabled={!!busy || photos.length < 2}>Make my posts ✨</button>
        </>
      )}
      {busy && <p className="text-sm text-muted animate-pulse">{busy}</p>}
      {err && <p className="text-sm text-accent">{err}</p>}

      {plan && (
        <div className="space-y-4">
          <p className="text-sm">{plan.note}</p>
          {plan.posts.map((p, i) => (
            <div key={i} className="card space-y-3">
              <b>{p.type === "carousel" ? `Carousel · ${p.photo_numbers.length} slides` : "Single post"} <span className="font-normal text-muted">· {p.post_when}</span></b>
              <div className="flex snap-x gap-2 overflow-x-auto">
                {p.photo_numbers.filter(src).map((n) => (
                  <div key={n} className="w-56 shrink-0 snap-start">
                    <StoryCanvas src={src(n)} preset={p.preset} layout={p.layout} text={p.overlay_text} format="post" allowPublish={false} />
                  </div>
                ))}
              </div>
              <p className="text-sm">{p.caption}</p>
              <p className="text-sm text-accent">{tags(p.hashtags)}</p>
              <p className="text-xs text-muted">{p.why}</p>
              <button className="btn-ghost" onClick={() => navigator.clipboard.writeText(`${p.caption}\n\n${tags(p.hashtags)}`)}>Copy caption</button>
            </div>
          ))}
          {plan.stories.length > 0 && (
            <div className="card space-y-2">
              <b>Better as stories</b>
              <div className="flex gap-2 overflow-x-auto">
                {plan.stories.filter((s) => src(s.photo_number)).map((s, i) => (
                  <div key={i} className="w-40 shrink-0"><StoryCanvas src={src(s.photo_number)} preset={s.preset} layout={s.layout} text={s.overlay_text} /></div>
                ))}
              </div>
            </div>
          )}
          {plan.skipped.length > 0 && <p className="text-xs text-muted">Skipped: {plan.skipped.map((s) => `#${s.photo_number} (${s.reason})`).join(", ")}</p>}
        </div>
      )}
    </div>
  );
}
