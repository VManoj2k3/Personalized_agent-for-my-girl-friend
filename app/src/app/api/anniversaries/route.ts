import { NextResponse } from "next/server";
import { db } from "@/lib/db";

import { nextOccurrence } from "@/lib/dates";

export async function GET() {
  const rows = db.prepare("SELECT * FROM anniversaries").all() as { id: number; name: string; date: string; note: string | null }[];
  return NextResponse.json(rows.map((r) => ({ ...r, ...nextOccurrence(r.date) })).sort((a, b) => a.days - b.days));
}

export async function POST(req: Request) {
  const { name, date, note } = await req.json();
  if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return NextResponse.json({ error: "name and date required" }, { status: 400 });
  db.prepare("INSERT INTO anniversaries (name,date,note) VALUES (?,?,?)").run(String(name), date, note || null);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  db.prepare("DELETE FROM anniversaries WHERE id=?").run(Number(new URL(req.url).searchParams.get("id")));
  return NextResponse.json({ ok: true });
}
