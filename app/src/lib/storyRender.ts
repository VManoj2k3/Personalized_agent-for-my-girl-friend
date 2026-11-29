"use client";
import { presetById } from "./storyPresets";

export type Layout = "full" | "polaroid" | "framed";
export type Format = "story" | "post";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s, sh = h / s;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

/** Render a 1080x1920 story to a canvas. */
export async function renderStory(canvas: HTMLCanvasElement, src: string, presetId: string, layout: Layout, text?: string, format: Format = "story") {
  const W = 1080, H = format === "post" ? 1350 : 1920;
  const p = presetById(presetId);
  const img = await loadImage(src);
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Background: blurred, graded copy of the photo (Pinterest look) for non-full layouts.
  ctx.save();
  ctx.filter = layout === "full" ? p.filter : `${p.filter} blur(40px) brightness(0.95)`;
  cover(ctx, img, -60, -60, W + 120, H + 120);
  ctx.restore();

  let box = { x: 0, y: 0, w: W, h: H };
  if (layout === "polaroid") {
    const bh = Math.round(H * 0.56);
    box = { x: 110, y: Math.round((H - bh - 200) / 2), w: 860, h: bh };
    ctx.fillStyle = "#fbf8f3";
    ctx.shadowColor = "rgba(0,0,0,0.25)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 12;
    ctx.fillRect(box.x - 34, box.y - 34, box.w + 68, box.h + 230);
    ctx.shadowColor = "transparent";
  } else if (layout === "framed") {
    box = { x: 70, y: Math.round(H * 0.1), w: 940, h: Math.round(H * 0.73) };
  }
  if (layout !== "full") {
    ctx.save();
    ctx.filter = p.filter;
    if (layout === "framed") { ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, 36); ctx.clip(); }
    cover(ctx, img, box.x, box.y, box.w, box.h);
    ctx.restore();
  }

  if (p.tint) {
    ctx.save();
    ctx.globalCompositeOperation = p.blend ?? "soft-light";
    ctx.fillStyle = p.tint;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  if (p.vignette) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, `rgba(0,0,0,${p.vignette})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (p.grain) {
    const d = ctx.getImageData(0, 0, W, H), a = d.data, amt = p.grain * 40;
    for (let i = 0; i < a.length; i += 4) {
      const n = (Math.random() - 0.5) * amt;
      a[i] += n; a[i + 1] += n; a[i + 2] += n;
    }
    ctx.putImageData(d, 0, 0);
  }
  if (text) {
    ctx.font = p.font;
    ctx.textAlign = "center";
    ctx.fillStyle = layout === "polaroid" ? "#4a3b30" : p.textColor;
    ctx.shadowColor = layout === "polaroid" ? "transparent" : "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 12;
    const y = layout === "polaroid" ? box.y + box.h + 120 : layout === "framed" ? box.y + box.h + Math.round(H * 0.08) : H - Math.round(H * 0.135);
    ctx.fillText(text, W / 2, y, W - 120);
  }
}
