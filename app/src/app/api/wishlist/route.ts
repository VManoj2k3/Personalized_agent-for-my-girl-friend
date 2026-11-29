import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// Her gift wishlist (so her boyfriend knows what to get).
export async function GET() {
  return NextResponse.json(db.prepare("SELECT * FROM wishlist ORDER BY done, id DESC").all());
}

export async function POST(req: Request) {
  const b = await req.json();
  if (b.id) {
    db.prepare("UPDATE wishlist SET done=? WHERE id=?").run(b.done ? 1 : 0, Number(b.id));
    return NextResponse.json({ ok: true });
  }
  if (!b.name) return NextResponse.json({ error: "name required" }, { status: 400 });
  const link = typeof b.link === "string" && /^https?:\/\//i.test(b.link) ? b.link : null;
  db.prepare("INSERT INTO wishlist (name,link,price,note) VALUES (?,?,?,?)").run(String(b.name), link, b.price ? Number(b.price) : null, b.note || null);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  db.prepare("DELETE FROM wishlist WHERE id=?").run(Number(new URL(req.url).searchParams.get("id")));
  return NextResponse.json({ ok: true });
}
