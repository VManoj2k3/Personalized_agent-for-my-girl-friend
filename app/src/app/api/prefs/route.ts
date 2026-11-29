import { NextResponse } from "next/server";
import { getKV, setKV } from "@/lib/db";

// Small settings she can edit: content language and routine preferences.
const KEYS = { content_lang: "english", routine_prefs: {}, ui_theme: "sage" } as const;

export async function GET() {
  return NextResponse.json(Object.fromEntries(Object.entries(KEYS).map(([k, d]) => [k, getKV(k, d)])));
}

export async function POST(req: Request) {
  const body = await req.json();
  for (const k of Object.keys(KEYS)) if (k in body) setKV(k, body[k]);
  return NextResponse.json({ ok: true });
}
