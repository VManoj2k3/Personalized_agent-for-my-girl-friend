import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const from = u.searchParams.get("from") || "0000-01-01";
  const to = u.searchParams.get("to") || "9999-12-31";
  return NextResponse.json(db.prepare("SELECT * FROM events WHERE substr(start,1,10) BETWEEN ? AND ? ORDER BY start").all(from, to));
}

export async function POST(req: Request) {
  const e = await req.json();
  if (!e.title || !e.start) return NextResponse.json({ error: "title and start required" }, { status: 400 });
  if (e.id) {
    db.prepare("UPDATE events SET title=?,start=?,end=?,category=?,notes=? WHERE id=?").run(e.title, e.start, e.end || null, e.category || "other", e.notes || null, e.id);
    return NextResponse.json({ id: e.id });
  }
  const r = db.prepare("INSERT INTO events (title,start,end,category,notes) VALUES (?,?,?,?,?)").run(e.title, e.start, e.end || null, e.category || "other", e.notes || null);
  return NextResponse.json({ id: r.lastInsertRowid });
}

export async function DELETE(req: Request) {
  db.prepare("DELETE FROM events WHERE id=?").run(Number(new URL(req.url).searchParams.get("id")));
  return NextResponse.json({ ok: true });
}
