import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { imageGenConfigured, tryOn } from "@/lib/imageGen";
import { bodyRegions } from "@/lib/aiTasks";
import { freeTryOn, garmentKind } from "@/lib/tryonFree";

export const maxDuration = 300;

type Row = { id: number; file: string; cutout: string | null; name: string; type: string; box: string | null };

// "Preview on me" on HER real photo. Order:
//  1. optional paid image model (only if GEMINI_API_KEY is set)
//  2. free realistic try-on via public open-source demos (Leffa / OOTDiffusion / IDM-VTON)
//  3. fallback: photo collage (Claude finds her body regions, the phone lays the clothes on top)
// mode: "auto" (default) or "collage" (skip straight to 3).
export async function POST(req: Request) {
  const { item_ids, note, mode } = (await req.json()) as { item_ids: number[]; note?: string; mode?: "auto" | "collage" };
  const me = db.prepare("SELECT file FROM my_photos ORDER BY id DESC LIMIT 1").get() as { file: string } | undefined;
  if (!me) return NextResponse.json({ error: "Add a full-body photo of yourself in Wardrobe → Closet → My photos first." }, { status: 400 });
  const items = (item_ids || [])
    .slice(0, 6)
    .map((id) => db.prepare("SELECT id, file, cutout, name, type, box FROM wardrobe WHERE id=?").get(id) as Row | undefined)
    .filter((x): x is Row => !!x);
  if (!items.length) return NextResponse.json({ error: "No items chosen" }, { status: 400 });

  let fallbackReason = "";
  if (mode !== "collage") {
    if (imageGenConfigured()) {
      try {
        return NextResponse.json({ file: await tryOn(me.file, items.map((i) => i.cutout || i.file), note) });
      } catch (e) {
        console.error("image model try-on failed", e);
      }
    }
    if (process.env.FREE_TRYON !== "off") {
      const garments = items
        .map((i) => ({ file: i.cutout || i.file, name: i.name, kind: garmentKind(i.type) }))
        .filter((g): g is { file: string; name: string; kind: NonNullable<ReturnType<typeof garmentKind>> } => !!g.kind);
      if (garments.length) {
        try {
          const r = await freeTryOn(me.file, garments);
          const notWearable = items.filter((i) => !garmentKind(i.type)).map((i) => i.name);
          return NextResponse.json({ ...r, skipped: [...r.skipped, ...notWearable] });
        } catch (e) {
          fallbackReason = (e as Error).message;
        }
      }
    }
  }

  // Collage fallback.
  try {
    const regions = await bodyRegions(me.file);
    if (!regions.usable) return NextResponse.json({ error: `Your photo needs a change for previews: ${regions.issue || "use a clear, front-facing, full-body photo"}.` }, { status: 422 });
    return NextResponse.json({
      photo: me.file,
      regions,
      items: items.map((i) => ({ id: i.id, name: i.name, type: i.type, file: i.file, cutout: i.cutout, box: i.box ? JSON.parse(i.box) : null })),
      fallback_reason: fallbackReason,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: (e as Error).message || "Preview failed" }, { status: 500 });
  }
}
