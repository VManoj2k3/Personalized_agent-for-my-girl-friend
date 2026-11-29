"use client";
// Background removal on the phone, no AI needed: works well for clothes photographed on a plain
// bed, wall or floor. Flood-fills from the photo's border through pixels similar to the border
// colours and makes them transparent, then trims to the garment.

type Box = { x: number; y: number; w: number; h: number };

function load(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
}

export async function removeBackground(src: string, box?: Box | null, tolerance = 38): Promise<Blob> {
  const img = await load(src);
  const b = box ?? { x: 0, y: 0, w: 1, h: 1 };
  const sx = b.x * img.width, sy = b.y * img.height, sw = b.w * img.width, sh = b.h * img.height;
  const scale = Math.min(1, 900 / Math.max(sw, sh));
  const W = Math.round(sw * scale), H = Math.round(sh * scale);
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
  const data = ctx.getImageData(0, 0, W, H);
  const px = data.data;

  // Reference colours: samples along the border.
  const refs: number[][] = [];
  const step = Math.max(1, Math.floor((W + H) / 40));
  const sample = (x: number, y: number) => { const o = (y * W + x) * 4; refs.push([px[o], px[o + 1], px[o + 2]]); };
  for (let x = 0; x < W; x += step) { sample(x, 0); sample(x, H - 1); }
  for (let y = 0; y < H; y += step) { sample(0, y); sample(W - 1, y); }
  const tol2 = tolerance * tolerance;
  const isBg = (o: number) => refs.some((r) => { const dr = px[o] - r[0], dg = px[o + 1] - r[1], db = px[o + 2] - r[2]; return dr * dr + dg * dg + db * db < tol2; });

  // Flood fill from the border.
  const seen = new Uint8Array(W * H);
  const stack: number[] = [];
  for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
  while (stack.length) {
    const p = stack.pop()!;
    if (seen[p]) continue;
    seen[p] = 1;
    if (!isBg(p * 4)) continue;
    px[p * 4 + 3] = 0;
    const x = p % W, y = (p / W) | 0;
    if (x > 0) stack.push(p - 1);
    if (x < W - 1) stack.push(p + 1);
    if (y > 0) stack.push(p - W);
    if (y < H - 1) stack.push(p + W);
  }

  // Trim to the remaining garment and soften the edge a little.
  let minX = W, minY = H, maxX = 0, maxY = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] > 0) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  if (maxX <= minX || maxY <= minY) throw new Error("Couldn't find the item - try a photo on a plain background");
  const kept = ((maxX - minX) * (maxY - minY)) / (W * H);
  if (kept > 0.97) throw new Error("Background isn't plain enough to remove - try a photo on a bed, wall or floor");
  ctx.putImageData(data, 0, 0);
  const out = document.createElement("canvas");
  const pad = 12;
  out.width = maxX - minX + pad * 2; out.height = maxY - minY + pad * 2;
  out.getContext("2d")!.drawImage(c, minX, minY, maxX - minX, maxY - minY, pad, pad, maxX - minX, maxY - minY);
  return new Promise((res) => out.toBlob((bl) => res(bl!), "image/png"));
}
