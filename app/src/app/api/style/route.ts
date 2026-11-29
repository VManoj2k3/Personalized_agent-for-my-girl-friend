import { NextResponse } from "next/server";
import { db, getKV } from "@/lib/db";
import { allPresets } from "@/lib/presets";
import { imageCollection } from "@/lib/crud";

const c = imageCollection("style_refs", (f) => ({ kind: f.get("kind") === "story" ? "story" : "post" }));

export async function GET() {
  return NextResponse.json({
    presets: allPresets(),
    guide: getKV("style_guide", null),
    refs: db.prepare("SELECT * FROM style_refs ORDER BY id DESC").all(),
  });
}
export const POST = c.POST;
export const DELETE = c.DELETE;
