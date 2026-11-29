import { NextResponse } from "next/server";
import { saveUpload } from "@/lib/files";
import { storyCaptions } from "@/lib/aiTasks";

export const maxDuration = 60;

// Upload a photo, get short story captions in several vibes + music and sticker ideas.
export async function POST(req: Request) {
  const form = await req.formData();
  const file = form.get("image");
  if (!(file instanceof File)) return NextResponse.json({ error: "image required" }, { status: 400 });
  try {
    return NextResponse.json(await storyCaptions(await saveUpload(file), String(form.get("vibe") || "") || undefined));
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Couldn't write captions right now." }, { status: 500 });
  }
}
