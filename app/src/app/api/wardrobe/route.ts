import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { saveUpload } from "@/lib/files";
import { tagCloth } from "@/lib/aiTasks";

export const maxDuration = 60;

export async function GET() {
  return NextResponse.json(db.prepare("SELECT * FROM wardrobe ORDER BY id DESC").all());
}

export async function POST(req: Request) {
  const file = (await req.formData()).get("image");
  if (!(file instanceof File)) return NextResponse.json({ error: "image required" }, { status: 400 });
  const name = await saveUpload(file);
  let tags = { name: "new item", type: "top", colors: "", style: "casual", season: "all" };
  try {
    tags = await tagCloth(name);
  } catch (e) {
    console.error("tagging failed", e);
  }
  const r = db.prepare("INSERT INTO wardrobe (file,name,type,colors,style,season) VALUES (?,?,?,?,?,?)").run(name, tags.name, tags.type, tags.colors, tags.style, tags.season);
  return NextResponse.json({ id: r.lastInsertRowid, file: name, ...tags });
}

export async function DELETE(req: Request) {
  db.prepare("DELETE FROM wardrobe WHERE id=?").run(Number(new URL(req.url).searchParams.get("id")));
  return NextResponse.json({ ok: true });
}
