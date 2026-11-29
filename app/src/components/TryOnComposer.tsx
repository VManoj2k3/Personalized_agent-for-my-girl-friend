"use client";
// "Preview on me": her real full-body photo with her real clothes laid on top (a photo collage).
// Body regions come from Claude; garment backgrounds are removed on the phone (lib/cutout.ts).
import { useEffect, useRef, useState } from "react";
import { removeBackground } from "@/lib/cutout";
import { isNativeApp, saveToGalleryNative } from "@/lib/native";

type Box = { x: number; y: number; w: number; h: number };
export type TryOnData = {
  photo: string;
  regions: Record<"torso" | "outer" | "legs" | "dress" | "feet" | "hand", Box>;
  items: { id: number; name: string; type: string; file: string; cutout: string | null; box: Box | null }[];
};
type Layer = { id: number; name: string; img: HTMLImageElement; cx: number; top: number; width: number; base: number; z: number; flat: boolean };

const SLOT: Record<string, { region: keyof TryOnData["regions"]; z: number; widen?: number; anchor?: "bottom" }> = {
  bottom: { region: "legs", z: 1 }, dress: { region: "dress", z: 2 }, saree: { region: "dress", z: 2 }, kurta: { region: "dress", z: 2 },
  nightwear: { region: "dress", z: 2 }, shoes: { region: "feet", z: 3, anchor: "bottom", widen: 0.65 }, top: { region: "torso", z: 4, widen: 1.15 },
  gymwear: { region: "torso", z: 4, widen: 1.1 }, outerwear: { region: "outer", z: 5 }, bag: { region: "hand", z: 6 }, accessory: { region: "torso", z: 7, widen: 0.4 },
};

const loadImg = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

export default function TryOnComposer({ data, onClose }: { data: TryOnData; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [layers, setLayers] = useState<Layer[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [status, setStatus] = useState("Dressing you up…");
  const drag = useRef<{ x: number; y: number } | null>(null);

  // Load her photo and prepare each garment cut-out, then place it on its body region.
  useEffect(() => {
    let alive = true;
    (async () => {
      const p = await loadImg(`/api/files/${data.photo}`);
      if (!alive) return;
      setPhoto(p);
      const out: Layer[] = [];
      let flatCount = 0;
      for (const it of data.items) {
        const slot = SLOT[it.type] ?? SLOT.top;
        let img: HTMLImageElement;
        let flat = false;
        if (it.cutout) img = await loadImg(`/api/files/${it.cutout}`);
        else {
          try {
            const blob = await removeBackground(`/api/files/${it.file}`, it.box);
            img = await loadImg(URL.createObjectURL(blob));
            // Remember the clean photo for next time.
            const fd = new FormData(); fd.append("id", String(it.id)); fd.append("image", new File([blob], "cutout.png", { type: "image/png" }));
            fetch("/api/wardrobe/cutout", { method: "POST", body: fd }).catch(() => {});
          } catch {
            img = await loadImg(`/api/files/${it.file}`);
            flat = true;
            flatCount++;
          }
        }
        const r = data.regions[slot.region];
        const W = p.width, H = p.height;
        const width = r.w * W * (slot.widen ?? 1);
        const height = (img.height / img.width) * width;
        const top = slot.anchor === "bottom" ? (r.y + r.h) * H - height : r.y * H;
        out.push({ id: it.id, name: it.name, img, cx: (r.x + r.w / 2) * W, top, width, base: width, z: slot.z, flat });
      }
      if (!alive) return;
      setLayers(out.sort((a, b) => a.z - b.z));
      setStatus(flatCount ? `${flatCount} item(s) couldn't be cut out cleanly - photograph them on a plain background for a better preview.` : "Drag to adjust a piece, use the slider to resize.");
    })().catch(() => setStatus("Couldn't load the preview."));
    return () => { alive = false; };
  }, [data]);

  // Draw.
  useEffect(() => {
    const c = canvas.current;
    if (!c || !photo) return;
    c.width = photo.width; c.height = photo.height;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(photo, 0, 0);
    for (const l of layers) {
      const h = (l.img.height / l.img.width) * l.width;
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.25)"; ctx.shadowBlur = photo.width / 80; ctx.shadowOffsetY = photo.width / 200;
      if (l.flat) { ctx.globalAlpha = 0.92; }
      ctx.drawImage(l.img, l.cx - l.width / 2, l.top, l.width, h);
      ctx.restore();
      if (l.id === sel) { ctx.strokeStyle = "#d9788c"; ctx.lineWidth = photo.width / 200; ctx.setLineDash([12, 8]); ctx.strokeRect(l.cx - l.width / 2, l.top, l.width, h); }
    }
  }, [photo, layers, sel]);

  const toPhoto = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * canvas.current!.width, y: ((e.clientY - r.top) / r.height) * canvas.current!.height };
  };
  function onDown(e: React.PointerEvent) {
    const p = toPhoto(e);
    // Pick the top-most layer under the finger.
    const hit = [...layers].reverse().find((l) => { const h = (l.img.height / l.img.width) * l.width; return p.x >= l.cx - l.width / 2 && p.x <= l.cx + l.width / 2 && p.y >= l.top && p.y <= l.top + h; });
    if (hit) { setSel(hit.id); drag.current = p; (e.target as Element).setPointerCapture(e.pointerId); }
  }
  function onMove(e: React.PointerEvent) {
    if (!drag.current || sel === null) return;
    const p = toPhoto(e);
    const dx = p.x - drag.current.x, dy = p.y - drag.current.y;
    drag.current = p;
    setLayers((ls) => ls.map((l) => (l.id === sel ? { ...l, cx: l.cx + dx, top: l.top + dy } : l)));
  }
  const selected = layers.find((l) => l.id === sel);

  async function save() {
    const c = canvas.current!;
    setSel(null);
    await new Promise((r) => setTimeout(r, 50));
    if (isNativeApp()) { await saveToGalleryNative(c.toDataURL("image/jpeg", 0.92)).catch(() => {}); setStatus("Saved to your gallery 📲"); return; }
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.92));
    const file = new File([blob], `outfit-preview-${Date.now()}.jpg`, { type: "image/jpeg" });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }).catch(() => {});
    else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); }
  }

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-black/60 p-4" onClick={onClose}>
      <div className="card mx-auto max-w-md space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between"><b>Preview on me</b><button onClick={onClose}>✕</button></div>
        <canvas ref={canvas} className="w-full touch-none rounded-xl bg-line" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => (drag.current = null)} />
        <p className="text-xs text-muted">{status}</p>
        {layers.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {layers.map((l) => <button key={l.id} className={`chip ${sel === l.id ? "chip-on" : ""}`} onClick={() => setSel(l.id)}>{l.name}</button>)}
          </div>
        )}
        {selected && (
          <label className="block text-xs text-muted">Size
            <input type="range" min={0.5} max={1.8} step={0.02} className="w-full" defaultValue={1} key={selected.id}
              onChange={(e) => { const f = Number(e.target.value); setLayers((ls) => ls.map((l) => (l.id === selected.id ? { ...l, width: l.base * f } : l))); }} />
          </label>
        )}
        <button className="btn w-full" onClick={save} disabled={!layers.length}>Save / share</button>
      </div>
    </div>
  );
}
