"use client";
import { useEffect, useRef, useState } from "react";
import { renderStory, type Layout, type Format } from "@/lib/storyRender";
import { usePresets } from "@/lib/usePresets";
import { findPreset } from "@/lib/storyPresets";
import { isNativeApp, saveToGalleryNative } from "@/lib/native";

/** Live preview of a styled story/post with download + optional Instagram publish. */
export default function StoryCanvas({ src, preset, layout, text, format = "story", allowPublish = true }: { src: string; preset: string; layout: Layout; text?: string; format?: Format; allowPublish?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const presets = usePresets();

  useEffect(() => {
    if (ref.current) renderStory(ref.current, src, findPreset(presets, preset), layout, text, format).catch(() => setMsg("Could not load image"));
  }, [src, preset, layout, text, format, presets]);

  const blob = () => new Promise<Blob>((res) => ref.current!.toBlob((b) => res(b!), "image/jpeg", 0.92));

  async function save() {
    if (isNativeApp()) {
      try {
        await saveToGalleryNative(ref.current!.toDataURL("image/jpeg", 0.92));
        setMsg("Saved to your gallery 📲 Open Instagram and pick it from there.");
      } catch (e) {
        setMsg((e as Error).message);
      }
      return;
    }
    const b = await blob();
    const file = new File([b], `varsha-${format}-${Date.now()}.jpg`, { type: "image/jpeg" });
    // On iPhone, the share sheet lets her "Save Image" or share straight to Instagram.
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => {});
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = file.name;
      a.click();
    }
  }

  async function publish() {
    if (!confirm("Post this story to your Instagram now?")) return;
    setBusy(true);
    setMsg("Uploading…");
    try {
      const fd = new FormData();
      fd.append("image", new File([await blob()], "story.jpg", { type: "image/jpeg" }));
      const { file } = await (await fetch("/api/story/upload", { method: "POST", body: fd })).json();
      const r = await fetch("/api/instagram", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ file, confirm: true }) });
      const j = await r.json();
      setMsg(r.ok ? "Posted! 🎉" : j.error || "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function markPosted() {
    await fetch("/api/story/posted", { method: "POST" });
    setMsg("Marked as posted today ✅");
  }

  return (
    <div className="space-y-3">
      <canvas ref={ref} className={`w-full rounded-2xl border border-line bg-line ${format === "post" ? "aspect-[4/5]" : "aspect-[9/16]"}`} />
      <div className="flex flex-wrap gap-2">
        <button className="btn" onClick={save}>Save / Share</button>
        {allowPublish && format === "story" && (
          <>
            <button className="btn-ghost" onClick={publish} disabled={busy}>Post to Instagram</button>
            <button className="btn-ghost" onClick={markPosted}>I posted it</button>
          </>
        )}
      </div>
      {msg && <p className="text-sm text-muted">{msg}</p>}
    </div>
  );
}
