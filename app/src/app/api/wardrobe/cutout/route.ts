import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { imageGenConfigured, removeBackground } from "@/lib/imageGen";

export const maxDuration = 120;

// Clean product-style photo of an item (white background), via the image model.
export async function POST(req: Request) {
  if (!imageGenConfigured()) return NextResponse.json({ error: "Clean photos need GEMINI_API_KEY on the server." }, { status: 400 });
  const { id } = await req.json();
  const item = db.prepare("SELECT file FROM wardrobe WHERE id=?").get(Number(id)) as { file: string } | undefined;
  if (!item) return NextResponse.json({ error: "not found" }, { status: 404 });
  try {
    const cutout = await removeBackground(item.file);
    db.prepare("UPDATE wardrobe SET cutout=? WHERE id=?").run(cutout, Number(id));
    return NextResponse.json({ cutout });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
