import { NextRequest, NextResponse } from "next/server";
import { db, today } from "@/lib/db";
import { authToken } from "@/lib/auth";

// iPhone Shortcut posts here daily: POST {"steps": 8423} with header "x-steps-token: <STEPS_TOKEN>".
async function allowed(req: NextRequest) {
  const t = req.headers.get("x-steps-token");
  if (process.env.STEPS_TOKEN && t === process.env.STEPS_TOKEN) return true;
  return req.cookies.get("auth")?.value === (await authToken());
}

export async function GET(req: NextRequest) {
  if (!(await allowed(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(db.prepare("SELECT date, steps, source FROM steps ORDER BY date DESC LIMIT 30").all());
}

export async function POST(req: NextRequest) {
  if (!(await allowed(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const steps = Math.round(Number(String(body.steps ?? "").replace(/[^\d.]/g, "")));
  if (!Number.isFinite(steps)) return NextResponse.json({ error: "steps required" }, { status: 400 });
  const date = /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : today();
  db.prepare("INSERT INTO steps (date,steps,source) VALUES (?,?,?) ON CONFLICT(date) DO UPDATE SET steps=excluded.steps, source=excluded.source").run(date, steps, body.source || "shortcut");
  return NextResponse.json({ ok: true, date, steps });
}
