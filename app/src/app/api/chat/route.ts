import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { db } from "@/lib/db";
import { saveUpload } from "@/lib/files";
import { chat } from "@/lib/ai";

export const runtime = "nodejs";
export const maxDuration = 180;

export async function GET() {
  const rows = db.prepare("SELECT id,role,text,image,created_at FROM chat ORDER BY id DESC LIMIT 100").all().reverse();
  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  const form = await req.formData();
  const text = String(form.get("text") || "").trim();
  const file = form.get("image");
  const image = file instanceof File && file.size > 0 ? await saveUpload(file) : null;
  if (!text && !image) return NextResponse.json({ error: "empty" }, { status: 400 });

  db.prepare("INSERT INTO chat (role,text,image) VALUES ('user',?,?)").run(text, image);
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: "AI key missing - set ANTHROPIC_API_KEY on the server.", image }, { status: 500 });
  try {
    const reply = await chat();
    db.prepare("INSERT INTO chat (role,text,image) VALUES ('assistant',?,?)").run(reply.text, reply.generated ?? null);
    return NextResponse.json({ ...reply, image });
  } catch (e) {
    const msg =
      e instanceof Anthropic.AuthenticationError ? "AI key missing or invalid - set ANTHROPIC_API_KEY."
      : e instanceof Anthropic.RateLimitError ? "Too many messages right now, try again in a minute."
      : e instanceof Anthropic.APIError ? `AI error (${e.status}).`
      : "Something went wrong.";
    console.error(e);
    return NextResponse.json({ error: msg, image }, { status: 500 });
  }
}

export async function DELETE() {
  db.prepare("DELETE FROM chat").run();
  return NextResponse.json({ ok: true });
}
