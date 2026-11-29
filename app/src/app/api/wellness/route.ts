import { NextResponse } from "next/server";
import { db, today } from "@/lib/db";

import { SKIN_INTERVAL_DAYS } from "@/lib/budget";

export async function GET() {
  const lastSkin = db.prepare("SELECT date FROM skincare WHERE treatment='dr_pen' ORDER BY date DESC LIMIT 1").get() as { date: string } | undefined;
  let nextSkin: string | null = null;
  if (lastSkin) {
    const d = new Date(lastSkin.date);
    d.setDate(d.getDate() + SKIN_INTERVAL_DAYS);
    nextSkin = d.toISOString().slice(0, 10);
  }
  return NextResponse.json({
    gym: db.prepare("SELECT * FROM gym_log ORDER BY date DESC, id DESC LIMIT 40").all(),
    gymWeek: (db.prepare("SELECT COUNT(*) n FROM gym_log WHERE date >= date(?, '-6 day')").get(today()) as { n: number }).n,
    skincare: db.prepare("SELECT * FROM skincare ORDER BY date DESC LIMIT 20").all(),
    nextSkin,
  });
}

export async function POST(req: Request) {
  const b = await req.json();
  if (b.kind === "gym") {
    db.prepare("INSERT INTO gym_log (date,type,minutes,notes) VALUES (?,?,?,?)").run(b.date || today(), b.type || "other", b.minutes ? Number(b.minutes) : null, b.notes || null);
  } else if (b.kind === "skincare") {
    db.prepare("INSERT INTO skincare (date,treatment,needle_mm,notes) VALUES (?,?,?,?)").run(b.date || today(), b.treatment || "dr_pen", b.needle_mm ? Number(b.needle_mm) : null, b.notes || null);
  } else return NextResponse.json({ error: "kind must be gym or skincare" }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const u = new URL(req.url);
  const table = u.searchParams.get("kind") === "skincare" ? "skincare" : "gym_log";
  db.prepare(`DELETE FROM ${table} WHERE id=?`).run(Number(u.searchParams.get("id")));
  return NextResponse.json({ ok: true });
}
