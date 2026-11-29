import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { saveUpload } from "@/lib/files";
import { tagCloth } from "@/lib/aiTasks";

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
  let tags = { is_clothing: true, name: "new item", type: "top", colors: "", style: "casual", season: "all" };
  try {
    tags = await tagCloth(name);
  } catch (e) {
    console.error("tagging failed", e);
  }
  if (!tags.is_clothing) return NextResponse.json({ error: "That doesn't look like clothing - try a photo of just the item." }, { status: 422 });
  const r = db.prepare("INSERT INTO wardrobe (file,name,type,colors,style,season) VALUES (?,?,?,?,?,?)").run(name, tags.name, tags.type, tags.colors, tags.style, tags.season);
  return NextResponse.json({ id: r.lastInsertRowid, file: name, ...tags });
}

// Edit an item: favorite, price, brand, name, type, style, notes.
export async function PATCH(req: Request) {
  const b = await req.json();
  const id = Number(b.id);
  const allowed = ["favorite", "price", "brand", "name", "type", "style", "colors", "season", "notes"];
  for (const k of allowed) {
    if (k in b) db.prepare(`UPDATE wardrobe SET ${k}=? WHERE id=?`).run(b[k] === "" ? null : b[k], id);
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  db.prepare("DELETE FROM wardrobe WHERE id=?").run(Number(new URL(req.url).searchParams.get("id")));
  return NextResponse.json({ ok: true });
}
