import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { saveUpload } from "@/lib/files";
import { imageGenConfigured, removeBackground } from "@/lib/imageGen";

export const maxDuration = 120;

// Clean product-style photo of an item.
// Default: the phone removes the background itself and uploads the PNG here (multipart: id + image).
// Optional: with an image model configured, JSON {id} asks the model to do it.
export async function POST(req: Request) {
  if ((req.headers.get("content-type") || "").includes("multipart/form-data")) {
    const form = await req.formData();
    const id = Number(form.get("id"));
    const file = form.get("image");
    if (!(file instanceof File) || !db.prepare("SELECT 1 FROM wardrobe WHERE id=?").get(id)) return NextResponse.json({ error: "bad request" }, { status: 400 });
    const cutout = await saveUpload(file);
    db.prepare("UPDATE wardrobe SET cutout=? WHERE id=?").run(cutout, id);
    return NextResponse.json({ cutout });
  }
  if (!imageGenConfigured()) return NextResponse.json({ error: "no image model configured" }, { status: 400 });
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
