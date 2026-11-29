import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { imageGenConfigured, tryOn } from "@/lib/imageGen";

export const maxDuration = 120;

export async function POST(req: Request) {
  if (!imageGenConfigured()) return NextResponse.json({ error: "Try-on needs GEMINI_API_KEY on the server." }, { status: 400 });
  const { item_ids, note } = (await req.json()) as { item_ids: number[]; note?: string };
  const me = db.prepare("SELECT file FROM my_photos ORDER BY id DESC LIMIT 1").get() as { file: string } | undefined;
  if (!me) return NextResponse.json({ error: "Add a full-body photo of yourself in Wardrobe → My photos first." }, { status: 400 });
  const items = (item_ids || []).slice(0, 4).map((id) => (db.prepare("SELECT file FROM wardrobe WHERE id=?").get(id) as { file: string } | undefined)?.file).filter(Boolean) as string[];
  if (!items.length) return NextResponse.json({ error: "No items chosen" }, { status: 400 });
  try {
    return NextResponse.json({ file: await tryOn(me.file, items, note) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
