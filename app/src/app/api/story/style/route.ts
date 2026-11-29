import { NextResponse } from "next/server";
import { saveUpload } from "@/lib/files";
import { styleStory } from "@/lib/aiTasks";

export const maxDuration = 60;

export async function POST(req: Request) {
  const form = await req.formData();
  const file = form.get("image");
  if (!(file instanceof File)) return NextResponse.json({ error: "image required" }, { status: 400 });
  const name = await saveUpload(file);
  const mode = form.get("mode") === "post" ? "post" : "story";
  try {
    const style = await styleStory(name, mode, String(form.get("wish") || "") || undefined);
    return NextResponse.json({ file: name, style });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ file: name, error: "AI styling failed - pick a look manually." }, { status: 200 });
  }
}
