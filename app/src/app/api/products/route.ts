import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { saveUpload } from "@/lib/files";
import { tagProduct } from "@/lib/aiTasks";

export const maxDuration = 60;

export async function GET() {
  return NextResponse.json(db.prepare("SELECT * FROM products ORDER BY id DESC").all());
}

export async function POST(req: Request) {
  const file = (await req.formData()).get("image");
  if (!(file instanceof File)) return NextResponse.json({ error: "image required" }, { status: 400 });
  const name = await saveUpload(file);
  let t = { is_product: true, name: "product", type: "other", actives: "", use_when: "both" };
  try {
    t = await tagProduct(name);
  } catch (e) {
    console.error("product tagging failed", e);
  }
  if (!t.is_product) return NextResponse.json({ error: "That doesn't look like a skincare product - try a clear photo of the bottle or label." }, { status: 422 });
  db.prepare("INSERT INTO products (file,name,type,actives,use_when) VALUES (?,?,?,?,?)").run(name, t.name, t.type, t.actives, t.use_when);
  return NextResponse.json({ ok: true, ...t });
}

export async function DELETE(req: Request) {
  db.prepare("DELETE FROM products WHERE id=?").run(Number(new URL(req.url).searchParams.get("id")));
  return NextResponse.json({ ok: true });
}
