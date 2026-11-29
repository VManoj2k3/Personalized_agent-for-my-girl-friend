import { NextResponse } from "next/server";
import { db, today } from "@/lib/db";

export async function POST() {
  db.prepare("INSERT OR REPLACE INTO story_log (date,source) VALUES (?, 'manual')").run(today());
  return NextResponse.json({ ok: true });
}
