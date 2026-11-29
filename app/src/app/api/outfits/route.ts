import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// Saved outfits (combinations of wardrobe items).
export async function GET() {
  const rows = db.prepare("SELECT * FROM outfits ORDER BY id DESC").all() as { item_ids: string }[];
  return NextResponse.json(rows.map((r) => ({ ...r, item_ids: JSON.parse(r.item_ids) })));
}

export async function POST(req: Request) {
  const { name, item_ids, occasion } = await req.json();
  const ids = (Array.isArray(item_ids) ? item_ids : []).map(Number).filter(Number.isFinite);
  if (!ids.length) return NextResponse.json({ error: "pick some items" }, { status: 400 });
  const r = db.prepare("INSERT INTO outfits (name,item_ids,occasion) VALUES (?,?,?)").run(name || "My outfit", JSON.stringify(ids), occasion || null);
  return NextResponse.json({ id: r.lastInsertRowid });
}

export async function DELETE(req: Request) {
  db.prepare("DELETE FROM outfits WHERE id=?").run(Number(new URL(req.url).searchParams.get("id")));
  return NextResponse.json({ ok: true });
}
