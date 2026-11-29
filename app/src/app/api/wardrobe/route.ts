import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { saveUpload } from "@/lib/files";
import { tagCloth } from "@/lib/aiTasks";

const clamp = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
function clampBox(b: { x: number; y: number; w: number; h: number }) {
  const x = clamp(b.x), y = clamp(b.y);
  return { x, y, w: Math.max(0.05, Math.min(1 - x, clamp(b.w))), h: Math.max(0.05, Math.min(1 - y, clamp(b.h))) };
}

export const maxDuration = 60;

// Items with wear stats (from the outfit calendar).
export async function GET() {
  return NextResponse.json(
    db
      .prepare(
        `SELECT w.*,
          (SELECT COUNT(*) FROM outfit_calendar c, json_each(c.item_ids) j WHERE c.worn=1 AND j.value=w.id) AS wear_count,
          (SELECT MAX(c.date) FROM outfit_calendar c, json_each(c.item_ids) j WHERE c.worn=1 AND j.value=w.id) AS last_worn
         FROM wardrobe w ORDER BY w.id DESC`,
      )
      .all(),
  );
}

export async function POST(req: Request) {
  const file = (await req.formData()).get("image");
  if (!(file instanceof File)) return NextResponse.json({ error: "image required" }, { status: 400 });
  const name = await saveUpload(file);
  let tags: Awaited<ReturnType<typeof tagCloth>> = { is_clothing: true, items: [{ name: "new item", type: "top", colors: "", style: "casual", season: "all", box: { x: 0, y: 0, w: 1, h: 1 } }] };
  try {
    tags = await tagCloth(name);
  } catch (e) {
    console.error("tagging failed", e);
  }
  if (!tags.is_clothing || tags.items.length === 0) return NextResponse.json({ error: "That doesn't look like clothing - try a photo of just the item." }, { status: 422 });

  // One photo can hold several pieces (an outfit laid out or worn): add each piece as its own item.
  const pieces = tags.items.slice(0, 6);
  const added: { id: number; name: string; type: string; style: string }[] = [];
  for (const t of pieces) {
    // Where the piece sits in the photo (only stored for multi-item photos): the closet shows that crop.
    const box = pieces.length > 1 ? JSON.stringify(clampBox(t.box)) : null;
    const r = db.prepare("INSERT INTO wardrobe (file,name,type,colors,style,season,box) VALUES (?,?,?,?,?,?,?)").run(name, t.name, t.type, t.colors, t.style, t.season, box);
    added.push({ id: Number(r.lastInsertRowid), name: t.name, type: t.type, style: t.style });
  }
  return NextResponse.json({ file: name, items: added, ...added[0] });
}

// Edit an item: favorite, price, brand, name, type, style, notes.
export async function PATCH(req: Request) {
  const b = await req.json();
  const id = Number(b.id);
  const allowed = ["favorite", "price", "brand", "name", "type", "style", "colors", "season", "notes"];
  if (b.cutout === "") db.prepare("UPDATE wardrobe SET cutout=NULL WHERE id=?").run(id); // back to original photo
  for (const k of allowed) {
    if (k in b) db.prepare(`UPDATE wardrobe SET ${k}=? WHERE id=?`).run(b[k] === "" ? null : b[k], id);
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  db.prepare("DELETE FROM wardrobe WHERE id=?").run(Number(new URL(req.url).searchParams.get("id")));
  return NextResponse.json({ ok: true });
}
