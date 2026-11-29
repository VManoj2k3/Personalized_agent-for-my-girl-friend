import { NextResponse } from "next/server";
import { db, today } from "@/lib/db";

// Planned and worn outfits by day. "worn" entries feed wear counts / cost per wear.
export async function GET(req: Request) {
  const u = new URL(req.url);
  const rows = db
    .prepare("SELECT * FROM outfit_calendar WHERE date BETWEEN ? AND ? ORDER BY date, id")
    .all(u.searchParams.get("from") || "0000-01-01", u.searchParams.get("to") || "9999-12-31") as { item_ids: string }[];
  return NextResponse.json(rows.map((r) => ({ ...r, item_ids: JSON.parse(r.item_ids) })));
}

export async function POST(req: Request) {
  const b = await req.json();
  const ids = (Array.isArray(b.item_ids) ? b.item_ids : []).map(Number).filter(Number.isFinite);
  if (!ids.length) return NextResponse.json({ error: "no items" }, { status: 400 });
  const r = db
    .prepare("INSERT INTO outfit_calendar (date,item_ids,outfit_id,note,worn) VALUES (?,?,?,?,?)")
    .run(b.date || today(), JSON.stringify(ids), b.outfit_id ?? null, b.note || null, b.worn ? 1 : 0);
  return NextResponse.json({ id: r.lastInsertRowid });
}

export async function PATCH(req: Request) {
  const { id, worn } = await req.json();
  db.prepare("UPDATE outfit_calendar SET worn=? WHERE id=?").run(worn ? 1 : 0, Number(id));
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  db.prepare("DELETE FROM outfit_calendar WHERE id=?").run(Number(new URL(req.url).searchParams.get("id")));
  return NextResponse.json({ ok: true });
}
