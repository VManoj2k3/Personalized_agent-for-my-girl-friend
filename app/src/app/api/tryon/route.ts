import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { imageGenConfigured, tryOn } from "@/lib/imageGen";
import { bodyRegions } from "@/lib/aiTasks";

export const maxDuration = 120;

type Row = { id: number; file: string; cutout: string | null; name: string; type: string; box: string | null };

// "Preview on me" on HER real photo.
// Default (Anthropic only): returns her photo, her body regions (found by Claude, cached per photo)
// and the chosen items; the phone composes the collage. Optional image model: photo-style try-on.
export async function POST(req: Request) {
  const { item_ids, note } = (await req.json()) as { item_ids: number[]; note?: string };
  const me = db.prepare("SELECT file FROM my_photos ORDER BY id DESC LIMIT 1").get() as { file: string } | undefined;
  if (!me) return NextResponse.json({ error: "Add a full-body photo of yourself in Wardrobe → Closet → My photos first." }, { status: 400 });
  const items = (item_ids || [])
    .slice(0, 6)
    .map((id) => db.prepare("SELECT id, file, cutout, name, type, box FROM wardrobe WHERE id=?").get(id) as Row | undefined)
    .filter((x): x is Row => !!x);
  if (!items.length) return NextResponse.json({ error: "No items chosen" }, { status: 400 });
  try {
    if (imageGenConfigured()) return NextResponse.json({ file: await tryOn(me.file, items.map((i) => i.cutout || i.file), note) });
    const regions = await bodyRegions(me.file);
    if (!regions.usable) return NextResponse.json({ error: `Your photo needs a change for previews: ${regions.issue || "use a clear, front-facing, full-body photo"}.` }, { status: 422 });
    return NextResponse.json({
      photo: me.file,
      regions,
      items: items.map((i) => ({ id: i.id, name: i.name, type: i.type, file: i.file, cutout: i.cutout, box: i.box ? JSON.parse(i.box) : null })),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: (e as Error).message || "Preview failed" }, { status: 500 });
  }
}
